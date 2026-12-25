import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireAdmin, slugify, writeAudit } from "./lib/auth";
import {
  imageValidator,
  productStatusValidator,
  variantInputValidator,
} from "./lib/validators";
import { variantSellingPrice } from "./lib/pricing";

const productInputValidator = v.object({
  name: v.string(),
  slug: v.optional(v.string()),
  description: v.string(),
  shortDescription: v.optional(v.string()),
  categoryId: v.id("categories"),
  images: v.array(imageValidator),
  basePrice: v.number(),
  discountPrice: v.optional(v.number()),
  sku: v.string(),
  status: productStatusValidator,
  isFeatured: v.boolean(),
  isNewArrival: v.boolean(),
  isBestSeller: v.boolean(),
  deliveryInfo: v.optional(v.string()),
  fabricCare: v.optional(v.string()),
  variants: v.array(variantInputValidator),
});

const categoryInputValidator = v.object({
  name: v.string(),
  slug: v.optional(v.string()),
  description: v.string(),
  image: v.optional(v.string()),
  accent: v.optional(v.string()),
  sortOrder: v.number(),
  active: v.boolean(),
});

export const list = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const products = await ctx.db.query("products").take(400);
    const categories = await ctx.db.query("categories").take(100);
    const categoryMap = new Map(categories.map((c) => [c._id as string, c]));
    const inventory = await ctx.db.query("inventory").take(1500);
    const variants = await ctx.db.query("productVariants").take(1500);
    const stockByProduct = new Map<string, number>();
    for (const row of inventory) {
      const key = row.productId as string;
      stockByProduct.set(key, (stockByProduct.get(key) ?? 0) + row.available);
    }
    const variantsByProduct = new Map<string, typeof variants>();
    for (const variant of variants) {
      const key = variant.productId as string;
      const arr = variantsByProduct.get(key) ?? [];
      arr.push(variant);
      variantsByProduct.set(key, arr);
    }

    const result = [];
    for (const product of products.sort((a, b) => b.updatedAt - a.updatedAt)) {
      let image: string | undefined;
      for (const img of product.images) {
        if (img.url) {
          image = img.url;
          break;
        }
        if (img.storageId) {
          image = (await ctx.storage.getUrl(img.storageId)) ?? undefined;
          if (image) break;
        }
      }
      const pv = variantsByProduct.get(product._id as string) ?? [];
      const activeVariants = pv.filter((v) => v.active);
      const price = activeVariants.length
        ? Math.min(...activeVariants.map((v) => variantSellingPrice(product, v)))
        : variantSellingPrice(product, null);
      result.push({
        _id: product._id,
        name: product.name,
        slug: product.slug,
        sku: product.sku,
        image,
        categoryId: product.categoryId,
        categoryName: categoryMap.get(product.categoryId as string)?.name ?? "—",
        basePrice: product.basePrice,
        discountPrice: product.discountPrice,
        price,
        totalStock: stockByProduct.get(product._id as string) ?? 0,
        variantCount: pv.length,
        status: product.status,
        isFeatured: product.isFeatured,
        isNewArrival: product.isNewArrival,
        isBestSeller: product.isBestSeller,
        soldCount: product.soldCount,
        createdAt: product.createdAt,
        updatedAt: product.updatedAt,
      });
    }
    return result;
  },
});

