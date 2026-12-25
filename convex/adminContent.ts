import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireAdmin, writeAudit } from "./lib/auth";
import { homepageContentShape, imageValidator } from "./lib/validators";

const homepageInputValidator = v.object({
  announcement: homepageContentShape.announcement,
  hero: homepageContentShape.hero,
  featuredCategoryIds: homepageContentShape.featuredCategoryIds,
  featuredProductIds: homepageContentShape.featuredProductIds,
  about: homepageContentShape.about,
  whyChoose: homepageContentShape.whyChoose,
  testimonials: homepageContentShape.testimonials,
  social: homepageContentShape.social,
  newsletter: homepageContentShape.newsletter,
  footer: homepageContentShape.footer,
  sections: homepageContentShape.sections,
});

const bannerInputValidator = v.object({
  title: v.string(),
  subtitle: v.optional(v.string()),
  description: v.optional(v.string()),
  badge: v.optional(v.string()),
  image: v.optional(imageValidator),
  ctaLabel: v.optional(v.string()),
  ctaHref: v.optional(v.string()),
  placement: v.union(v.literal("home_promo"), v.literal("shop_top")),
  theme: v.union(
    v.literal("sunshine"),
    v.literal("plum"),
    v.literal("crimson"),
    v.literal("espresso"),
  ),
  active: v.boolean(),
  sortOrder: v.number(),
  startsAt: v.optional(v.number()),
  endsAt: v.optional(v.number()),
});

const collectionInputValidator = v.object({
  title: v.string(),
  slug: v.optional(v.string()),
  description: v.string(),
  image: v.optional(v.string()),
  badge: v.optional(v.string()),
  productIds: v.array(v.id("products")),
  active: v.boolean(),
  sortOrder: v.number(),
});

function assertLink(value: string | undefined, field: string) {
  if (!value || !value.trim()) return undefined;
  const trimmed = value.trim();
  if (
    !trimmed.startsWith("/") &&
    !trimmed.startsWith("#") &&
    !trimmed.startsWith("https://") &&
    !trimmed.startsWith("http://")
  ) {
    throw new Error(`${field} must start with /, # or https://`);
  }
  if (trimmed.length > 300) throw new Error(`${field} is too long.`);
  return trimmed;
}

export const getHomepage = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const content = await ctx.db
      .query("homepageContent")
      .withIndex("by_key", (q) => q.eq("key", "main"))
      .unique();
    const categories = (await ctx.db.query("categories").take(100))
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((c) => ({ _id: c._id, name: c.name, slug: c.slug, active: c.active }));
    const products = (await ctx.db.query("products").take(400))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((p) => ({ _id: p._id, name: p.name, slug: p.slug, status: p.status }));

    let raw: Record<string, unknown> | null = null;
    if (content) {
      const heroImageUrl = content.hero.image?.url
        ? content.hero.image.url
        : content.hero.image?.storageId
          ? ((await ctx.storage.getUrl(content.hero.image.storageId)) ?? undefined)
          : undefined;
      const secondaryImageUrl = content.hero.secondaryImage?.url
        ? content.hero.secondaryImage.url
        : content.hero.secondaryImage?.storageId
          ? ((await ctx.storage.getUrl(content.hero.secondaryImage.storageId)) ?? undefined)
          : undefined;
      const aboutImageUrl = content.about.image?.url
        ? content.about.image.url
        : content.about.image?.storageId
          ? ((await ctx.storage.getUrl(content.about.image.storageId)) ?? undefined)
          : undefined;
      const socialImageUrls = [];
      for (const image of content.social.images) {
        const url =
          image.url ??
          (image.storageId ? ((await ctx.storage.getUrl(image.storageId)) ?? undefined) : undefined);
        if (url) socialImageUrls.push(url);
      }
      raw = {
        announcement: content.announcement,
        hero: { ...content.hero, imageUrl: heroImageUrl, secondaryImageUrl },
        featuredCategoryIds: content.featuredCategoryIds,
        featuredProductIds: content.featuredProductIds,
        about: { ...content.about, imageUrl: aboutImageUrl },
        whyChoose: content.whyChoose,
        testimonials: content.testimonials,
        social: { ...content.social, imageUrls: socialImageUrls },
        newsletter: content.newsletter,
        footer: content.footer,
        sections: content.sections,
        updatedAt: content.updatedAt,
      };
    }

    const banners = [];
    for (const banner of await ctx.db.query("banners").take(50)) {
      const imageUrl =
        banner.image?.url ??
        (banner.image?.storageId
          ? ((await ctx.storage.getUrl(banner.image.storageId)) ?? undefined)
          : undefined);
      banners.push({ ...banner, imageUrl });
    }
    const collections = await ctx.db.query("collections").take(50);
    return {
      content: raw,
      categories,
      products,
      banners: banners.sort((a, b) => a.sortOrder - b.sortOrder),
      collections: collections.sort((a, b) => a.sortOrder - b.sortOrder),
    };
  },
});

