import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireAdmin, writeAudit } from "./lib/auth";
import { customisationValidator, imageValidator } from "./lib/validators";
import { resolveImage } from "./lib/catalog";

const siteSettingsInputValidator = v.object({
  storeName: v.string(),
  tagline: v.string(),
  logoText: v.string(),
  logoImage: v.optional(imageValidator),
  faviconUrl: v.optional(v.string()),
  address: v.string(),
  contactNumber: v.string(),
  whatsappNumber: v.string(),
  email: v.string(),
  social: v.object({
    instagram: v.optional(v.string()),
    facebook: v.optional(v.string()),
    youtube: v.optional(v.string()),
  }),
  shippingCharge: v.number(),
  freeShippingThreshold: v.number(),
  policies: v.object({
    shipping: v.string(),
    returns: v.string(),
    privacy: v.string(),
    terms: v.string(),
  }),
});

const paymentSettingsInputValidator = v.object({
  codEnabled: v.boolean(),
  codMaxAmount: v.optional(v.number()),
  codInstructions: v.string(),
  upiEnabled: v.boolean(),
  upiId: v.string(),
  upiPayeeName: v.string(),
  upiInstructions: v.string(),
  upiQrImage: v.union(imageValidator, v.null()),
  razorpayEnabled: v.boolean(),
  razorpayKeyId: v.string(),
  razorpayInstructions: v.string(),
});

function optionalHttpUrl(value: string | undefined, field: string) {
  if (!value || !value.trim()) return undefined;
  const trimmed = value.trim();
  if (trimmed.length > 300) throw new Error(`${field} is too long.`);
  if (!trimmed.startsWith("https://") && !trimmed.startsWith("http://")) {
    throw new Error(`${field} must start with https://`);
  }
  return trimmed;
}

export const me = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    return {
      _id: admin._id,
      name: admin.name,
      email: admin.email,
      role: admin.role,
      createdAt: admin.createdAt,
    };
  },
});

export const getSiteSettings = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const settings = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "main"))
      .unique();
    if (!settings) return null;
    const logoImageUrl =
      settings.logoImage?.url ??
      (settings.logoImage?.storageId
        ? ((await ctx.storage.getUrl(settings.logoImage.storageId)) ?? undefined)
        : undefined);
    return { ...settings, logoImageUrl };
  },
});

