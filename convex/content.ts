import { query } from "./_generated/server";
import { v } from "convex/values";
import { buildProductCard, buildProductCards, resolveImage, resolveImages } from "./lib/catalog";
import { getSiteSettings } from "./lib/pricing";

export const getSiteConfig = query({
  args: {},
  handler: async (ctx) => {
    const settings = await getSiteSettings(ctx);
    if (!settings) return null;
    const logoImage = await resolveImage(ctx, settings.logoImage);
    return {
      storeName: settings.storeName,
      tagline: settings.tagline,
      logoText: settings.logoText,
      logoImage,
      faviconUrl: settings.faviconUrl,
      address: settings.address,
      contactNumber: settings.contactNumber,
      whatsappNumber: settings.whatsappNumber,
      email: settings.email,
      social: settings.social,
      shippingCharge: settings.shippingCharge,
      freeShippingThreshold: settings.freeShippingThreshold,
      customisation: settings.customisation,
    };
  },
});

export const getPaymentConfig = query({
  args: {},
  handler: async (ctx) => {
    const settings = await ctx.db
      .query("paymentSettings")
      .withIndex("by_key", (q) => q.eq("key", "main"))
      .unique();
    const razorpaySecretConfigured = Boolean(process.env.RAZORPAY_KEY_SECRET);
    if (!settings) {
      return {
        codEnabled: true,
        codMaxAmount: undefined,
        codInstructions: "",
        upiEnabled: false,
        upiId: "",
        upiPayeeName: "",
        upiInstructions: "",
        upiQrImageUrl: "/upi-payment-qr.jpeg",
        upiQrImageAlt: "FCOM Kids UPI payment QR",
        razorpayEnabled: false,
        razorpayKeyId: "",
        razorpayInstructions: "",
        razorpaySecretConfigured,
      };
    }
    const qrImage =
      settings.upiQrImage === null
        ? null
        : settings.upiQrImage ?? { url: "/upi-payment-qr.jpeg", alt: "FCOM Kids UPI payment QR" };
    return {
      codEnabled: settings.codEnabled,
      codMaxAmount: settings.codMaxAmount,
      codInstructions: settings.codInstructions,
      upiEnabled: settings.upiEnabled,
      upiId: settings.upiId,
      upiPayeeName: settings.upiPayeeName,
      upiInstructions: settings.upiInstructions,
      upiQrImageUrl: await resolveImage(ctx, qrImage),
      upiQrImageAlt: qrImage?.alt || "FCOM Kids UPI payment QR",
      razorpayEnabled: settings.razorpayEnabled,
      razorpayKeyId: (settings.razorpayKeyId || process.env.RAZORPAY_KEY_ID || "").trim(),
      razorpayInstructions: settings.razorpayInstructions,
      razorpaySecretConfigured,
    };
  },
});

export const activeBanners = query({
  args: { placement: v.optional(v.union(v.literal("home_promo"), v.literal("shop_top"))) },
  handler: async (ctx, args) => {
    const placement = args.placement ?? "home_promo";
    const rows = await ctx.db
      .query("banners")
      .withIndex("by_placement_active", (q) =>
        q.eq("placement", placement).eq("active", true),
      )
      .order("asc")
      .take(12);
    const now = Date.now();
    const out = [];
    for (const banner of rows) {
      if (banner.startsAt && now < banner.startsAt) continue;
      if (banner.endsAt && now > banner.endsAt) continue;
      out.push({
        _id: banner._id,
        title: banner.title,
        subtitle: banner.subtitle,
        description: banner.description,
        badge: banner.badge,
        image: await resolveImage(ctx, banner.image),
        ctaLabel: banner.ctaLabel,
        ctaHref: banner.ctaHref,
        theme: banner.theme,
      });
    }
    return out;
  },
});

