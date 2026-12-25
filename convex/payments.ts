import { internalMutation, internalQuery } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import { v } from "convex/values";

export const getRazorpayContextInternal = internalQuery({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const order = await ctx.db.get("orders", args.orderId);
    if (!order) return null;
    const settings = await ctx.db
      .query("paymentSettings")
      .withIndex("by_key", (q) => q.eq("key", "main"))
      .unique();
    const transactions = await ctx.db
      .query("paymentTransactions")
      .withIndex("by_order", (q) => q.eq("orderId", order._id))
      .take(10);
    const tx =
      transactions.find(
        (t) => t.method === "razorpay" && (t.status === "pending" || t.status === "failed"),
      ) ??
      transactions.find((t) => t.method === "razorpay") ??
      null;
    return {
      order: {
        _id: order._id,
        orderNumber: order.orderNumber,
        total: order.total,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        customerPhone: order.customerPhone,
      },
      transaction: tx
        ? {
            _id: tx._id,
            status: tx.status,
            providerOrderId: tx.providerOrderId,
            providerPaymentId: tx.providerPaymentId,
            amount: tx.amount,
          }
        : null,
      settings: settings
        ? {
            razorpayEnabled: settings.razorpayEnabled,
            razorpayKeyId: settings.razorpayKeyId,
          }
        : null,
    };
  },
});

export const attachRazorpayOrderInternal = internalMutation({
  args: {
    orderId: v.id("orders"),
    providerOrderId: v.string(),
    amount: v.number(),
    keyId: v.string(),
  },
  handler: async (ctx, args) => {
    const order = await ctx.db.get("orders", args.orderId);
    if (!order) throw new Error("Order not found.");
    const transactions = await ctx.db
      .query("paymentTransactions")
      .withIndex("by_order", (q) => q.eq("orderId", args.orderId))
      .take(10);
    const existing = transactions.find((t) => t.method === "razorpay");
    const now = Date.now();
    if (existing) {
      await ctx.db.patch("paymentTransactions", existing._id, {
        provider: "razorpay",
        providerOrderId: args.providerOrderId,
        amount: args.amount,
        status: existing.status === "verified" ? "verified" : "pending",
        updatedAt: now,
      });
    } else {
      await ctx.db.insert("paymentTransactions", {
        orderId: args.orderId,
        orderNumber: order.orderNumber,
        amount: args.amount,
        method: "razorpay",
        status: "pending",
        provider: "razorpay",
        providerOrderId: args.providerOrderId,
        createdAt: now,
        updatedAt: now,
      });
    }
    if (order.paymentStatus === "pending") {
      await ctx.db.patch("orders", args.orderId, { updatedAt: now });
    }
    return { ok: true };
  },
});

async function finalizeRazorpayPaid(
  ctx: MutationCtx,
  args: {
    orderId: string;
    providerOrderId: string;
    providerPaymentId: string;
    note: string;
    action: "verified" | "webhook_confirmed";
  },
) {
  const orderId = args.orderId as never;
  const order = await ctx.db.get("orders", orderId);
  if (!order) return { ok: false, alreadyPaid: false };
  if (order.paymentStatus === "paid") return { ok: true, alreadyPaid: true };
  const transactions = await ctx.db
    .query("paymentTransactions")
    .withIndex("by_order", (q) => q.eq("orderId", order._id))
    .take(10);
  let tx = transactions.find((t) => t.providerOrderId === args.providerOrderId);
  if (!tx) tx = transactions.find((t) => t.method === "razorpay");
  const now = Date.now();
  let txId = tx?._id;
  if (tx) {
    await ctx.db.patch("paymentTransactions", tx._id, {
      status: "verified",
      providerPaymentId: args.providerPaymentId,
      providerOrderId: args.providerOrderId,
      verifiedAt: now,
      updatedAt: now,
    });
  } else {
    txId = await ctx.db.insert("paymentTransactions", {
      orderId: order._id,
      orderNumber: order.orderNumber,
      amount: order.total,
      method: "razorpay",
      status: "verified",
      provider: "razorpay",
      providerOrderId: args.providerOrderId,
      providerPaymentId: args.providerPaymentId,
      verifiedAt: now,
      createdAt: now,
      updatedAt: now,
    });
  }
  await ctx.db.patch("orders", order._id, {
    paymentStatus: "paid",
    updatedAt: now,
  });
  if (txId) {
    await ctx.db.insert("paymentVerifications", {
      transactionId: txId,
      orderId: order._id,
      orderNumber: order.orderNumber,
      amount: order.total,
      method: "razorpay",
      action: args.action,
      reference: args.providerPaymentId,
      note: args.note,
      createdAt: now,
    });
  }
  return { ok: true, alreadyPaid: false };
}