export const updateSiteSettings = mutation({
  args: { token: v.string(), input: siteSettingsInputValidator },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const input = args.input;
    const storeName = input.storeName.trim();
    if (storeName.length < 2 || storeName.length > 80) throw new Error("Store name must be 2–80 characters.");
    const tagline = input.tagline.trim();
    if (tagline.length > 140) throw new Error("Tagline is too long.");
    const logoText = input.logoText.trim();
    if (logoText.length < 1 || logoText.length > 40) throw new Error("Logo text is required (max 40 characters).");
    const address = input.address.trim();
    if (address.length < 5 || address.length > 300) throw new Error("Enter the store address.");
    const contactNumber = input.contactNumber.trim();
    if (contactNumber.replace(/\D/g, "").length < 10) throw new Error("Enter a valid contact number.");
    const whatsappNumber = input.whatsappNumber.trim();
    if (whatsappNumber.replace(/\D/g, "").length < 10) throw new Error("Enter a valid WhatsApp number.");
    const email = input.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Error("Enter a valid store email address.");
    const shippingCharge = Math.round(input.shippingCharge);
    if (!Number.isFinite(shippingCharge) || shippingCharge < 0 || shippingCharge > 100000) {
      throw new Error("Shipping charge must be between 0 and 100000.");
    }
    const freeShippingThreshold = Math.round(input.freeShippingThreshold);
    if (!Number.isFinite(freeShippingThreshold) || freeShippingThreshold < 0) {
      throw new Error("Free shipping threshold must be zero or more.");
    }
    const policies = {
      shipping: input.policies.shipping.trim().slice(0, 8000),
      returns: input.policies.returns.trim().slice(0, 8000),
      privacy: input.policies.privacy.trim().slice(0, 8000),
      terms: input.policies.terms.trim().slice(0, 8000),
    };
    if (!policies.shipping || !policies.returns || !policies.privacy || !policies.terms) {
      throw new Error("All four store policies (shipping, returns, privacy, terms) need content.");
    }
    if (input.logoImage?.storageId) {
      const meta = await ctx.db.system.get("_storage", input.logoImage.storageId);
      if (!meta) throw new Error("Logo upload was not found. Upload it again.");
    }
    const faviconUrl = input.faviconUrl?.trim() || undefined;
    if (faviconUrl && !faviconUrl.startsWith("/") && !faviconUrl.startsWith("https://")) {
      throw new Error("Favicon URL must start with / or https://");
    }
    const now = Date.now();
    const data = {
      storeName,
      tagline,
      logoText,
      logoImage: input.logoImage,
      faviconUrl,
      address,
      contactNumber,
      whatsappNumber,
      email,
      social: {
        instagram: optionalHttpUrl(input.social.instagram, "Instagram URL"),
        facebook: optionalHttpUrl(input.social.facebook, "Facebook URL"),
        youtube: optionalHttpUrl(input.social.youtube, "YouTube URL"),
      },
      shippingCharge,
      freeShippingThreshold,
      policies,
      updatedAt: now,
    };
    const existing = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "main"))
      .unique();
    if (existing) {
      await ctx.db.patch("siteSettings", existing._id, data);
    } else {
      await ctx.db.insert("siteSettings", {
        key: "main",
        ...data,
        customisation: {
          headingFont: "bricolage",
          bodyFont: "inter",
          defaultTheme: "system",
          allowThemeToggle: true,
          heroLayout: "editorial",
          radius: "soft",
          announcementTicker: true,
          announcementTickerSpeed: "slow",
          announcementTickerDirection: "left",
          colors: {
            cream: "#F7EEDD",
            espresso: "#291D1D",
            plum: "#8E2676",
            sunshine: "#F3B01C",
            crimson: "#EE342F",
          },
        },
      });
    }
    await writeAudit(ctx, admin, "settings.site_update", "siteSettings", "main", {
      storeName,
      shippingCharge,
      freeShippingThreshold,
    });
    return { ok: true };
  },
});

const defaultCustomisation = {
  headingFont: "bricolage" as const,
  bodyFont: "inter" as const,
  defaultTheme: "system" as const,
  allowThemeToggle: true,
  heroLayout: "editorial" as const,
  radius: "soft" as const,
  announcementTicker: true,
  announcementTickerSpeed: "slow" as const,
  announcementTickerDirection: "left" as const,
  colors: {
    cream: "#F7EEDD",
    espresso: "#291D1D",
    plum: "#8E2676",
    sunshine: "#F3B01C",
    crimson: "#EE342F",
  },
};

export const getCustomisation = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const settings = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "main"))
      .unique();
    return settings?.customisation ?? defaultCustomisation;
  },
});

export const updateCustomisation = mutation({
  args: { token: v.string(), input: customisationValidator },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const input = args.input;
    for (const [key, value] of Object.entries(input.colors)) {
      if (!/^#[0-9a-fA-F]{6}$/.test(value)) {
        throw new Error(`Colour "${key}" must be a valid hex colour like #291D1D.`);
      }
    }
    const existing = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "main"))
      .unique();
    if (!existing) throw new Error("Save store settings before customising the brand.");
    await ctx.db.patch("siteSettings", existing._id, {
      customisation: input,
      updatedAt: Date.now(),
    });
    await writeAudit(ctx, admin, "settings.customisation_update", "siteSettings", "main", {
      heroLayout: input.heroLayout,
      defaultTheme: input.defaultTheme,
      colors: input.colors,
    });
    return { ok: true };
  },
});