export const get = query({
  args: { token: v.string(), productId: v.id("products") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const product = await ctx.db.get("products", args.productId);
    if (!product) return null;
    const categories = await ctx.db.query("categories").take(100);
    const variants = await ctx.db
      .query("productVariants")
      .withIndex("by_product", (q) => q.eq("productId", product._id))
      .take(120);
    const inventory = await ctx.db
      .query("inventory")
      .withIndex("by_product", (q) => q.eq("productId", product._id))
      .take(120);
    const invMap = new Map(inventory.map((i) => [i.variantId as string, i]));
    const images = [];
    for (const image of product.images) {
      const resolvedUrl =
        image.url ?? (image.storageId ? await ctx.storage.getUrl(image.storageId) : null);
      images.push({ ...image, resolvedUrl: resolvedUrl ?? undefined });
    }
    return {
      product: {
        _id: product._id,
        name: product.name,
        slug: product.slug,
        description: product.description,
        shortDescription: product.shortDescription,
        categoryId: product.categoryId,
        images,
        basePrice: product.basePrice,
        discountPrice: product.discountPrice,
        sku: product.sku,
        status: product.status,
        isFeatured: product.isFeatured,
        isNewArrival: product.isNewArrival,
        isBestSeller: product.isBestSeller,
        deliveryInfo: product.deliveryInfo,
        fabricCare: product.fabricCare,
      },
      variants: variants.map((v) => {
        const stock = invMap.get(v._id as string);
        return {
          _id: v._id,
          size: v.size,
          colour: v.colour,
          sku: v.sku,
          price: v.price,
          active: v.active,
          stock: stock?.available ?? 0,
          lowStockThreshold: stock?.lowStockThreshold ?? 5,
          reserved: stock?.reserved ?? 0,
        };
      }),
      categories: categories
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((c) => ({ _id: c._id, name: c.name, slug: c.slug, active: c.active })),
    };
  },
});

