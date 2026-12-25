import type { Doc } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

export function variantSellingPrice(
  product: Doc<"products">,
  variant?: Doc<"productVariants"> | null,
): number {
  if (variant && typeof variant.price === "number" && variant.price > 0) {
    return Math.min(variant.price, product.basePrice);
  }
  if (typeof product.discountPrice === "number" && product.discountPrice > 0) {
    return Math.min(product.discountPrice, product.basePrice);
  }
  return product.basePrice;
}

export type CouponEvaluation =
  | { applied: true; code: string; title?: string; discount: number; message: string }
  | { applied: false; code?: string; discount: 0; error?: string };

export async function evaluateCoupon(
  ctx: QueryCtx | MutationCtx,
  rawCode: string | undefined,
  subtotal: number,
  now: number,
): Promise<CouponEvaluation> {
  const code = (rawCode ?? "").trim().toUpperCase();
  if (!code) return { applied: false, discount: 0 };
  const coupon = await ctx.db
    .query("coupons")
    .withIndex("by_code", (q) => q.eq("code", code))
    .unique();
  if (!coupon) return { applied: false, code, discount: 0, error: "That coupon code was not found." };
  if (!coupon.active) return { applied: false, code, discount: 0, error: "This coupon is no longer active." };
  if (coupon.startsAt && now < coupon.startsAt) {
    return { applied: false, code, discount: 0, error: "This coupon is not active yet." };
  }
  if (coupon.expiresAt && now > coupon.expiresAt) {
    return { applied: false, code, discount: 0, error: "This coupon has expired." };
  }
  if (coupon.usageLimit != null && coupon.usageCount >= coupon.usageLimit) {
    return { applied: false, code, discount: 0, error: "This coupon has reached its usage limit." };
  }
  if (subtotal < coupon.minPurchase) {
    return {
      applied: false,
      code,
      discount: 0,
      error: `Add items worth ₹${Math.max(0, coupon.minPurchase - subtotal).toLocaleString("en-IN")} more to use ${code}.`,
    };
  }
  let discount =
    coupon.type === "percentage" ? Math.round((subtotal * coupon.value) / 100) : Math.round(coupon.value);
  if (coupon.maxDiscount != null) discount = Math.min(discount, coupon.maxDiscount);
  discount = Math.max(0, Math.min(discount, subtotal));
  return {
    applied: true,
    code: coupon.code,
    title: coupon.title,
    discount,
    message: `${coupon.code} applied — you saved ₹${discount.toLocaleString("en-IN")}.`,
  };
}

export function calculateShipping(
  subtotal: number,
  discount: number,
  shippingCharge: number,
  freeShippingThreshold: number,
): number {
  if (subtotal <= 0) return 0;
  if (freeShippingThreshold > 0 && subtotal - discount >= freeShippingThreshold) return 0;
  if (shippingCharge <= 0) return 0;
  return shippingCharge;
}

export async function getSiteSettings(ctx: QueryCtx | MutationCtx) {
  return ctx.db
    .query("siteSettings")
    .withIndex("by_key", (q) => q.eq("key", "main"))
    .unique();
}