export const getPaymentSettings = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const settings = await ctx.db
      .query("paymentSettings")
      .withIndex("by_key", (q) => q.eq("key", "main"))
      .unique();
    const qrImage =
      settings?.upiQrImage === null
        ? null
        : settings?.upiQrImage ?? { url: "/upi-payment-qr.jpeg", alt: "FCOM Kids UPI payment QR" };
    return {
      settings: settings
        ? {
            ...settings,
            upiQrImage: qrImage ? { ...qrImage, resolvedUrl: await resolveImage(ctx, qrImage) } : null,
          }
        : null,
      flags: {
        razorpaySecretConfigured: Boolean(process.env.RAZORPAY_KEY_SECRET),
        razorpayEnvKeyIdConfigured: Boolean(process.env.RAZORPAY_KEY_ID),
        razorpayWebhookConfigured: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET),
      },
    };
  },
});

export const updatePaymentSettings = mutation({
  args: { token: v.string(), input: paymentSettingsInputValidator },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const input = args.input;
    const upiId = input.upiId.trim();
    if (input.upiEnabled && !/^[A-Za-z0-9._-]{2,}@[A-Za-z0-9.-]{2,}$/.test(upiId)) {
      throw new Error("Enter a valid UPI ID (for example fcomkids@upi) before enabling UPI.");
    }
    if (upiId && !/^[A-Za-z0-9._-]{2,}@[A-Za-z0-9.-]{2,}$/.test(upiId)) {
      throw new Error("UPI ID looks invalid (expected something like name@bank).");
    }
    const razorpayKeyId = input.razorpayKeyId.trim();
    if (razorpayKeyId && !/^[A-Za-z0-9_]{6,64}$/.test(razorpayKeyId)) {
      throw new Error("Razorpay Key ID looks invalid.");
    }
    if (
      input.razorpayEnabled &&
      !razorpayKeyId &&
      !process.env.RAZORPAY_KEY_ID
    ) {
      throw new Error("Add a Razorpay Key ID (or RAZORPAY_KEY_ID env var) before enabling Razorpay.");
    }
    if (input.upiQrImage && "storageId" in input.upiQrImage && input.upiQrImage.storageId) {
      const meta = await ctx.db.system.get("_storage", input.upiQrImage.storageId);
      if (!meta) throw new Error("UPI QR upload was not found. Upload it again.");
    }
    let codMaxAmount: number | undefined;
    if (input.codMaxAmount != null) {
      codMaxAmount = Math.round(input.codMaxAmount);
      if (!Number.isFinite(codMaxAmount) || codMaxAmount <= 0) {
        throw new Error("COD maximum amount must be positive (or leave blank for no limit).");
      }
    }
    const now = Date.now();
    const data = {
      codEnabled: input.codEnabled,
      codMaxAmount,
      codInstructions: input.codInstructions.trim().slice(0, 1000),
      upiEnabled: input.upiEnabled,
      upiId,
      upiPayeeName: input.upiPayeeName.trim().slice(0, 120),
      upiInstructions: input.upiInstructions.trim().slice(0, 1000),
      upiQrImage: input.upiQrImage,
      razorpayEnabled: input.razorpayEnabled,
      razorpayKeyId,
      razorpayInstructions: input.razorpayInstructions.trim().slice(0, 1000),
      updatedAt: now,
    };
    const existing = await ctx.db
      .query("paymentSettings")
      .withIndex("by_key", (q) => q.eq("key", "main"))
      .unique();
    if (existing) {
      await ctx.db.patch("paymentSettings", existing._id, data);
    } else {
      await ctx.db.insert("paymentSettings", { key: "main", ...data });
    }
    await writeAudit(ctx, admin, "settings.payment_update", "paymentSettings", "main", {
      codEnabled: input.codEnabled,
      upiEnabled: input.upiEnabled,
      razorpayEnabled: input.razorpayEnabled,
    });
    return { ok: true };
  },
});