export const save = mutation({
  args: {
    token: v.string(),
    productId: v.optional(v.id("products")),
    input: productInputValidator,
  },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const input = args.input;
    const now = Date.now();

    const name = input.name.trim();
    if (name.length < 2 || name.length > 120) throw new Error("Product name must be 2–120 characters.");
    const description = input.description.trim();
    if (description.length < 10) throw new Error("Description must be at least 10 characters.");
    if (description.length > 6000) throw new Error("Description is too long (max 6000 characters).");
    const shortDescription = input.shortDescription?.trim().slice(0, 200) || undefined;
    const deliveryInfo = input.deliveryInfo?.trim().slice(0, 600) || undefined;
    const fabricCare = input.fabricCare?.trim().slice(0, 600) || undefined;

    const category = await ctx.db.get("categories", input.categoryId);
    if (!category) throw new Error("Please select a valid category.");

    const basePrice = Math.round(input.basePrice);
    if (!Number.isFinite(basePrice) || basePrice <= 0 || basePrice > 1000000) {
      throw new Error("MRP must be a positive amount.");
    }
    let discountPrice: number | undefined;
    if (input.discountPrice != null) {
      const sale = Math.round(input.discountPrice);
      if (!Number.isFinite(sale) || sale <= 0) throw new Error("Sale price must be a positive amount.");
      if (sale >= basePrice) throw new Error("Sale price must be less than the MRP.");
      discountPrice = sale;
    }

    const sku = input.sku.trim().toUpperCase();
    if (sku.length < 2 || sku.length > 60) throw new Error("Product SKU is required (2–60 characters).");
    const slug = slugify(input.slug?.trim() || name);
    if (!slug) throw new Error("Could not generate a product URL slug.");
    const slugClash = await ctx.db
      .query("products")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (slugClash && slugClash._id !== args.productId) {
      throw new Error("Another product already uses that slug. Choose a different slug.");
    }

    if (input.images.length > 8) throw new Error("A product can have at most 8 images.");
    const cleanImages = [];
    for (const img of input.images) {
      const url = img.url?.trim() || undefined;
      if (img.storageId) {
        const meta = await ctx.db.system.get("_storage", img.storageId);
        if (!meta) throw new Error("One of the uploaded images was not found. Upload it again.");
        const typeOk = meta.contentType?.startsWith("image/") ?? false;
        if (!typeOk) throw new Error("Product images must be image files.");
      }
      if (!url && !img.storageId) continue;
      cleanImages.push({ storageId: img.storageId, url, alt: img.alt?.trim() || name });
    }

    if (input.variants.length === 0) throw new Error("Add at least one size/colour variant.");
    if (input.variants.length > 60) throw new Error("Too many variants (max 60).");
    const seenCombos = new Set<string>();
    const seenSkus = new Set<string>();
    const cleanVariants = input.variants.map((variant) => {
      const size = variant.size.trim();
      const colour = variant.colour.trim() || "Default";
      const vSku = variant.sku.trim().toUpperCase();
      if (!size) throw new Error("Every variant needs a size.");
      if (size.length > 30) throw new Error("Size label is too long.");
      if (colour.length > 40) throw new Error("Colour label is too long.");
      if (vSku.length < 2 || vSku.length > 70) throw new Error(`Enter a valid SKU for size ${size}.`);
      const combo = `${size.toLowerCase()}||${colour.toLowerCase()}`;
      if (seenCombos.has(combo)) throw new Error(`Duplicate variant for ${size} / ${colour}.`);
      seenCombos.add(combo);
      if (seenSkus.has(vSku)) throw new Error(`Duplicate variant SKU: ${vSku}.`);
      seenSkus.add(vSku);
      const stock = Math.round(variant.stock);
      if (!Number.isFinite(stock) || stock < 0 || stock > 100000) {
        throw new Error(`Stock for ${size} must be between 0 and 100000.`);
      }
      const threshold = Math.round(variant.lowStockThreshold ?? 5);
      if (!Number.isFinite(threshold) || threshold < 0 || threshold > 10000) {
        throw new Error("Low stock threshold must be between 0 and 10000.");
      }
      let price: number | undefined;
      if (variant.price != null) {
        const p = Math.round(variant.price);
        if (!Number.isFinite(p) || p <= 0) throw new Error("Variant price must be positive.");
        price = p;
      }
      return {
        _id: variant._id,
        size,
        colour,
        sku: vSku,
        price,
        stock,
        threshold,
        active: variant.active,
      };
    });

    // Global SKU checks
    for (const variant of cleanVariants) {
      const existingSku = await ctx.db
        .query("productVariants")
        .withIndex("by_sku", (q) => q.eq("sku", variant.sku))
        .first();
      if (existingSku && existingSku.productId !== args.productId) {
        throw new Error(`Variant SKU ${variant.sku} is already used by another product.`);
      }
    }

    const sizes = Array.from(new Set(cleanVariants.map((v) => v.size)));
    const colours = Array.from(new Set(cleanVariants.map((v) => v.colour)));

    let productId = args.productId;

    if (productId) {
      const existing = await ctx.db.get("products", productId);
      if (!existing) throw new Error("Product not found.");
      await ctx.db.patch("products", productId, {
        name,
        slug,
        description,
        shortDescription,
        categoryId: input.categoryId,
        images: cleanImages,
        basePrice,
        discountPrice,
        sku,
        sizes,
        colours,
        status: input.status,
        isFeatured: input.isFeatured,
        isNewArrival: input.isNewArrival,
        isBestSeller: input.isBestSeller,
        deliveryInfo,
        fabricCare,
        updatedAt: now,
      });
    } else {
      productId = await ctx.db.insert("products", {
        name,
        slug,
        description,
        shortDescription,
        categoryId: input.categoryId,
        images: cleanImages,
        basePrice,
        discountPrice,
        sku,
        sizes,
        colours,
        status: input.status,
        isFeatured: input.isFeatured,
        isNewArrival: input.isNewArrival,
        isBestSeller: input.isBestSeller,
        deliveryInfo,
        fabricCare,
        soldCount: 0,
        createdAt: now,
        updatedAt: now,
      });
    }

    const currentVariants = await ctx.db
      .query("productVariants")
      .withIndex("by_product", (q) => q.eq("productId", productId as never))
      .take(120);
    const currentMap = new Map(currentVariants.map((v) => [v._id as string, v]));
    const keptIds = new Set(cleanVariants.filter((v) => v._id).map((v) => v._id as string));

    // Remove variants that were deleted in the editor
    for (const variant of currentVariants) {
      if (keptIds.has(variant._id as string)) continue;
      const stock = await ctx.db
        .query("inventory")
        .withIndex("by_variant", (q) => q.eq("variantId", variant._id))
        .unique();
      if (stock) await ctx.db.delete("inventory", stock._id);
      await ctx.db.delete("productVariants", variant._id);
    }

    for (const variant of cleanVariants) {
      let variantId = variant._id;
      if (variantId) {
        const existingVariant = currentMap.get(variantId as string);
        if (!existingVariant) throw new Error("A variant does not belong to this product.");
        await ctx.db.patch("productVariants", variantId, {
          size: variant.size,
          colour: variant.colour,
          sku: variant.sku,
          price: variant.price,
          active: variant.active,
          updatedAt: now,
        });
        const stock = await ctx.db
          .query("inventory")
          .withIndex("by_variant", (q) => q.eq("variantId", variantId as never))
          .unique();
        if (stock) {
          const delta = variant.stock - stock.available;
          await ctx.db.patch("inventory", stock._id, {
            sku: variant.sku,
            size: variant.size,
            colour: variant.colour,
            available: variant.stock,
            lowStockThreshold: variant.threshold,
            updatedAt: now,
          });
          if (delta !== 0) {
            await ctx.db.insert("stockAdjustments", {
              productId: productId as never,
              variantId: variantId as never,
              sku: variant.sku,
              delta,
              previousAvailable: stock.available,
              newAvailable: variant.stock,
              reason: "product_edit",
              note: "Stock updated from product editor",
              adminId: admin._id,
              adminName: admin.name,
              createdAt: now,
            });
          }
        } else {
          await ctx.db.insert("inventory", {
            productId: productId as never,
            variantId: variantId as never,
            sku: variant.sku,
            size: variant.size,
            colour: variant.colour,
            available: variant.stock,
            reserved: 0,
            lowStockThreshold: variant.threshold,
            updatedAt: now,
          });
          if (variant.stock > 0) {
            await ctx.db.insert("stockAdjustments", {
              productId: productId as never,
              variantId: variantId as never,
              sku: variant.sku,
              delta: variant.stock,
              previousAvailable: 0,
              newAvailable: variant.stock,
              reason: "initial_stock",
              note: "Inventory record created",
              adminId: admin._id,
              adminName: admin.name,
              createdAt: now,
            });
          }
        }
      } else {
        const insertedId = await ctx.db.insert("productVariants", {
          productId: productId as never,
          sku: variant.sku,
          size: variant.size,
          colour: variant.colour,
          price: variant.price,
          active: variant.active,
          createdAt: now,
          updatedAt: now,
        });
        variantId = insertedId;
        await ctx.db.insert("inventory", {
          productId: productId as never,
          variantId: insertedId,
          sku: variant.sku,
          size: variant.size,
          colour: variant.colour,
          available: variant.stock,
          reserved: 0,
          lowStockThreshold: variant.threshold,
          updatedAt: now,
        });
        if (variant.stock > 0) {
          await ctx.db.insert("stockAdjustments", {
            productId: productId as never,
            variantId: insertedId,
            sku: variant.sku,
            delta: variant.stock,
            previousAvailable: 0,
            newAvailable: variant.stock,
            reason: "initial_stock",
            note: "New variant added",
            adminId: admin._id,
            adminName: admin.name,
            createdAt: now,
          });
        }
      }
    }

    await writeAudit(
      ctx,
      admin,
      args.productId ? "product.update" : "product.create",
      "products",
      productId as string,
      { name, slug, basePrice, discountPrice, variantCount: cleanVariants.length },
    );
    return { productId, slug };
  },
});

