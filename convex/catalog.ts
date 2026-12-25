import { query } from "./_generated/server";
import { v } from "convex/values";
import { buildProductCard, buildProductCards, buildProductDetail } from "./lib/catalog";
import { getSiteSettings } from "./lib/pricing";

const sortValidator = v.union(
  v.literal("newest"),
  v.literal("price_asc"),
  v.literal("price_desc"),
  v.literal("featured"),
  v.literal("best_selling"),
);

export const listCategories = query({
  args: {},
  handler: async (ctx) => {
    const categories = await ctx.db
      .query("categories")
      .withIndex("by_active_sort", (q) => q.eq("active", true))
      .order("asc")
      .take(40);
    return categories.map((c) => ({
      _id: c._id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      image: c.image,
      accent: c.accent ?? "plum",
    }));
  },
});

export const listCollections = query({
  args: {},
  handler: async (ctx) => {
    const collections = await ctx.db
      .query("collections")
      .withIndex("by_active_sort", (q) => q.eq("active", true))
      .order("asc")
      .take(24);
    const result = [];
    for (const collection of collections) {
      const previewIds = collection.productIds.slice(0, 4);
      const previewImages: string[] = [];
      let count = 0;
      for (const id of collection.productIds) {
        const product = await ctx.db.get("products", id);
        if (product && product.status === "published") count += 1;
      }
      for (const id of previewIds) {
        const product = await ctx.db.get("products", id);
        if (!product || product.status !== "published") continue;
        const card = await buildProductCard(ctx, product);
        if (card.image) previewImages.push(card.image);
      }
      result.push({
        _id: collection._id,
        title: collection.title,
        slug: collection.slug,
        description: collection.description,
        image: collection.image,
        badge: collection.badge,
        productCount: count,
        previewImages,
      });
    }
    return result;
  },
});

export const collectionBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const collection = await ctx.db
      .query("collections")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .unique();
    if (!collection || !collection.active) return null;
    const products = [];
    for (const id of collection.productIds) {
      const product = await ctx.db.get("products", id);
      if (!product || product.status !== "published") continue;
      products.push(await buildProductCard(ctx, product));
    }
    return {
      _id: collection._id,
      title: collection.title,
      slug: collection.slug,
      description: collection.description,
      image: collection.image,
      badge: collection.badge,
      products,
    };
  },
});

async function loadPublished(ctx: Parameters<typeof buildProductCard>[0]) {
  const products = await ctx.db
    .query("products")
    .withIndex("by_status", (q) => q.eq("status", "published"))
    .order("desc")
    .take(200);
  const categories = await ctx.db.query("categories").take(60);
  const categoryMap = new Map(categories.map((c) => [c._id as string, c]));
  const rows = [];
  for (const product of products) {
    const category = categoryMap.get(product.categoryId as string) ?? null;
    const card = await buildProductCard(ctx, product, category);
    rows.push({ product, card });
  }
  return rows;
}

export const shopProducts = query({
  args: {
    search: v.optional(v.string()),
    category: v.optional(v.string()),
    sizes: v.optional(v.array(v.string())),
    minPrice: v.optional(v.number()),
    maxPrice: v.optional(v.number()),
    availability: v.optional(
      v.union(v.literal("all"), v.literal("in_stock"), v.literal("out_of_stock")),
    ),
    sort: v.optional(sortValidator),
    newArrival: v.optional(v.boolean()),
    bestSeller: v.optional(v.boolean()),
    featured: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const rows = await loadPublished(ctx);
    const search = (args.search ?? "").trim().toLowerCase();
    const tokens = search.split(/\s+/).filter(Boolean);
    const sizeFilter = (args.sizes ?? []).map((s) => s.toLowerCase()).filter(Boolean);
    const availability = args.availability ?? "all";
    const sort = args.sort ?? "newest";

    let categoryId: string | null = null;
    if (args.category) {
      const category = await ctx.db
        .query("categories")
        .withIndex("by_slug", (q) => q.eq("slug", args.category as string))
        .unique();
      if (!category || !category.active) return { products: [], total: 0 };
      categoryId = category._id as string;
    }

    let filtered = rows.filter(({ product, card }) => {
      if (categoryId && (product.categoryId as string) !== categoryId) return false;
      if (args.newArrival && !product.isNewArrival) return false;
      if (args.bestSeller && !product.isBestSeller) return false;
      if (args.featured && !product.isFeatured) return false;
      if (sizeFilter.length) {
        const cardSizes = card.sizes.map((s) => s.toLowerCase());
        if (!sizeFilter.some((s) => cardSizes.includes(s))) return false;
      }
      if (args.minPrice != null && card.price < args.minPrice) return false;
      if (args.maxPrice != null && card.price > args.maxPrice) return false;
      if (availability === "in_stock" && !card.inStock) return false;
      if (availability === "out_of_stock" && card.inStock) return false;
      if (tokens.length) {
        const haystack = [
          product.name,
          product.description,
          product.shortDescription ?? "",
          product.sku,
          card.categoryName,
          card.categorySlug,
          ...card.colours,
          ...card.sizes,
        ]
          .join(" ")
          .toLowerCase();
        if (!tokens.every((token) => haystack.includes(token))) return false;
      }
      return true;
    });

    filtered = filtered.sort((a, b) => {
      switch (sort) {
        case "price_asc":
          return a.card.price - b.card.price;
        case "price_desc":
          return b.card.price - a.card.price;
        case "featured":
          return (
            Number(b.product.isFeatured) - Number(a.product.isFeatured) ||
            b.product.createdAt - a.product.createdAt
          );
        case "best_selling":
          return b.product.soldCount - a.product.soldCount || b.product.createdAt - a.product.createdAt;
        default:
          return b.product.createdAt - a.product.createdAt;
      }
    });

    return { products: filtered.map((r) => r.card), total: filtered.length };
  },
});

