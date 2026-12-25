import { query } from "./_generated/server";
import { v } from "convex/values";
import { requireAdmin } from "./lib/auth";

const DAY_MS = 24 * 60 * 60 * 1000;

export const overview = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);

    const [orders, products, inventory, customers, messages, pendingReviews, awaitingTx, pendingTx] =
      await Promise.all([
        ctx.db.query("orders").withIndex("by_created").order("desc").take(500),
        ctx.db.query("products").take(500),
        ctx.db.query("inventory").take(1000),
        ctx.db.query("customers").take(500),
        ctx.db.query("messages").take(200),
        ctx.db
          .query("reviews")
          .withIndex("by_status_created", (q) => q.eq("status", "pending"))
          .take(200),
        ctx.db
          .query("paymentTransactions")
          .withIndex("by_status", (q) => q.eq("status", "awaiting_verification"))
          .take(200),
        ctx.db
          .query("paymentTransactions")
          .withIndex("by_status", (q) => q.eq("status", "pending"))
          .take(200),
      ]);

    const nonCancelled = orders.filter((o) => o.orderStatus !== "cancelled");
    const revenue = nonCancelled.reduce((sum, o) => sum + o.total, 0);
    const paidRevenue = nonCancelled
      .filter((o) => o.paymentStatus === "paid" || o.orderStatus === "delivered")
      .reduce((sum, o) => sum + o.total, 0);

    const statusCounts: Record<string, number> = {
      pending: 0,
      confirmed: 0,
      processing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    const paymentCounts: Record<string, number> = {};
    for (const order of orders) {
      statusCounts[order.orderStatus] = (statusCounts[order.orderStatus] ?? 0) + 1;
      paymentCounts[order.paymentStatus] = (paymentCounts[order.paymentStatus] ?? 0) + 1;
    }

    const productMap = new Map(products.map((p) => [p._id as string, p]));
    const outOfStock = inventory.filter((row) => row.available <= 0);
    const lowStock = inventory.filter(
      (row) => row.available > 0 && row.available <= row.lowStockThreshold,
    );

    // Revenue & orders for the last 14 days
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const seriesMap = new Map<string, { revenue: number; orders: number }>();
    const series = [];
    for (let i = 13; i >= 0; i -= 1) {
      const day = new Date(today.getTime() - i * DAY_MS);
      const key = day.toISOString().slice(0, 10);
      const label = day.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        timeZone: "UTC",
      });
      seriesMap.set(key, { revenue: 0, orders: 0 });
      series.push({ date: key, label, revenue: 0, orders: 0 });
    }
    const seriesByDate = new Map(series.map((s) => [s.date, s]));
    for (const order of nonCancelled) {
      const key = new Date(order.createdAt).toISOString().slice(0, 10);
      const bucket = seriesMap.get(key);
      if (!bucket) continue;
      bucket.revenue += order.total;
      bucket.orders += 1;
      const row = seriesByDate.get(key);
      if (row) {
        row.revenue = bucket.revenue;
        row.orders = bucket.orders;
      }
    }

    // Top products from recent non-cancelled orders
    const productAgg = new Map<string, { name: string; sku: string; quantity: number; revenue: number }>();
    for (const order of orders.slice(0, 120)) {
      if (order.orderStatus === "cancelled") continue;
      const items = await ctx.db
        .query("orderItems")
        .withIndex("by_order", (q) => q.eq("orderId", order._id))
        .take(100);
      for (const item of items) {
        const key = item.sku;
        const existing = productAgg.get(key);
        if (existing) {
          existing.quantity += item.quantity;
          existing.revenue += item.lineTotal;
        } else {
          productAgg.set(key, {
            name: item.name,
            sku: item.sku,
            quantity: item.quantity,
            revenue: item.lineTotal,
          });
        }
      }
    }
    const topProducts = Array.from(productAgg.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    const recentOrders = orders.slice(0, 8).map((o) => ({
      _id: o._id,
      orderNumber: o.orderNumber,
      customerName: o.customerName,
      total: o.total,
      orderStatus: o.orderStatus,
      paymentStatus: o.paymentStatus,
      paymentMethod: o.paymentMethod,
      createdAt: o.createdAt,
    }));

    const recentCustomers = [...customers]
      .sort((a, b) => b.lastOrderAt - a.lastOrderAt)
      .slice(0, 6)
      .map((c) => ({
        _id: c._id,
        name: c.name,
        email: c.email,
        phone: c.phone,
        totalOrders: c.totalOrders,
        totalSpent: c.totalSpent,
        lastOrderAt: c.lastOrderAt,
      }));

    const lowStockAlerts = [...inventory]
      .filter((row) => row.available <= row.lowStockThreshold)
      .sort((a, b) => a.available - b.available)
      .slice(0, 8)
      .map((row) => ({
        _id: row._id,
        productId: row.productId,
        productName: productMap.get(row.productId as string)?.name ?? "Deleted product",
        sku: row.sku,
        size: row.size,
        colour: row.colour,
        available: row.available,
        lowStockThreshold: row.lowStockThreshold,
      }));

    return {
      kpis: {
        revenue,
        paidRevenue,
        totalOrders: orders.length,
        pendingOrders: statusCounts.pending ?? 0,
        totalProducts: products.length,
        publishedProducts: products.filter((p) => p.status === "published").length,
        totalCustomers: customers.length,
        lowStockCount: lowStock.length,
        outOfStockCount: outOfStock.length,
        unreadMessages: messages.filter((m) => m.status === "new").length,
        pendingReviews: pendingReviews.length,
        pendingPayments: awaitingTx.length + pendingTx.length,
        awaitingVerification: awaitingTx.length,
      },
      statusCounts,
      paymentCounts,
      revenueSeries: series,
      topProducts,
      recentOrders,
      recentCustomers,
      lowStockAlerts,
    };
  },
});
