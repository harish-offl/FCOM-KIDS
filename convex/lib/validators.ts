import { v } from "convex/values";

export const imageValidator = v.object({
  storageId: v.optional(v.id("_storage")),
  url: v.optional(v.string()),
  alt: v.optional(v.string()),
});

export const ctaValidator = v.object({
  label: v.string(),
  href: v.string(),
});

export const addressValidator = v.object({
  line1: v.string(),
  line2: v.optional(v.string()),
  landmark: v.optional(v.string()),
  city: v.string(),
  state: v.string(),
  pincode: v.string(),
});

export const orderStatusValidator = v.union(
  v.literal("pending"),
  v.literal("confirmed"),
  v.literal("processing"),
  v.literal("shipped"),
  v.literal("delivered"),
  v.literal("cancelled"),
);

export const paymentStatusValidator = v.union(
  v.literal("pending"),
  v.literal("cod_pending"),
  v.literal("awaiting_verification"),
  v.literal("paid"),
  v.literal("failed"),
  v.literal("refunded"),
);

export const paymentMethodValidator = v.union(
  v.literal("cod"),
  v.literal("upi"),
  v.literal("razorpay"),
);

export const productStatusValidator = v.union(
  v.literal("draft"),
  v.literal("published"),
  v.literal("archived"),
);

export const couponTypeValidator = v.union(
  v.literal("percentage"),
  v.literal("fixed"),
);

export const reviewStatusValidator = v.union(
  v.literal("pending"),
  v.literal("approved"),
  v.literal("rejected"),
);

export const messageStatusValidator = v.union(
  v.literal("new"),
  v.literal("read"),
  v.literal("replied"),
);

export const orderIncludeValidator = v.optional(v.boolean());

export const cartItemInputValidator = v.object({
  productId: v.id("products"),
  variantId: v.id("productVariants"),
  quantity: v.number(),
});

export const variantInputValidator = v.object({
  _id: v.optional(v.id("productVariants")),
  size: v.string(),
  colour: v.string(),
  sku: v.string(),
  price: v.optional(v.number()),
  stock: v.number(),
  lowStockThreshold: v.optional(v.number()),
  active: v.boolean(),
});

export const homepageContentShape = {
  key: v.string(),
  announcement: v.object({
    text: v.string(),
    active: v.boolean(),
    linkLabel: v.optional(v.string()),
    linkHref: v.optional(v.string()),
  }),
  hero: v.object({
    eyebrow: v.string(),
    heading: v.string(),
    highlight: v.string(),
    description: v.string(),
    image: v.optional(imageValidator),
    secondaryImage: v.optional(imageValidator),
    primaryCta: ctaValidator,
    secondaryCta: ctaValidator,
    active: v.boolean(),
  }),
  featuredCategoryIds: v.array(v.id("categories")),
  featuredProductIds: v.array(v.id("products")),
  about: v.object({
    title: v.string(),
    description: v.string(),
    image: v.optional(imageValidator),
    points: v.array(v.object({ title: v.string(), description: v.string() })),
  }),
  whyChoose: v.object({
    title: v.string(),
    description: v.string(),
    items: v.array(v.object({ title: v.string(), description: v.string() })),
  }),
  testimonials: v.object({
    title: v.string(),
    description: v.string(),
    items: v.array(
      v.object({
        name: v.string(),
        location: v.string(),
        text: v.string(),
        rating: v.number(),
      }),
    ),
  }),
  social: v.object({
    title: v.string(),
    handle: v.string(),
    instagramUrl: v.string(),
    images: v.array(imageValidator),
  }),
  newsletter: v.object({
    title: v.string(),
    description: v.string(),
  }),
  footer: v.object({
    description: v.string(),
    copyright: v.string(),
  }),
  sections: v.object({
    announcement: v.boolean(),
    categories: v.boolean(),
    newArrivals: v.boolean(),
    bestSellers: v.boolean(),
    promo: v.boolean(),
    featuredCollections: v.boolean(),
    whyChoose: v.boolean(),
    about: v.boolean(),
    reviews: v.boolean(),
    social: v.boolean(),
    newsletter: v.boolean(),
  }),
  updatedAt: v.number(),
  updatedBy: v.optional(v.id("adminUsers")),
};

export const customisationValidator = v.object({
  headingFont: v.union(v.literal("bricolage"), v.literal("inter")),
  bodyFont: v.union(v.literal("inter"), v.literal("bricolage")),
  defaultTheme: v.union(v.literal("light"), v.literal("dark"), v.literal("system")),
  allowThemeToggle: v.boolean(),
  heroLayout: v.union(v.literal("editorial"), v.literal("centered"), v.literal("split")),
  radius: v.union(v.literal("soft"), v.literal("pill"), v.literal("sharp")),
  announcementTicker: v.boolean(),
  announcementTickerSpeed: v.optional(v.union(v.literal("normal"), v.literal("slow"))),
  announcementTickerDirection: v.optional(v.union(v.literal("left"), v.literal("right"))),
  colors: v.object({
    cream: v.string(),
    espresso: v.string(),
    plum: v.string(),
    sunshine: v.string(),
    crimson: v.string(),
  }),
});