export const shopFacets = query({
  args: {},
  handler: async (ctx) => {
    const rows = await loadPublished(ctx);
    const sizesSet = new Set<string>();
    let minPrice = Number.POSITIVE_INFINITY;
    let maxPrice = 0;
    for (const { card } of rows) {
      for (const size of card.sizes) sizesSet.add(size);
      minPrice = Math.min(minPrice, card.price);
      maxPrice = Math.max(maxPrice, card.price);
    }
    const categories = await ctx.db
      .query("categories")
      .withIndex("by_active_sort", (q) => q.eq("active", true))
      .order("asc")
      .take(40);
    return {
      categories: categories.map((c) => ({ _id: c._id, name: c.name, slug: c.slug })),
      sizes: Array.from(sizesSet),
      priceRange: {
        min: Number.isFinite(minPrice) ? minPrice : 0,
        max: maxPrice,
      },
      totalProducts: rows.length,
    };
  },
});

export const productBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const product = await ctx.db
      .query("products")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .unique();
    if (!product || product.status !== "published") return null;
    const category = await ctx.db.get("categories", product.categoryId);
    const detail = await buildProductDetail(ctx, product, category);

    const approvedReviews = await ctx.db
      .query("reviews")
      .withIndex("by_product_status", (q) =>
        q.eq("productId", product._id).eq("status", "approved"),
      )
      .order("desc")
      .take(100);
    const reviewCount = approvedReviews.length;
    const rating =
      reviewCount > 0
        ? Math.round(
            (approvedReviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount) * 10,
          ) / 10
        : 0;

    const relatedRows = await ctx.db
      .query("products")
      .withIndex("by_category", (q) => q.eq("categoryId", product.categoryId))
      .take(40);
    const relatedPublished = relatedRows
      .filter((p) => p.status === "published" && p._id !== product._id)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 4);
    const related = await buildProductCards(ctx, relatedPublished);

    return {
      ...detail,
      rating,
      reviewCount,
      reviews: approvedReviews.slice(0, 30).map((r) => ({
        _id: r._id,
        customerName: r.customerName,
        rating: r.rating,
        title: r.title,
        body: r.body,
        createdAt: r.createdAt,
      })),
      related,
    };
  },
});

export const newArrivals = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limit = Math.min(Math.max(args.limit ?? 8, 1), 24);
    const rows = await loadPublished(ctx);
    return rows
      .filter((r) => r.product.isNewArrival)
      .sort((a, b) => b.product.createdAt - a.product.createdAt)
      .slice(0, limit)
      .map((r) => r.card);
  },
});

export const bestSellers = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limit = Math.min(Math.max(args.limit ?? 8, 1), 24);
    const rows = await loadPublished(ctx);
    return rows
      .filter((r) => r.product.isBestSeller || r.product.soldCount > 0)
      .sort((a, b) => b.product.soldCount - a.product.soldCount)
      .slice(0, limit)
      .map((r) => r.card);
  },
});

export const searchSuggestions = query({
  args: { term: v.string() },
  handler: async (ctx, args) => {
    const term = args.term.trim().toLowerCase();
    if (term.length < 2) return [];
    const rows = await loadPublished(ctx);
    return rows
      .filter(({ product, card }) => {
        const hay = `${product.name} ${product.sku} ${card.categoryName} ${card.colours.join(" ")}`.toLowerCase();
        return term.split(/\s+/).every((t) => hay.includes(t));
      })
      .slice(0, 6)
      .map(({ card }) => ({
        _id: card._id,
        name: card.name,
        slug: card.slug,
        image: card.image,
        price: card.price,
        categoryName: card.categoryName,
      }));
  },
});

export const storePolicy = query({
  args: { slug: v.union(v.literal("shipping"), v.literal("returns"), v.literal("privacy"), v.literal("terms")) },
  handler: async (ctx, args) => {
    const settings = await getSiteSettings(ctx);
    if (!settings) return null;
    return {
      title: args.slug,
      content: settings.policies[args.slug],
      storeName: settings.storeName,
      email: settings.email,
      phone: settings.contactNumber,
      address: settings.address,
    };
  },
});
