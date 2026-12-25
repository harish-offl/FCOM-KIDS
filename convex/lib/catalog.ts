import type { Doc } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";

export type CatalogCtx = Pick<QueryCtx, "db" | "storage">;
export type StorageCtx = Pick<QueryCtx, "storage">;
import { variantSellingPrice } from "./pricing";

export type ImageInput = { storageId?: string; url?: string; alt?: string };

export async function resolveImage(
  ctx: StorageCtx,
  image: ImageInput | null | undefined,
): Promise<string | undefined> {
  if (!image) return undefined;
  if (image.url) return image.url;
  if (image.storageId) {
    const url = await ctx.storage.getUrl(image.storageId as never);
    if (url) return url;
  }
  return undefined;
}

export async function resolveImages(ctx: CatalogCtx, images: ImageInput[] | undefined) {
  if (!images || images.length === 0) return [];
  const out: string[] = [];
  for (const image of images) {
    const url = await resolveImage(ctx, image);
    if (url) out.push(url);
  }
  return out;
}

export type ProductCardView = {
  _id: Doc<"products">["_id"];
  name: string;
  slug: string;
  shortDescription?: string;
  image?: string;
  images: string[];
  categoryName: string;
  categorySlug: string;
  price: number;
  mrp: number;
  compareAtPrice?: number;
  discountPercent: number;
  isNewArrival: boolean;
  isBestSeller: boolean;
  isFeatured: boolean;
  isOnSale: boolean;
  sizes: string[];
  sizesInStock: string[];
  colours: string[];
  totalAvailable: number;
  inStock: boolean;
  soldCount: number;
};

export async function buildProductCard(
  ctx: CatalogCtx,
  product: Doc<"products">,
  category?: Doc<"categories"> | null,
): Promise<ProductCardView> {
  const cat = category ?? (await ctx.db.get("categories", product.categoryId));
  const variants = await ctx.db
    .query("productVariants")
    .withIndex("by_product", (q) => q.eq("productId", product._id))
    .take(120);
  const stockRows = await ctx.db
    .query("inventory")
    .withIndex("by_product", (q) => q.eq("productId", product._id))
    .take(120);
  const stockByVariant = new Map(stockRows.map((r) => [r.variantId as string, r]));
  const activeVariants = variants.filter((v) => v.active);

  const priced = activeVariants.length
    ? activeVariants.map((v) => variantSellingPrice(product, v))
    : [variantSellingPrice(product, null)];
  const price = Math.min(...priced);
  const mrp = product.basePrice;
  const compareAtPrice = price < mrp ? mrp : undefined;
  const images = await resolveImages(ctx, product.images);

  let totalAvailable = 0;
  const sizesInStockSet = new Set<string>();
  if (activeVariants.length) {
    for (const v of activeVariants) {
      const row = stockByVariant.get(v._id as string);
      const available = row?.available ?? 0;
      totalAvailable += Math.max(0, available);
      if (available > 0) sizesInStockSet.add(v.size);
    }
  }
  const variantSizes = activeVariants.map((v) => v.size);
  const sizes = product.sizes.length ? product.sizes : Array.from(new Set(variantSizes));
  const colours = product.colours.length
    ? product.colours
    : Array.from(new Set(activeVariants.map((v) => v.colour)));

  return {
    _id: product._id,
    name: product.name,
    slug: product.slug,
    shortDescription: product.shortDescription,
    image: images[0],
    images,
    categoryName: cat?.name ?? "Collection",
    categorySlug: cat?.slug ?? "",
    price,
    mrp,
    compareAtPrice,
    discountPercent: compareAtPrice ? Math.round(((compareAtPrice - price) / compareAtPrice) * 100) : 0,
    isNewArrival: product.isNewArrival,
    isBestSeller: product.isBestSeller,
    isFeatured: product.isFeatured,
    isOnSale: Boolean(compareAtPrice),
    sizes,
    sizesInStock: Array.from(sizesInStockSet),
    colours,
    totalAvailable,
    inStock: totalAvailable > 0,
    soldCount: product.soldCount,
  };
}

export async function buildProductCards(ctx: CatalogCtx, products: Doc<"products">[]) {
  const out: ProductCardView[] = [];
  for (const product of products) {
    out.push(await buildProductCard(ctx, product));
  }
  return out;
}

export async function buildProductDetail(
  ctx: CatalogCtx,
  product: Doc<"products">,
  category?: Doc<"categories"> | null,
) {
  const card = await buildProductCard(ctx, product, category);
  const cat = category ?? (await ctx.db.get("categories", product.categoryId));
  const variants = await ctx.db
    .query("productVariants")
    .withIndex("by_product", (q) => q.eq("productId", product._id))
    .take(120);
  const stockRows = await ctx.db
    .query("inventory")
    .withIndex("by_product", (q) => q.eq("productId", product._id))
    .take(120);
  const stockByVariant = new Map(stockRows.map((r) => [r.variantId as string, r]));

  const detailVariants = variants
    .filter((v) => v.active)
    .map((v) => {
      const stock = stockByVariant.get(v._id as string);
      return {
        _id: v._id,
        size: v.size,
        colour: v.colour,
        sku: v.sku,
        price: variantSellingPrice(product, v),
        available: stock?.available ?? 0,
        lowStockThreshold: stock?.lowStockThreshold ?? 5,
      };
    });

  return {
    ...card,
    description: product.description,
    sku: product.sku,
    deliveryInfo: product.deliveryInfo,
    fabricCare: product.fabricCare,
    categoryId: product.categoryId,
    categoryName: cat?.name ?? "Collection",
    categorySlug: cat?.slug ?? "",
    variants: detailVariants,
  };
}

export type ProductDetailView = Awaited<ReturnType<typeof buildProductDetail>>;
