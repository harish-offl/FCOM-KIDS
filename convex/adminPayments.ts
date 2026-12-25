import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireAdmin, writeAudit } from "./lib/auth";
import { cancelOrder } from "./lib/orders";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";

const txStatusValidator = v.union(
  v.literal("pending"),
  v.literal("awaiting_verification"),
  v.literal("verified"),
  v.literal("failed"),
  v.literal("refunded"),
);

async function proofUrlFor(ctx: QueryCtx, storageId: Id<"_storage"> | undefined) {
  if (!storageId) return null;
  return ctx.storage.getUrl(storageId);
}

export const list = query({
  args: {
    token: v.string(),
    status: v.optional(v.union(txStatusValidator, v.literal("all"))),
    search: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const transactions = await ctx.db
      .query("paymentTransactions")
      .withIndex("by_created")
      .order("desc")
      .take(500);
    const orders = await ctx.db.query("orders").take(500);
    const orderMap = new Map(orders.map((o) => [o._id as string, o]));
    const search = (args.search ?? "").trim().toLowerCase();
    const statusFilter = args.status ?? "all";

    const rows = [];
    for (const tx of transactions) {
      if (statusFilter !== "all" && tx.status !== statusFilter) continue;
      const order = orderMap.get(tx.orderId as string);
      if (search) {
        const hay = [
          tx.orderNumber,
          tx.upiReference ?? "",
          tx.providerOrderId ?? "",
          tx.providerPaymentId ?? "",
          order?.customerName ?? "",
          order?.customerPhone ?? "",
          order?.customerEmail ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(search)) continue;
      }
      rows.push({
        ...tx,
        proofUrl: await proofUrlFor(ctx, tx.proofStorageId),
        customerName: order?.customerName ?? "—",
        customerPhone: order?.customerPhone ?? "—",
        customerEmail: order?.customerEmail ?? "—",
        orderStatus: order?.orderStatus ?? "—",
        orderPaymentStatus: order?.paymentStatus ?? "—",
        orderTotal: order?.total ?? tx.amount,
      });
    }

    const summary: Record<string, number> = {
      total: transactions.length,
      awaiting_verification: 0,
      pending: 0,
      verified: 0,
      failed: 0,
      refunded: 0,
    };
    for (const tx of transactions) {
      summary[tx.status] = (summary[tx.status] ?? 0) + 1;
    }
    return { rows, summary };
  },
});

export const history = query({
  args: { token: v.string(), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const limit = Math.min(Math.max(args.limit ?? 100, 1), 200);
    return ctx.db
      .query("paymentVerifications")
      .withIndex("by_created")
      .order("desc")
      .take(limit);
  },
});

export const verifyUpi = mutation({
  args: {
    token: v.string(),
    transactionId: v.id("paymentTransactions"),
    decision: v.union(v.literal("approve"), v.literal("reject")),
    note: v.optional(v.string()),
    cancelOrder: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    if (admin.role === "staff") {
      throw new Error("FORBIDDEN: Only owners and admins can verify payments.");
    }
    const tx = await ctx.db.get("paymentTransactions", args.transactionId);
    if (!tx) throw new Error("Payment transaction not found.");
    if (tx.method !== "upi") {
      throw new Error("Only UPI payments can be verified manually. Razorpay payments are verified automatically.");
    }
    if (tx.status !== "awaiting_verification") {
      throw new Error(`This transaction is already "${tx.status}" and cannot be reviewed.`);
    }
    const order = await ctx.db.get("orders", tx.orderId);
    if (!order) throw new Error("Related order not found.");
    const now = Date.now();
    const note = args.note?.trim().slice(0, 500) || undefined;

    if (args.decision === "approve") {
      if (order.orderStatus === "cancelled") {
        throw new Error(
          "This order was cancelled. Do not verify payment on a cancelled order — contact the customer and record a refund if money was received.",
        );
      }
      await ctx.db.patch("paymentTransactions", tx._id, {
        status: "verified",
        verifiedAt: now,
        verifiedBy: admin._id,
        adminNote: note ?? "UPI payment verified by admin",
        updatedAt: now,
      });
      await ctx.db.patch("orders", order._id, {
        paymentStatus: "paid",
        updatedAt: now,
      });
      await ctx.db.insert("paymentVerifications", {
        transactionId: tx._id,
        orderId: order._id,
        orderNumber: order.orderNumber,
        amount: tx.amount,
        method: tx.method,
        action: "verified",
        reference: tx.upiReference,
        note: note ?? "UPI payment verified manually by admin",
        verifiedBy: admin._id,
        verifiedByName: admin.name,
        createdAt: now,
      });
      await writeAudit(ctx, admin, "payment.verify", "paymentTransactions", tx._id, {
        orderNumber: order.orderNumber,
        amount: tx.amount,
        reference: tx.upiReference,
      });
      return { ok: true, status: "verified" as const };
    }

    if (args.cancelOrder && ["shipped", "delivered"].includes(order.orderStatus)) {
      throw new Error(
        "This order has already shipped or been delivered, so it cannot be cancelled. Reject the payment without cancelling.",
      );
    }
    await ctx.db.patch("paymentTransactions", tx._id, {
      status: "failed",
      verifiedBy: admin._id,
      adminNote: note ?? "UPI payment rejected by admin",
      updatedAt: now,
    });
    if (order.paymentStatus !== "paid") {
      await ctx.db.patch("orders", order._id, {
        paymentStatus: "failed",
        updatedAt: now,
      });
    }
    await ctx.db.insert("paymentVerifications", {
      transactionId: tx._id,
      orderId: order._id,
      orderNumber: order.orderNumber,
      amount: tx.amount,
      method: tx.method,
      action: "rejected",
      reference: tx.upiReference,
      note: note ?? "UPI payment rejected by admin",
      verifiedBy: admin._id,
      verifiedByName: admin.name,
      createdAt: now,
    });
    if (args.cancelOrder) {
      await cancelOrder(
        ctx as MutationCtx,
        order,
        { _id: admin._id, name: admin.name },
        note ?? "UPI payment could not be verified",
      );
    }
    await writeAudit(ctx, admin, "payment.reject", "paymentTransactions", tx._id, {
      orderNumber: order.orderNumber,
      amount: tx.amount,
      reference: tx.upiReference,
      cancelledOrder: Boolean(args.cancelOrder),
    });
    return { ok: true, status: "failed" as const };
  },
});
