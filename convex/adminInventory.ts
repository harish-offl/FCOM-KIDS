import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireAdmin, writeAudit } from "./lib/auth";

export const list = query({
  args: {
    token: v.string(),
    search: v.optional(v.string()),
    status: v.optional(v.union(v.literal("all"), v.literal("in"), v.literal("low"), v.literal("out"))),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const rows = await ctx.db.query("inventory").take(1000);
    const products = await ctx.db.query("products").take(500);
    const productMap = new Map(products.map((p) => [p._id as string, p]));
    const search = (args.search ?? "").trim().toLowerCase();
    const statusFilter = args.status ?? "all";

    const mapped = rows.map((row) => {
      const product = productMap.get(row.productId as string);
      const status =
        row.available <= 0 ? "out" : row.available <= row.lowStockThreshold ? "low" : "in";
      return {
        _id: row._id,
        productId: row.productId,
        productName: product?.name ?? "Deleted product",
        productSlug: product?.slug ?? "",
        variantId: row.variantId,
        sku: row.sku,
        size: row.size,
        colour: row.colour,
        available: row.available,
        reserved: row.reserved,
        lowStockThreshold: row.lowStockThreshold,
        updatedAt: row.updatedAt,
        status,
      };
    });

    const filtered = mapped.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (search) {
        const hay = `${row.productName} ${row.sku} ${row.size} ${row.colour}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });
    const rank: Record<string, number> = { out: 0, low: 1, in: 2 };
    filtered.sort((a, b) => rank[a.status] - rank[b.status] || a.available - b.available);

    return {
      rows: filtered,
      summary: {
        totalVariants: mapped.length,
        inStock: mapped.filter((r) => r.status === "in").length,
        lowStock: mapped.filter((r) => r.status === "low").length,
        outOfStock: mapped.filter((r) => r.status === "out").length,
        totalUnits: mapped.reduce((sum, r) => sum + r.available, 0),
        reservedUnits: mapped.reduce((sum, r) => sum + r.reserved, 0),
      },
    };
  },
});

export const adjust = mutation({
  args: {
    token: v.string(),
    inventoryId: v.id("inventory"),
    delta: v.number(),
    reason: v.string(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const row = await ctx.db.get("inventory", args.inventoryId);
    if (!row) throw new Error("Inventory record not found.");
    const delta = Math.round(args.delta);
    if (!Number.isFinite(delta) || delta === 0) throw new Error("Enter a non-zero stock adjustment.");
    if (Math.abs(delta) > 100000) throw new Error("Stock adjustment is too large.");
    const newAvailable = row.available + delta;
    if (newAvailable < 0) {
      throw new Error(`Cannot reduce stock below zero (currently ${row.available} available).`);
    }
    const reason = args.reason.trim().slice(0, 60) || "manual_adjustment";
    const note = args.note?.trim().slice(0, 200) || undefined;
    const now = Date.now();
    await ctx.db.patch("inventory", row._id, { available: newAvailable, updatedAt: now });
    await ctx.db.insert("stockAdjustments", {
      productId: row.productId,
      variantId: row.variantId,
      sku: row.sku,
      delta,
      previousAvailable: row.available,
      newAvailable,
      reason,
      note,
      adminId: admin._id,
      adminName: admin.name,
      createdAt: now,
    });
    await writeAudit(ctx, admin, "inventory.adjust", "inventory", row._id, {
      sku: row.sku,
      delta,
      previous: row.available,
      newAvailable,
      reason,
    });
    return { available: newAvailable };
  },
});

export const setThreshold = mutation({
  args: { token: v.string(), inventoryId: v.id("inventory"), threshold: v.number() },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const row = await ctx.db.get("inventory", args.inventoryId);
    if (!row) throw new Error("Inventory record not found.");
    const threshold = Math.round(args.threshold);
    if (!Number.isFinite(threshold) || threshold < 0 || threshold > 100000) {
      throw new Error("Threshold must be between 0 and 100000.");
    }
    await ctx.db.patch("inventory", row._id, { lowStockThreshold: threshold, updatedAt: Date.now() });
    await writeAudit(ctx, admin, "inventory.threshold", "inventory", row._id, {
      sku: row.sku,
      previous: row.lowStockThreshold,
      threshold,
    });
    return { ok: true };
  },
});

export const history = query({
  args: { token: v.string(), productId: v.optional(v.id("products")), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const limit = Math.min(Math.max(args.limit ?? 100, 1), 200);
    const rows = args.productId
      ? await ctx.db
          .query("stockAdjustments")
          .withIndex("by_product", (q) => q.eq("productId", args.productId as never))
          .order("desc")
          .take(limit)
      : await ctx.db
          .query("stockAdjustments")
          .withIndex("by_created")
          .order("desc")
          .take(limit);
    return rows;
  },
});
