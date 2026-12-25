import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireAdmin, writeAudit } from "./lib/auth";
import { orderStatusValidator, paymentStatusValidator } from "./lib/validators";
import { cancelOrder, hydrateOrder, releaseReservedForDelivered } from "./lib/orders";
import type { Doc } from "./_generated/dataModel";

const STATUS_TRANSITIONS: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

function stripPrivate(order: Doc<"orders">) {
  const { accessToken: _a, idempotencyKey: _i, ...rest } = order;
  return rest;
}

export const list = query({
  args: {
    token: v.string(),
    search: v.optional(v.string()),
    status: v.optional(orderStatusValidator),
    paymentStatus: v.optional(paymentStatusValidator),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const orders = await ctx.db
      .query("orders")
      .withIndex("by_created")
      .order("desc")
      .take(500);
    const search = (args.search ?? "").trim().toLowerCase();
    const filtered = orders.filter((order) => {
      if (args.status && order.orderStatus !== args.status) return false;
      if (args.paymentStatus && order.paymentStatus !== args.paymentStatus) return false;
      if (search) {
        const hay = [
          order.orderNumber,
          order.customerName,
          order.customerPhone,
          order.customerEmail,
          order.trackingNumber ?? "",
          order.shippingAddress.city,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });
    const summary: Record<string, number> = {
      total: orders.length,
      pending: 0,
      confirmed: 0,
      processing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    for (const order of orders) {
      summary[order.orderStatus] = (summary[order.orderStatus] ?? 0) + 1;
    }
    return {
      orders: filtered.map((order) => ({
        _id: order._id,
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        customerEmail: order.customerEmail,
        total: order.total,
        itemCount: 0,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        createdAt: order.createdAt,
        shippingCity: order.shippingAddress.city,
        shippingState: order.shippingAddress.state,
      })),
      summary,
    };
  },
});

export const get = query({
  args: { token: v.string(), orderId: v.id("orders") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const order = await ctx.db.get("orders", args.orderId);
    if (!order) return null;
    const hydrated = await hydrateOrder(ctx, order);
    const customer = order.customerId
      ? await ctx.db.get("customers", order.customerId)
      : await ctx.db
          .query("customers")
          .withIndex("by_email", (q) => q.eq("email", order.customerEmail))
          .unique();
    return {
      ...hydrated,
      order: stripPrivate(order),
      customer: customer
        ? {
            _id: customer._id,
            name: customer.name,
            email: customer.email,
            phone: customer.phone,
            totalOrders: customer.totalOrders,
            totalSpent: customer.totalSpent,
            lastOrderAt: customer.lastOrderAt,
          }
        : null,
    };
  },
});

export const updateStatus = mutation({
  args: {
    token: v.string(),
    orderId: v.id("orders"),
    status: orderStatusValidator,
    note: v.optional(v.string()),
    trackingNumber: v.optional(v.string()),
    trackingCourier: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const order = await ctx.db.get("orders", args.orderId);
    if (!order) throw new Error("Order not found.");
    if (order.orderStatus === args.status) return { ok: true, unchanged: true };
    const allowed = STATUS_TRANSITIONS[order.orderStatus] ?? [];
    if (!allowed.includes(args.status)) {
      throw new Error(
        `Cannot change order status from "${order.orderStatus}" to "${args.status}".`,
      );
    }
    const now = Date.now();
    const note = args.note?.trim().slice(0, 500) || undefined;
    const trackingNumber = args.trackingNumber?.trim().slice(0, 80) || undefined;
    const trackingCourier = args.trackingCourier?.trim().slice(0, 80) || undefined;

    if (args.status === "shipped") {
      if (order.paymentMethod !== "cod" && order.paymentStatus !== "paid") {
        throw new Error("Verify the payment before marking this prepaid order as shipped.");
      }
      await ctx.db.patch("orders", order._id, {
        orderStatus: "shipped",
        shippedAt: now,
        trackingNumber: trackingNumber ?? order.trackingNumber,
        trackingCourier: trackingCourier ?? order.trackingCourier,
        updatedAt: now,
        adminNote: note ? `${order.adminNote ? `${order.adminNote}\n` : ""}${note}` : order.adminNote,
      });
    } else if (args.status === "delivered") {
      await ctx.db.patch("orders", order._id, {
        orderStatus: "delivered",
        deliveredAt: now,
        trackingNumber: trackingNumber ?? order.trackingNumber,
        trackingCourier: trackingCourier ?? order.trackingCourier,
        updatedAt: now,
      });
      if (order.paymentMethod === "cod" && order.paymentStatus === "cod_pending") {
        await ctx.db.patch("orders", order._id, { paymentStatus: "paid", updatedAt: now });
        const transactions = await ctx.db
          .query("paymentTransactions")
          .withIndex("by_order", (q) => q.eq("orderId", order._id))
          .take(10);
        for (const tx of transactions) {
          if (tx.method === "cod" && tx.status !== "verified") {
            await ctx.db.patch("paymentTransactions", tx._id, {
              status: "verified",
              verifiedAt: now,
              verifiedBy: admin._id,
              updatedAt: now,
            });
            await ctx.db.insert("paymentVerifications", {
              transactionId: tx._id,
              orderId: order._id,
              orderNumber: order.orderNumber,
              amount: tx.amount,
              method: "cod",
              action: "verified",
              note: "Cash collected on delivery",
              verifiedBy: admin._id,
              verifiedByName: admin.name,
              createdAt: now,
            });
          }
        }
      }
      await releaseReservedForDelivered(ctx, order);
    } else if (args.status === "cancelled") {
      const reason = note || "Cancelled by admin";
      await cancelOrder(
        ctx,
        order,
        { _id: admin._id, name: admin.name },
        reason,
      );
      if (order.paymentStatus === "paid") {
        await ctx.db.patch("orders", order._id, {
          adminNote: `${order.adminNote ? `${order.adminNote}\n` : ""}Cancelled after payment — record a refund from this page.`,
          updatedAt: now,
        });
      }
    } else if (args.status === "confirmed") {
      await ctx.db.patch("orders", order._id, {
        orderStatus: "confirmed",
        confirmedAt: now,
        updatedAt: now,
        adminNote: note ? `${order.adminNote ? `${order.adminNote}\n` : ""}${note}` : order.adminNote,
      });
    } else if (args.status === "processing") {
      await ctx.db.patch("orders", order._id, {
        orderStatus: "processing",
        packedAt: now,
        updatedAt: now,
        adminNote: note ? `${order.adminNote ? `${order.adminNote}\n` : ""}${note}` : order.adminNote,
      });
    }

    await writeAudit(ctx, admin, "order.status", "orders", order._id, {
      orderNumber: order.orderNumber,
      from: order.orderStatus,
      to: args.status,
      note,
    });
    return { ok: true, orderStatus: args.status };
  },
});

export const updateDetails = mutation({
  args: {
    token: v.string(),
    orderId: v.id("orders"),
    trackingNumber: v.optional(v.string()),
    trackingCourier: v.optional(v.string()),
    adminNote: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const order = await ctx.db.get("orders", args.orderId);
    if (!order) throw new Error("Order not found.");
    const patch: Record<string, unknown> = { updatedAt: Date.now() };
    if (args.trackingNumber !== undefined) patch.trackingNumber = args.trackingNumber.trim().slice(0, 80) || undefined;
    if (args.trackingCourier !== undefined) patch.trackingCourier = args.trackingCourier.trim().slice(0, 80) || undefined;
    if (args.adminNote !== undefined) patch.adminNote = args.adminNote.trim().slice(0, 1500) || undefined;
    await ctx.db.patch("orders", order._id, patch);
    await writeAudit(ctx, admin, "order.details", "orders", order._id, {
      orderNumber: order.orderNumber,
      ...patch,
    });
    return { ok: true };
  },
});

export const refund = mutation({
  args: { token: v.string(), orderId: v.id("orders"), note: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    if (admin.role === "staff") throw new Error("FORBIDDEN: Only owners and admins can record refunds.");
    const order = await ctx.db.get("orders", args.orderId);
    if (!order) throw new Error("Order not found.");
    if (order.paymentStatus !== "paid") {
      throw new Error("Only paid orders can be marked as refunded.");
    }
    const now = Date.now();
    const note = args.note?.trim().slice(0, 500) || "Refund recorded by admin";
    await ctx.db.patch("orders", order._id, {
      paymentStatus: "refunded",
      updatedAt: now,
      adminNote: `${order.adminNote ? `${order.adminNote}\n` : ""}${note}`,
    });
    const transactions = await ctx.db
      .query("paymentTransactions")
      .withIndex("by_order", (q) => q.eq("orderId", order._id))
      .take(20);
    for (const tx of transactions) {
      if (tx.status !== "verified") continue;
      await ctx.db.patch("paymentTransactions", tx._id, {
        status: "refunded",
        adminNote: note,
        updatedAt: now,
      });
      await ctx.db.insert("paymentVerifications", {
        transactionId: tx._id,
        orderId: order._id,
        orderNumber: order.orderNumber,
        amount: tx.amount,
        method: tx.method,
        action: "refunded",
        reference: tx.providerPaymentId ?? tx.upiReference,
        note,
        verifiedBy: admin._id,
        verifiedByName: admin.name,
        createdAt: now,
      });
    }
    await writeAudit(ctx, admin, "order.refund", "orders", order._id, {
      orderNumber: order.orderNumber,
      amount: order.total,
      note,
    });
    return { ok: true };
  },
});