export const updateHomepage = mutation({
  args: { token: v.string(), input: homepageInputValidator },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const input = args.input;
    if (input.hero.heading.trim().length < 2) throw new Error("Hero heading is required.");
    if (input.hero.heading.length > 100) throw new Error("Hero heading is too long (max 100).");
    if (input.hero.highlight.length > 60) throw new Error("Hero highlight is too long.");
    if (input.hero.description.length > 500) throw new Error("Hero description is too long.");
    assertLink(input.hero.primaryCta.href, "Primary CTA link");
    assertLink(input.hero.secondaryCta.href, "Secondary CTA link");
    assertLink(input.announcement.linkHref, "Announcement link");
    if (input.featuredCategoryIds.length > 16) throw new Error("Pick at most 16 featured categories.");
    if (input.featuredProductIds.length > 24) throw new Error("Pick at most 24 featured products.");
    for (const id of input.featuredCategoryIds) {
      const cat = await ctx.db.get("categories", id);
      if (!cat) throw new Error("One of the selected categories no longer exists.");
    }
    for (const id of input.featuredProductIds) {
      const product = await ctx.db.get("products", id);
      if (!product) throw new Error("One of the selected products no longer exists.");
    }
    if (input.whyChoose.items.length > 8) throw new Error("Add at most 8 'Why choose' items.");
    if (input.testimonials.items.length > 12) throw new Error("Add at most 12 testimonials.");
    for (const item of input.testimonials.items) {
      if (item.rating < 1 || item.rating > 5) throw new Error("Testimonial ratings must be 1–5.");
    }
    if (input.social.images.length > 12) throw new Error("Add at most 12 social images.");
    assertLink(input.social.instagramUrl, "Instagram URL");
    for (const image of [input.hero.image, input.hero.secondaryImage, input.about.image]) {
      if (image?.storageId) {
        const meta = await ctx.db.system.get("_storage", image.storageId);
        if (!meta) throw new Error("An uploaded image could not be found. Upload it again.");
      }
    }
    const now = Date.now();
    const existing = await ctx.db
      .query("homepageContent")
      .withIndex("by_key", (q) => q.eq("key", "main"))
      .unique();
    const data = { ...input, updatedAt: now, updatedBy: admin._id };
    if (existing) {
      await ctx.db.patch("homepageContent", existing._id, data);
    } else {
      await ctx.db.insert("homepageContent", { key: "main", ...data });
    }
    await writeAudit(ctx, admin, "content.homepage_update", "homepageContent", "main", {
      heroHeading: input.hero.heading,
    });
    return { ok: true };
  },
});

export const listBanners = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const banners = await ctx.db.query("banners").take(50);
    const out = [];
    for (const banner of banners) {
      const imageUrl =
        banner.image?.url ??
        (banner.image?.storageId
          ? ((await ctx.storage.getUrl(banner.image.storageId)) ?? undefined)
          : undefined);
      out.push({ ...banner, imageUrl });
    }
    return out.sort((a, b) => a.sortOrder - b.sortOrder);
  },
});