export const remove = mutation({
  args: { token: v.string(), productId: v.id("products") },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const product = await ctx.db.get("products", args.productId);
    if (!product) throw new Error("Product not found.");

    const variants = await ctx.db
      .query("productVariants")
      .withIndex("by_product", (q) => q.eq("productId", product._id))
      .take(120);
    for (const variant of variants) {
      const stock = await ctx.db
        .query("inventory")
        .withIndex("by_variant", (q) => q.eq("variantId", variant._id))
        .unique();
      if (stock) await ctx.db.delete("inventory", stock._id);
      await ctx.db.delete("productVariants", variant._id);
    }
    const wishlistRows = await ctx.db
      .query("wishlist")
      .withIndex("by_product", (q) => q.eq("productId", product._id))
      .take(200);
    for (const row of wishlistRows) await ctx.db.delete("wishlist", row._id);

    const reviews = await ctx.db
      .query("reviews")
      .withIndex("by_product_status", (q) => q.eq("productId", product._id))
      .take(300);
    for (const review of reviews) await ctx.db.delete("reviews", review._id);

    const collections = await ctx.db.query("collections").take(100);
    for (const collection of collections) {
      if (collection.productIds.some((id) => id === product._id)) {
        await ctx.db.patch("collections", collection._id, {
          productIds: collection.productIds.filter((id) => id !== product._id),
          updatedAt: Date.now(),
        });
      }
    }
    const homepage = await ctx.db
      .query("homepageContent")
      .withIndex("by_key", (q) => q.eq("key", "main"))
      .unique();
    if (homepage && homepage.featuredProductIds.some((id) => id === product._id)) {
      await ctx.db.patch("homepageContent", homepage._id, {
        featuredProductIds: homepage.featuredProductIds.filter((id) => id !== product._id),
        updatedAt: Date.now(),
      });
    }

    await ctx.db.delete("products", product._id);
    await writeAudit(ctx, admin, "product.delete", "products", product._id, {
      name: product.name,
      sku: product.sku,
    });
    return { ok: true };
  },
});

