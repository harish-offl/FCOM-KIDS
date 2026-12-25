import { mutation } from "./_generated/server";
import { v } from "convex/values";
import { isEmail, normalizeEmail } from "./lib/auth";

export const submit = mutation({
  args: {
    productId: v.id("products"),
    customerName: v.string(),
    customerEmail: v.optional(v.string()),
    rating: v.number(),
    title: v.optional(v.string()),
    body: v.string(),
  },
  handler: async (ctx, args) => {
    const product = await ctx.db.get("products", args.productId);
    if (!product || product.status !== "published") {
      throw new Error("This product is not available for reviews.");
    }
    const customerName = args.customerName.trim();
    if (customerName.length < 2 || customerName.length > 60) {
      throw new Error("Please enter your name (2–60 characters).");
    }
    const rating = Math.round(args.rating);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      throw new Error("Please choose a rating between 1 and 5 stars.");
    }
    const body = args.body.trim();
    if (body.length < 5 || body.length > 1200) {
      throw new Error("Review must be between 5 and 1200 characters.");
    }
    const title = args.title?.trim().slice(0, 100) || undefined;
    let customerEmail: string | undefined;
    if (args.customerEmail?.trim()) {
      const email = normalizeEmail(args.customerEmail);
      if (!isEmail(email)) throw new Error("Enter a valid email address or leave it blank.");
      customerEmail = email;
    }
    const now = Date.now();
    const reviewId = await ctx.db.insert("reviews", {
      productId: product._id,
      productName: product.name,
      customerName,
      customerEmail,
      rating,
      title,
      body,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });
    return { ok: true, reviewId, message: "Thanks! Your review will appear after moderation." };
  },
});