export const saveBanner = mutation({
  args: {
    token: v.string(),
    bannerId: v.optional(v.id("banners")),
    input: bannerInputValidator,
  },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const input = args.input;
    const title = input.title.trim();
    if (title.length < 2 || title.length > 100) throw new Error("Banner title must be 2–100 characters.");
    const ctaHref = assertLink(input.ctaHref, "Banner CTA link");
    if (input.startsAt != null && input.endsAt != null && input.endsAt <= input.startsAt) {
      throw new Error("Banner end date must be after its start date.");
    }
    if (input.image?.storageId) {
      const meta = await ctx.db.system.get("_storage", input.image.storageId);
      if (!meta) throw new Error("Banner image was not found. Upload it again.");
    }
    const now = Date.now();
    const data = {
      title,
      subtitle: input.subtitle?.trim().slice(0, 160) || undefined,
      description: input.description?.trim().slice(0, 400) || undefined,
      badge: input.badge?.trim().slice(0, 30) || undefined,
      image: input.image,
      ctaLabel: input.ctaLabel?.trim().slice(0, 30) || undefined,
      ctaHref,
      placement: input.placement,
      theme: input.theme,
      active: input.active,
      sortOrder: Math.round(input.sortOrder) || 0,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      updatedAt: now,
    };
    let bannerId = args.bannerId;
    if (bannerId) {
      const existing = await ctx.db.get("banners", bannerId);
      if (!existing) throw new Error("Banner not found.");
      await ctx.db.patch("banners", bannerId, data);
    } else {
      bannerId = await ctx.db.insert("banners", { ...data, createdAt: now });
    }
    await writeAudit(
      ctx,
      admin,
      args.bannerId ? "banner.update" : "banner.create",
      "banners",
      bannerId,
      { title, placement: input.placement, active: input.active },
    );
    return { bannerId };
  },
});

export const removeBanner = mutation({
  args: { token: v.string(), bannerId: v.id("banners") },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const banner = await ctx.db.get("banners", args.bannerId);
    if (!banner) throw new Error("Banner not found.");
    await ctx.db.delete("banners", banner._id);
    await writeAudit(ctx, admin, "banner.delete", "banners", banner._id, { title: banner.title });
    return { ok: true };
  },
});

export const saveCollection = mutation({
  args: {
    token: v.string(),
    collectionId: v.optional(v.id("collections")),
    input: collectionInputValidator,
  },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const input = args.input;
    const title = input.title.trim();
    if (title.length < 2 || title.length > 80) throw new Error("Collection title must be 2–80 characters.");
    const slug = (input.slug?.trim() || title)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    if (!slug) throw new Error("Enter a valid collection slug.");
    const duplicate = await ctx.db
      .query("collections")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (duplicate && duplicate._id !== args.collectionId) {
      throw new Error("Another collection already uses that slug.");
    }
    if (input.productIds.length > 40) throw new Error("A collection can include at most 40 products.");
    for (const id of input.productIds) {
      const product = await ctx.db.get("products", id);
      if (!product) throw new Error("One of the selected products no longer exists.");
    }
    const now = Date.now();
    const data = {
      title,
      slug,
      description: input.description.trim().slice(0, 500),
      image: input.image?.trim() || undefined,
      badge: input.badge?.trim().slice(0, 30) || undefined,
      productIds: input.productIds,
      active: input.active,
      sortOrder: Math.round(input.sortOrder) || 0,
      updatedAt: now,
    };
    let collectionId = args.collectionId;
    if (collectionId) {
      const existing = await ctx.db.get("collections", collectionId);
      if (!existing) throw new Error("Collection not found.");
      await ctx.db.patch("collections", collectionId, data);
    } else {
      collectionId = await ctx.db.insert("collections", { ...data, createdAt: now });
    }
    await writeAudit(
      ctx,
      admin,
      args.collectionId ? "collection.update" : "collection.create",
      "collections",
      collectionId,
      { title, slug, active: input.active },
    );
    return { collectionId, slug };
  },
});

export const removeCollection = mutation({
  args: { token: v.string(), collectionId: v.id("collections") },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const collection = await ctx.db.get("collections", args.collectionId);
    if (!collection) throw new Error("Collection not found.");
    await ctx.db.delete("collections", collection._id);
    await writeAudit(ctx, admin, "collection.delete", "collections", collection._id, {
      title: collection.title,
    });
    return { ok: true };
  },
});