export const listCategories = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const categories = await ctx.db.query("categories").take(100);
    const products = await ctx.db.query("products").take(500);
    return categories
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((c) => ({
        _id: c._id,
        name: c.name,
        slug: c.slug,
        description: c.description,
        image: c.image,
        accent: c.accent ?? "plum",
        sortOrder: c.sortOrder,
        active: c.active,
        productCount: products.filter((p) => p.categoryId === c._id).length,
      }));
  },
});

export const saveCategory = mutation({
  args: {
    token: v.string(),
    categoryId: v.optional(v.id("categories")),
    input: categoryInputValidator,
  },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const input = args.input;
    const name = input.name.trim();
    if (name.length < 2 || name.length > 60) throw new Error("Category name must be 2–60 characters.");
    const slug = slugify(input.slug?.trim() || name);
    if (!slug) throw new Error("Enter a valid category slug.");
    const existingSlug = await ctx.db
      .query("categories")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (existingSlug && existingSlug._id !== args.categoryId) {
      throw new Error("Another category already uses that slug.");
    }
    const sortOrder = Math.round(input.sortOrder);
    if (!Number.isFinite(sortOrder)) throw new Error("Sort order must be a number.");
    const now = Date.now();
    const data = {
      name,
      slug,
      description: input.description.trim().slice(0, 500),
      image: input.image?.trim() || undefined,
      accent: input.accent?.trim() || "plum",
      sortOrder,
      active: input.active,
      updatedAt: now,
    };
    let categoryId = args.categoryId;
    if (categoryId) {
      const existing = await ctx.db.get("categories", categoryId);
      if (!existing) throw new Error("Category not found.");
      await ctx.db.patch("categories", categoryId, data);
    } else {
      categoryId = await ctx.db.insert("categories", { ...data, createdAt: now });
    }
    await writeAudit(
      ctx,
      admin,
      args.categoryId ? "category.update" : "category.create",
      "categories",
      categoryId,
      { name, slug, active: input.active },
    );
    return { categoryId, slug };
  },
});

export const removeCategory = mutation({
  args: { token: v.string(), categoryId: v.id("categories") },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const category = await ctx.db.get("categories", args.categoryId);
    if (!category) throw new Error("Category not found.");
    const inUse = await ctx.db
      .query("products")
      .withIndex("by_category", (q) => q.eq("categoryId", category._id))
      .take(1);
    if (inUse.length > 0) {
      throw new Error("This category still has products. Move or delete them before removing it.");
    }
    const homepage = await ctx.db
      .query("homepageContent")
      .withIndex("by_key", (q) => q.eq("key", "main"))
      .unique();
    if (homepage && homepage.featuredCategoryIds.some((id) => id === category._id)) {
      await ctx.db.patch("homepageContent", homepage._id, {
        featuredCategoryIds: homepage.featuredCategoryIds.filter((id) => id !== category._id),
        updatedAt: Date.now(),
      });
    }
    await ctx.db.delete("categories", category._id);
    await writeAudit(ctx, admin, "category.delete", "categories", category._id, {
      name: category.name,
    });
    return { ok: true };
  },
});