export const getHomepage = query({
  args: {},
  handler: async (ctx) => {
    const [content, settings] = await Promise.all([
      ctx.db
        .query("homepageContent")
        .withIndex("by_key", (q) => q.eq("key", "main"))
        .unique(),
      getSiteSettings(ctx),
    ]);
    if (!content) return null;

    const heroImage = await resolveImage(ctx, content.hero.image);
    const heroSecondaryImage = await resolveImage(ctx, content.hero.secondaryImage);
    const aboutImage = await resolveImage(ctx, content.about.image);
    const socialImages = await resolveImages(ctx, content.social.images);

    const allCategories = await ctx.db.query("categories").take(60);
    const categoryMap = new Map(allCategories.map((c) => [c._id as string, c]));
    const activeCategories = allCategories
      .filter((c) => c.active)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    let featuredCategories = content.featuredCategoryIds
      .map((id) => categoryMap.get(id as string))
      .filter((c): c is NonNullable<typeof c> => Boolean(c && c.active))
      .map((c) => ({
        _id: c._id,
        name: c.name,
        slug: c.slug,
        description: c.description,
        image: c.image,
        accent: c.accent ?? "plum",
      }));
    if (featuredCategories.length === 0) {
      featuredCategories = activeCategories.slice(0, 8).map((c) => ({
        _id: c._id,
        name: c.name,
        slug: c.slug,
        description: c.description,
        image: c.image,
        accent: c.accent ?? "plum",
      }));
    }

    // Featured products, new arrivals, best sellers
    const published = await ctx.db
      .query("products")
      .withIndex("by_status", (q) => q.eq("status", "published"))
      .order("desc")
      .take(200);

    const featuredProducts = [];
    for (const id of content.featuredProductIds) {
      const product = await ctx.db.get("products", id);
      if (product && product.status === "published") {
        featuredProducts.push(await buildProductCard(ctx, product, categoryMap.get(product.categoryId as string)));
      }
    }
    if (featuredProducts.length === 0) {
      const fallback = published.filter((p) => p.isFeatured).slice(0, 8);
      featuredProducts.push(...(await buildProductCards(ctx, fallback)));
    }

    const newArrivals = await buildProductCards(
      ctx,
      published
        .filter((p) => p.isNewArrival)
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 8),
    );
    const bestSellers = await buildProductCards(
      ctx,
      published
        .filter((p) => p.isBestSeller || p.soldCount > 0)
        .sort((a, b) => b.soldCount - a.soldCount || b.createdAt - a.createdAt)
        .slice(0, 8),
    );

    // Promo banners
    const bannerRows = await ctx.db
      .query("banners")
      .withIndex("by_placement_active", (q) =>
        q.eq("placement", "home_promo").eq("active", true),
      )
      .order("asc")
      .take(6);
    const now = Date.now();
    const banners = [];
    for (const banner of bannerRows) {
      if (banner.startsAt && now < banner.startsAt) continue;
      if (banner.endsAt && now > banner.endsAt) continue;
      banners.push({
        _id: banner._id,
        title: banner.title,
        subtitle: banner.subtitle,
        description: banner.description,
        badge: banner.badge,
        image: await resolveImage(ctx, banner.image),
        ctaLabel: banner.ctaLabel,
        ctaHref: banner.ctaHref,
        theme: banner.theme,
      });
    }

    const offerRows = await ctx.db
      .query("offers")
      .withIndex("by_active_sort", (q) => q.eq("active", true))
      .order("asc")
      .take(6);
    const offers = offerRows.map((o) => ({
      _id: o._id,
      title: o.title,
      subtitle: o.subtitle,
      description: o.description,
      badge: o.badge,
      ctaLabel: o.ctaLabel,
      ctaHref: o.ctaHref,
    }));

    // Collections
    const collectionRows = await ctx.db
      .query("collections")
      .withIndex("by_active_sort", (q) => q.eq("active", true))
      .order("asc")
      .take(8);
    const collections = [];
    for (const collection of collectionRows) {
      const previewImages: string[] = [];
      let productCount = 0;
      for (const id of collection.productIds) {
        const p = await ctx.db.get("products", id);
        if (!p || p.status !== "published") continue;
        productCount += 1;
        if (previewImages.length < 3) {
          const card = await buildProductCard(ctx, p, categoryMap.get(p.categoryId as string));
          if (card.image) previewImages.push(card.image);
        }
      }
      collections.push({
        _id: collection._id,
        title: collection.title,
        slug: collection.slug,
        description: collection.description,
        image: collection.image,
        badge: collection.badge,
        productCount,
        previewImages,
      });
    }

    // Approved reviews for the storefront
    const reviewRows = await ctx.db
      .query("reviews")
      .withIndex("by_status_created", (q) => q.eq("status", "approved"))
      .order("desc")
      .take(8);
    const reviews = [];
    for (const review of reviewRows) {
      const product = await ctx.db.get("products", review.productId);
      if (!product || product.status !== "published") continue;
      reviews.push({
        _id: review._id,
        productId: review.productId,
        productName: product.name,
        productSlug: product.slug,
        customerName: review.customerName,
        rating: review.rating,
        title: review.title,
        body: review.body,
        createdAt: review.createdAt,
      });
    }

    return {
      content: {
        announcement: content.announcement,
        hero: {
          ...content.hero,
          image: heroImage,
          secondaryImage: heroSecondaryImage,
        },
        about: { ...content.about, image: aboutImage },
        whyChoose: content.whyChoose,
        testimonials: content.testimonials,
        social: { ...content.social, images: socialImages },
        newsletter: content.newsletter,
        footer: content.footer,
        sections: content.sections,
      },
      featuredCategories,
      featuredProducts,
      newArrivals,
      bestSellers,
      banners,
      offers,
      collections,
      reviews,
      store: settings
        ? {
            storeName: settings.storeName,
            tagline: settings.tagline,
            shippingCharge: settings.shippingCharge,
            freeShippingThreshold: settings.freeShippingThreshold,
            whatsappNumber: settings.whatsappNumber,
            contactNumber: settings.contactNumber,
            email: settings.email,
            address: settings.address,
          }
        : null,
    };
  },
});
