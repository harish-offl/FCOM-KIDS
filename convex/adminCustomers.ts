import { query } from "./_generated/server";
import { v } from "convex/values";
import { requireAdmin } from "./lib/auth";
import { hydrateOrder } from "./lib/orders";
import type { Doc } from "./_generated/dataModel";

function stripPrivate(order: Doc<"orders">) {
  const { accessToken: _a, idempotencyKey: _i, ...rest } = order;
  return rest;
}

export const list = query({
  args: { token: v.string(), search: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const customers = await ctx.db.query("customers").take(500);
    const search = (args.search ?? "").trim().toLowerCase();
    return customers
      .filter((c) => {
        if (!search) return true;
        return `${c.name} ${c.email} ${c.phone} ${c.address?.city ?? ""}`
          .toLowerCase()
          .includes(search);
      })
      .sort((a, b) => b.lastOrderAt - a.lastOrderAt)
      .map((c) => ({
        _id: c._id,
        name: c.name,
        email: c.email,
        phone: c.phone,
        city: c.address?.city,
        state: c.address?.state,
        totalOrders: c.totalOrders,
        totalSpent: c.totalSpent,
        lastOrderAt: c.lastOrderAt,
        createdAt: c.createdAt,
      }));
  },
});

export const get = query({
  args: { token: v.string(), customerId: v.id("customers") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const customer = await ctx.db.get("customers", args.customerId);
    if (!customer) return null;
    const orders = await ctx.db
      .query("orders")
      .withIndex("by_email", (q) => q.eq("customerEmail", customer.email))
      .order("desc")
      .take(50);
    const hydrated = [];
    for (const order of orders) {
      const data = await hydrateOrder(ctx, order);
      hydrated.push({
        order: stripPrivate(order),
        items: data.items,
        transactions: data.paymentTransactions.map((tx) => ({
          method: tx.method,
          status: tx.status,
          amount: tx.amount,
          upiReference: tx.upiReference,
          providerPaymentId: tx.providerPaymentId,
          createdAt: tx.createdAt,
        })),
      });
    }
    return { customer, orders: hydrated };
  },
});
