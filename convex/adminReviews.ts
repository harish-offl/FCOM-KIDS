import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireAdmin, writeAudit } from "./lib/auth";
import { reviewStatusValidator } from "./lib/validators";

export const list = query({
  args: {
    token: v.string(),
    status: v.optional(reviewStatusValidator),
    search: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const rows = args.status
      ? await ctx.db
          .query("reviews")
          .withIndex("by_status_created", (q) => q.eq("status", args.status as never))
          .order("desc")
          .take(300)
      : await ctx.db.query("reviews").order("desc").take(300);
    const search = (args.search ?? "").trim().toLowerCase();
    const reviews = rows
      .filter((review) => {
        if (!search) return true;
        const hay = `${review.productName} ${review.customerName} ${review.title ?? ""} ${review.body}`.toLowerCase();
        return hay.includes(search);
      })
      .sort((a, b) => b.createdAt - a.createdAt);
    const all = await ctx.db.query("reviews").take(500);
    return {
      reviews,
      summary: {
        pending: all.filter((r) => r.status === "pending").length,
        approved: all.filter((r) => r.status === "approved").length,
        rejected: all.filter((r) => r.status === "rejected").length,
      },
    };
  },
});

export const setStatus = mutation({
  args: {
    token: v.string(),
    reviewId: v.id("reviews"),
    status: reviewStatusValidator,
  },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const review = await ctx.db.get("reviews", args.reviewId);
    if (!review) throw new Error("Review not found.");
    await ctx.db.patch("reviews", review._id, {
      status: args.status,
      moderatedAt: Date.now(),
      moderatedBy: admin._id,
      updatedAt: Date.now(),
    });
    await writeAudit(ctx, admin, "review.moderate", "reviews", review._id, {
      product: review.productName,
      rating: review.rating,
      status: args.status,
    });
    return { ok: true };
  },
});

export const remove = mutation({
  args: { token: v.string(), reviewId: v.id("reviews") },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const review = await ctx.db.get("reviews", args.reviewId);
    if (!review) throw new Error("Review not found.");
    await ctx.db.delete("reviews", review._id);
    await writeAudit(ctx, admin, "review.delete", "reviews", review._id, {
      product: review.productName,
      customer: review.customerName,
    });
    return { ok: true };
  },
});
