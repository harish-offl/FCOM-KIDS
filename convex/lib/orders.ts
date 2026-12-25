import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { resolveImage, type CatalogCtx } from "./catalog";
import { variantSellingPrice } from "./pricing";

export type PricedLine = {
  productId: Id<"products">;
  variantId: Id<"productVariants">;
  name: string;
  slug: string;
  sku: string;
  size: string;
  colour: string;
  image?: string;
  unitPrice: number;
  mrp: number;
  quantity: number;
  lineTotal: number;
  available: number;
  lowStockThreshold: number;
  inStock: boolean;
};

export type UnavailableLine = {
  productId: string;
  variantId: string;
  quantity: number;
  reason: string;
};

export async function priceCartLines(
  ctx: CatalogCtx,
  items: { productId: Id<"products">; variantId: Id<"productVariants">; quantity: number }[],
): Promise<{ lines: PricedLine[]; unavailable: UnavailableLine[] }> {
  const lines: PricedLine[] = [];
  const unavailable: UnavailableLine[] = [];
  const merged = new Map<string, { productId: Id<"products">; variantId: Id<"productVariants">; quantity: number }>();
  for (const item of items) {
    if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
      unavailable.push({
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
        reason: "Invalid quantity.",
      });
      continue;
    }
    const key = item.variantId as string;
    const existing = merged.get(key);
    if (existing) existing.quantity += Math.floor(item.quantity);
    else merged.set(key, { ...item, quantity: Math.floor(item.quantity) });
  }

  for (const item of merged.values()) {
    if (item.quantity > 10) {
      unavailable.push({
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
        reason: "Maximum 10 units per variant are allowed per order.",
      });
      continue;
    }
    const product = await ctx.db.get("products", item.productId);
    if (!product || product.status !== "published") {
      unavailable.push({
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
        reason: "This product is no longer available.",
      });
      continue;
    }
    const variant = await ctx.db.get("productVariants", item.variantId);
    if (!variant || !variant.active || variant.productId !== product._id) {
      unavailable.push({
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
        reason: "The selected size/colour is no longer available.",
      });
      continue;
    }
    const stock = await ctx.db
      .query("inventory")
      .withIndex("by_variant", (q) => q.eq("variantId", variant._id))
      .unique();
    if (!stock) {
      unavailable.push({
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
        reason: "Stock record is missing for this size.",
      });
      continue;
    }
    const unitPrice = variantSellingPrice(product, variant);
    const image = product.images.length ? await resolveImage(ctx, product.images[0]) : undefined;
    lines.push({
      productId: product._id,
      variantId: variant._id,
      name: product.name,
      slug: product.slug,
      sku: variant.sku,
      size: variant.size,
      colour: variant.colour,
      image,
      unitPrice,
      mrp: product.basePrice,
      quantity: item.quantity,
      lineTotal: unitPrice * item.quantity,
      available: stock.available,
      lowStockThreshold: stock.lowStockThreshold,
      inStock: stock.available >= item.quantity,
    });
  }

  return { lines, unavailable };
}

export async function restockOrder(
  ctx: MutationCtx,
  order: Doc<"orders">,
  admin: { _id: Id<"adminUsers">; name: string } | null,
  reason: string,
) {
  if (order.stockRestored || !order.stockReserved) return;
  const now = Date.now();
  const items = await ctx.db
    .query("orderItems")
    .withIndex("by_order", (q) => q.eq("orderId", order._id))
    .take(200);
  for (const item of items) {
    if (!item.variantId) continue;
    const stock = await ctx.db
      .query("inventory")
      .withIndex("by_variant", (q) => q.eq("variantId", item.variantId as Id<"productVariants">))
      .unique();
    if (!stock) continue;
    const previousAvailable = stock.available;
    const newAvailable = previousAvailable + item.quantity;
    await ctx.db.patch("inventory", stock._id, {
      available: newAvailable,
      reserved: Math.max(0, stock.reserved - item.quantity),
      updatedAt: now,
    });
    await ctx.db.insert("stockAdjustments", {
      productId: stock.productId,
      variantId: stock.variantId,
      sku: stock.sku,
      delta: item.quantity,
      previousAvailable,
      newAvailable,
      reason: "order_cancelled",
      note: reason,
      adminId: admin?._id,
      adminName: admin?.name,
      orderId: order._id,
      createdAt: now,
    });
    const product = await ctx.db.get("products", stock.productId);
    if (product) {
      await ctx.db.patch("products", product._id, {
        soldCount: Math.max(0, product.soldCount - item.quantity),
        updatedAt: now,
      });
    }
  }
  await ctx.db.patch("orders", order._id, { stockRestored: true, updatedAt: now });
}

export async function releaseReservedForDelivered(ctx: MutationCtx, order: Doc<"orders">) {
  if (!order.stockReserved || order.stockRestored) return;
  const items = await ctx.db
    .query("orderItems")
    .withIndex("by_order", (q) => q.eq("orderId", order._id))
    .take(200);
  for (const item of items) {
    if (!item.variantId) continue;
    const stock = await ctx.db
      .query("inventory")
      .withIndex("by_variant", (q) => q.eq("variantId", item.variantId as Id<"productVariants">))
      .unique();
    if (!stock) continue;
    await ctx.db.patch("inventory", stock._id, {
      reserved: Math.max(0, stock.reserved - item.quantity),
      updatedAt: Date.now(),
    });
  }
}

export async function hydrateOrder(ctx: CatalogCtx, order: Doc<"orders">) {
  const items = await ctx.db
    .query("orderItems")
    .withIndex("by_order", (q) => q.eq("orderId", order._id))
    .take(200);
  const transactions = await ctx.db
    .query("paymentTransactions")
    .withIndex("by_order", (q) => q.eq("orderId", order._id))
    .take(10);
  const paymentTransactions = [];
  for (const tx of transactions) {
    let proofUrl: string | null = null;
    if (tx.proofStorageId) {
      proofUrl = await ctx.storage.getUrl(tx.proofStorageId);
    }
    paymentTransactions.push({ ...tx, proofUrl });
  }
  const verifications = await ctx.db
    .query("paymentVerifications")
    .withIndex("by_order", (q) => q.eq("orderId", order._id))
    .order("desc")
    .take(30);
  return { order, items, paymentTransactions, verifications };
}

export type HydratedOrder = Awaited<ReturnType<typeof hydrateOrder>>;

export async function cancelOrder(
  ctx: MutationCtx,
  order: Doc<"orders">,
  admin: { _id: Id<"adminUsers">; name: string },
  reason: string,
) {
  if (order.orderStatus === "cancelled") return;
  if (order.orderStatus === "shipped" || order.orderStatus === "delivered") {
    throw new Error("Orders that are already shipped or delivered cannot be cancelled.");
  }
  const now = Date.now();
  await ctx.db.patch("orders", order._id, {
    orderStatus: "cancelled",
    cancelledAt: now,
    cancelReason: reason,
    updatedAt: now,
  });
  await restockOrder(ctx, order, admin, reason);
}