export const markRazorpayPaidInternal = internalMutation({
  args: {
    orderId: v.id("orders"),
    providerOrderId: v.string(),
    providerPaymentId: v.string(),
    note: v.string(),
    action: v.union(v.literal("verified"), v.literal("webhook_confirmed")),
  },
  handler: async (ctx, args) => {
    return finalizeRazorpayPaid(ctx, args);
  },
});

export const markRazorpayFailedInternal = internalMutation({
  args: {
    orderId: v.optional(v.id("orders")),
    providerOrderId: v.optional(v.string()),
    providerPaymentId: v.optional(v.string()),
    reason: v.string(),
  },
  handler: async (ctx, args) => {
    let tx = null;
    if (args.providerOrderId) {
      tx = await ctx.db
        .query("paymentTransactions")
        .withIndex("by_provider_order", (q) => q.eq("providerOrderId", args.providerOrderId as string))
        .unique();
    }
    if (!tx && args.orderId) {
      const list = await ctx.db
        .query("paymentTransactions")
        .withIndex("by_order", (q) => q.eq("orderId", args.orderId as never))
        .take(10);
      tx = list.find((t) => t.method === "razorpay") ?? null;
    }
    if (!tx) return { ok: false };
    if (tx.status === "verified") return { ok: true, ignored: true };
    const order = await ctx.db.get("orders", tx.orderId);
    const now = Date.now();
    await ctx.db.patch("paymentTransactions", tx._id, {
      status: "failed",
      adminNote: args.reason,
      providerPaymentId: args.providerPaymentId ?? tx.providerPaymentId,
      updatedAt: now,
    });
    if (order) {
      await ctx.db.patch("orders", order._id, {
        paymentStatus: "failed",
        updatedAt: now,
      });
    }
    return { ok: true };
  },
});

export const webhookConfirmInternal = internalMutation({
  args: {
    providerOrderId: v.string(),
    providerPaymentId: v.string(),
    amountInPaise: v.number(),
    event: v.string(),
  },
  handler: async (ctx, args) => {
    const tx = await ctx.db
      .query("paymentTransactions")
      .withIndex("by_provider_order", (q) => q.eq("providerOrderId", args.providerOrderId))
      .unique();
    if (!tx) return { ok: false, reason: "unknown_order" };
    if (tx.status === "verified") return { ok: true, alreadyPaid: true };
    if (tx.method !== "razorpay") return { ok: false, reason: "method_mismatch" };
    if (args.amountInPaise !== tx.amount * 100) {
      return { ok: false, reason: "amount_mismatch" };
    }
    const result = await finalizeRazorpayPaid(ctx, {
      orderId: tx.orderId,
      providerOrderId: args.providerOrderId,
      providerPaymentId: args.providerPaymentId,
      note: `Razorpay webhook (${args.event}) confirmed payment`,
      action: "webhook_confirmed",
    });
    return result;
  },
});

export const webhookFailInternal = internalMutation({
  args: {
    providerOrderId: v.string(),
    providerPaymentId: v.optional(v.string()),
    reason: v.string(),
  },
  handler: async (ctx, args) => {
    const tx = await ctx.db
      .query("paymentTransactions")
      .withIndex("by_provider_order", (q) => q.eq("providerOrderId", args.providerOrderId))
      .unique();
    if (!tx) return { ok: false };
    if (tx.status === "verified") return { ok: true, ignored: true };
    const order = await ctx.db.get("orders", tx.orderId);
    if (order?.paymentStatus === "paid") return { ok: true, ignored: true };
    const now = Date.now();
    await ctx.db.patch("paymentTransactions", tx._id, {
      status: "failed",
      adminNote: args.reason,
      providerPaymentId: args.providerPaymentId ?? tx.providerPaymentId,
      updatedAt: now,
    });
    if (order) {
      await ctx.db.patch("orders", order._id, { paymentStatus: "failed", updatedAt: now });
    }
    return { ok: true };
  },
});
