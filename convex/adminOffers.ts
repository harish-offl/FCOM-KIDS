import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireAdmin, writeAudit } from "./lib/auth";
import { couponTypeValidator } from "./lib/validators";

const couponInputValidator = v.object({
  code: v.string(),
  title: v.optional(v.string()),
  type: couponTypeValidator,
  value: v.number(),
  minPurchase: v.number(),
  maxDiscount: v.optional(v.number()),
  startsAt: v.optional(v.number()),
  expiresAt: v.optional(v.number()),
  usageLimit: v.optional(v.number()),
  active: v.boolean(),
});

const offerInputValidator = v.object({
  title: v.string(),
  subtitle: v.optional(v.string()),
  description: v.optional(v.string()),
  badge: v.optional(v.string()),
  ctaLabel: v.optional(v.string()),
  ctaHref: v.optional(v.string()),
  active: v.boolean(),
  sortOrder: v.number(),
});

export const listCoupons = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const coupons = await ctx.db.query("coupons").take(200);
    return coupons.sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const saveCoupon = mutation({
  args: {
    token: v.string(),
    couponId: v.optional(v.id("coupons")),
    input: couponInputValidator,
  },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const input = args.input;
    const code = input.code.trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9_-]{2,23}$/.test(code)) {
      throw new Error("Coupon code must be 3–24 characters (letters, numbers, - or _).");
    }
    const value = Math.round(input.value);
    if (!Number.isFinite(value) || value <= 0) throw new Error("Discount value must be positive.");
    if (input.type === "percentage" && value > 90) {
      throw new Error("Percentage discount cannot exceed 90%.");
    }
    if (input.type === "fixed" && value > 100000) {
      throw new Error("Fixed discount cannot exceed ₹1,00,000.");
    }
    const minPurchase = Math.round(input.minPurchase);
    if (!Number.isFinite(minPurchase) || minPurchase < 0) {
      throw new Error("Minimum purchase must be zero or more.");
    }
    let maxDiscount: number | undefined;
    if (input.maxDiscount != null) {
      maxDiscount = Math.round(input.maxDiscount);
      if (!Number.isFinite(maxDiscount) || maxDiscount <= 0) {
        throw new Error("Maximum discount must be positive.");
      }
    }
    if (input.startsAt != null && !Number.isFinite(input.startsAt)) throw new Error("Invalid start date.");
    if (input.expiresAt != null && !Number.isFinite(input.expiresAt)) throw new Error("Invalid expiry date.");
    if (input.startsAt != null && input.expiresAt != null && input.expiresAt <= input.startsAt) {
      throw new Error("Expiry date must be after the start date.");
    }
    let usageLimit: number | undefined;
    if (input.usageLimit != null) {
      usageLimit = Math.round(input.usageLimit);
      if (!Number.isFinite(usageLimit) || usageLimit < 1) {
        throw new Error("Usage limit must be at least 1.");
      }
    }
    const duplicate = await ctx.db
      .query("coupons")
      .withIndex("by_code", (q) => q.eq("code", code))
      .unique();
    if (duplicate && duplicate._id !== args.couponId) {
      throw new Error(`Coupon code ${code} already exists.`);
    }
    const now = Date.now();
    const data = {
      code,
      title: input.title?.trim().slice(0, 80) || undefined,
      type: input.type,
      value,
      minPurchase,
      maxDiscount,
      startsAt: input.startsAt,
      expiresAt: input.expiresAt,
      usageLimit,
      active: input.active,
      updatedAt: now,
    };
    let couponId = args.couponId;
    if (couponId) {
      const existing = await ctx.db.get("coupons", couponId);
      if (!existing) throw new Error("Coupon not found.");
      await ctx.db.patch("coupons", couponId, data);
    } else {
      couponId = await ctx.db.insert("coupons", { ...data, usageCount: 0, createdAt: now });
    }
    await writeAudit(
      ctx,
      admin,
      args.couponId ? "coupon.update" : "coupon.create",
      "coupons",
      couponId,
      { code, type: input.type, value, active: input.active },
    );
    return { couponId, code };
  },
});

export const removeCoupon = mutation({
  args: { token: v.string(), couponId: v.id("coupons") },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const coupon = await ctx.db.get("coupons", args.couponId);
    if (!coupon) throw new Error("Coupon not found.");
    await ctx.db.delete("coupons", coupon._id);
    await writeAudit(ctx, admin, "coupon.delete", "coupons", coupon._id, { code: coupon.code });
    return { ok: true };
  },
});

export const listOffers = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const offers = await ctx.db.query("offers").take(100);
    return offers.sort((a, b) => a.sortOrder - b.sortOrder);
  },
});

export const saveOffer = mutation({
  args: {
    token: v.string(),
    offerId: v.optional(v.id("offers")),
    input: offerInputValidator,
  },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const input = args.input;
    const title = input.title.trim();
    if (title.length < 2 || title.length > 100) throw new Error("Offer title must be 2–100 characters.");
    const ctaHref = input.ctaHref?.trim() || undefined;
    if (ctaHref && !ctaHref.startsWith("/") && !ctaHref.startsWith("https://")) {
      throw new Error("Offer link must start with / or https://");
    }
    const sortOrder = Math.round(input.sortOrder);
    if (!Number.isFinite(sortOrder)) throw new Error("Sort order must be a number.");
    const now = Date.now();
    const data = {
      title,
      subtitle: input.subtitle?.trim().slice(0, 160) || undefined,
      description: input.description?.trim().slice(0, 300) || undefined,
      badge: input.badge?.trim().slice(0, 30) || undefined,
      ctaLabel: input.ctaLabel?.trim().slice(0, 30) || undefined,
      ctaHref,
      active: input.active,
      sortOrder,
      updatedAt: now,
    };
    let offerId = args.offerId;
    if (offerId) {
      const existing = await ctx.db.get("offers", offerId);
      if (!existing) throw new Error("Offer not found.");
      await ctx.db.patch("offers", offerId, data);
    } else {
      offerId = await ctx.db.insert("offers", { ...data, createdAt: now });
    }
    await writeAudit(
      ctx,
      admin,
      args.offerId ? "offer.update" : "offer.create",
      "offers",
      offerId,
      { title, active: input.active },
    );
    return { offerId };
  },
});

export const removeOffer = mutation({
  args: { token: v.string(), offerId: v.id("offers") },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const offer = await ctx.db.get("offers", args.offerId);
    if (!offer) throw new Error("Offer not found.");
    await ctx.db.delete("offers", offer._id);
    await writeAudit(ctx, admin, "offer.delete", "offers", offer._id, { title: offer.title });
    return { ok: true };
  },
});
