import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { buildProductCard } from "./lib/catalog";

function validateKey(customerKey: string) {
  const key = customerKey.trim();
  if (key.length < 8 || key.length > 80) throw new Error("Invalid wishlist key.");
  return key;
}

export const list = query({
  args: { customerKey: v.string() },
  handler: async (ctx, args) => {
    const key = args.customerKey.trim();
    if (key.length < 8 || key.length > 80) return [];
    const rows = await ctx.db
      .query("wishlist")
      .withIndex("by_customer", (q) => q.eq("customerKey", key))
      .order("desc")
      .take(100);
    const cards = [];
    for (const row of rows) {
      const product = await ctx.db.get("products", row.productId);
      if (!product || product.status !== "published") continue;
      cards.push({ ...(await buildProductCard(ctx, product)), addedAt: row.addedAt });
    }
    return cards;
  },
});

export const toggle = mutation({
  args: { customerKey: v.string(), productId: v.id("products") },
  handler: async (ctx, args) => {
    const key = validateKey(args.customerKey);
    const product = await ctx.db.get("products", args.productId);
    if (!product || product.status !== "published") {
      throw new Error("This product is no longer available.");
    }
    const existing = await ctx.db
      .query("wishlist")
      .withIndex("by_customer_product", (q) =>
        q.eq("customerKey", key).eq("productId", product._id),
      )
      .unique();
    if (existing) {
      await ctx.db.delete("wishlist", existing._id);
      return { added: false };
    }
    await ctx.db.insert("wishlist", {
      customerKey: key,
      productId: product._id,
      addedAt: Date.now(),
    });
    return { added: true };
  },
});
