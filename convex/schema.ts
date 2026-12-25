import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  addressValidator,
  couponTypeValidator,
  customisationValidator,
  homepageContentShape,
  imageValidator,
  messageStatusValidator,
  orderStatusValidator,
  paymentMethodValidator,
  paymentStatusValidator,
  productStatusValidator,
  reviewStatusValidator,
} from "./lib/validators";

export default defineSchema({
  // ── Admin & auth ────────────────────────────────────────────────────────
  adminUsers: defineTable({
    name: v.string(),
    email: v.string(),
    passwordHash: v.string(),
    role: v.union(v.literal("owner"), v.literal("admin"), v.literal("staff")),
    active: v.boolean(),
    failedAttempts: v.number(),
    lockedUntil: v.optional(v.number()),
    lastLoginAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_email", ["email"]),

  adminSessions: defineTable({
    adminId: v.id("adminUsers"),
    tokenHash: v.string(),
    createdAt: v.number(),
    expiresAt: v.number(),
    revokedAt: v.optional(v.number()),
    userAgent: v.optional(v.string()),
  })
    .index("by_tokenHash", ["tokenHash"])
    .index("by_admin", ["adminId"]),

  // ── Customers ───────────────────────────────────────────────────────────
  users: defineTable({
    name: v.string(),
    email: v.string(),
    phone: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_email", ["email"]),

  customers: defineTable({
    name: v.string(),
    email: v.string(),
    phone: v.string(),
    address: v.optional(addressValidator),
    totalOrders: v.number(),
    totalSpent: v.number(),
    lastOrderAt: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_email", ["email"])
    .index("by_phone", ["phone"]),

  // ── Catalogue ───────────────────────────────────────────────────────────
  categories: defineTable({
    name: v.string(),
    slug: v.string(),
    description: v.string(),
    image: v.optional(v.string()),
    accent: v.optional(v.string()),
    sortOrder: v.number(),
    active: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_active_sort", ["active", "sortOrder"]),

  collections: defineTable({
    title: v.string(),
    slug: v.string(),
    description: v.string(),
    image: v.optional(v.string()),
    badge: v.optional(v.string()),
    productIds: v.array(v.id("products")),
    active: v.boolean(),
    sortOrder: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_active_sort", ["active", "sortOrder"]),

  products: defineTable({
    name: v.string(),
    slug: v.string(),
    description: v.string(),
    shortDescription: v.optional(v.string()),
    categoryId: v.id("categories"),
    images: v.array(imageValidator),
    basePrice: v.number(),
    discountPrice: v.optional(v.number()),
    sku: v.string(),
    sizes: v.array(v.string()),
    colours: v.array(v.string()),
    status: productStatusValidator,
    isFeatured: v.boolean(),
    isNewArrival: v.boolean(),
    isBestSeller: v.boolean(),
    deliveryInfo: v.optional(v.string()),
    fabricCare: v.optional(v.string()),
    soldCount: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_status", ["status"])
    .index("by_status_created", ["status", "createdAt"])
    .index("by_category", ["categoryId"])
    .index("by_featured", ["isFeatured"])
    .index("by_new", ["isNewArrival"])
    .index("by_best", ["isBestSeller"]),

  productVariants: defineTable({
    productId: v.id("products"),
    sku: v.string(),
    size: v.string(),
    colour: v.string(),
    price: v.optional(v.number()),
    active: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_product", ["productId"])
    .index("by_sku", ["sku"]),

  inventory: defineTable({
    productId: v.id("products"),
    variantId: v.id("productVariants"),
    sku: v.string(),
    size: v.string(),
    colour: v.string(),
    available: v.number(),
    reserved: v.number(),
    lowStockThreshold: v.number(),
    updatedAt: v.number(),
  })
    .index("by_variant", ["variantId"])
    .index("by_product", ["productId"])
    .index("by_sku", ["sku"]),

  stockAdjustments: defineTable({
    productId: v.id("products"),
    variantId: v.id("productVariants"),
    sku: v.string(),
    delta: v.number(),
    previousAvailable: v.number(),
    newAvailable: v.number(),
    reason: v.string(),
    note: v.optional(v.string()),
    adminId: v.optional(v.id("adminUsers")),
    adminName: v.optional(v.string()),
    orderId: v.optional(v.id("orders")),
    createdAt: v.number(),
  })
    .index("by_variant", ["variantId"])
    .index("by_product", ["productId"])
    .index("by_created", ["createdAt"]),

  // ── Orders & payments ──────────────────────────────────────────────────
  orders: defineTable({
    orderNumber: v.string(),
    idempotencyKey: v.optional(v.string()),
    accessToken: v.string(),
    customerId: v.optional(v.id("customers")),
    customerName: v.string(),
    customerEmail: v.string(),
    customerPhone: v.string(),
    shippingAddress: addressValidator,
    subtotal: v.number(),
    shippingCharge: v.number(),
    discount: v.number(),
    total: v.number(),
    couponCode: v.optional(v.string()),
    paymentMethod: paymentMethodValidator,
    paymentStatus: paymentStatusValidator,
    orderStatus: orderStatusValidator,
    stockReserved: v.boolean(),
    stockRestored: v.boolean(),
    trackingNumber: v.optional(v.string()),
    trackingCourier: v.optional(v.string()),
    customerNote: v.optional(v.string()),
    adminNote: v.optional(v.string()),
    cancelReason: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
    confirmedAt: v.optional(v.number()),
    packedAt: v.optional(v.number()),
    shippedAt: v.optional(v.number()),
    deliveredAt: v.optional(v.number()),
    cancelledAt: v.optional(v.number()),
  })
    .index("by_orderNumber", ["orderNumber"])
    .index("by_idempotency", ["idempotencyKey"])
    .index("by_email", ["customerEmail"])
    .index("by_phone", ["customerPhone"])
    .index("by_status", ["orderStatus"])
    .index("by_created", ["createdAt"]),

  orderItems: defineTable({
    orderId: v.id("orders"),
    productId: v.optional(v.id("products")),
    variantId: v.optional(v.id("productVariants")),
    name: v.string(),
    sku: v.string(),
    size: v.string(),
    colour: v.string(),
    image: v.optional(v.string()),
    unitPrice: v.number(),
    mrp: v.number(),
    quantity: v.number(),
    lineTotal: v.number(),
  })
    .index("by_order", ["orderId"])
    .index("by_product", ["productId"]),

  coupons: defineTable({
    code: v.string(),
    title: v.optional(v.string()),
    type: couponTypeValidator,
    value: v.number(),
    minPurchase: v.number(),
    maxDiscount: v.optional(v.number()),
    startsAt: v.optional(v.number()),
    expiresAt: v.optional(v.number()),
    usageLimit: v.optional(v.number()),
    usageCount: v.number(),
    active: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_code", ["code"])
    .index("by_active", ["active"]),

  offers: defineTable({
    title: v.string(),
    subtitle: v.optional(v.string()),
    description: v.optional(v.string()),
    badge: v.optional(v.string()),
    ctaLabel: v.optional(v.string()),
    ctaHref: v.optional(v.string()),
    active: v.boolean(),
    sortOrder: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_active_sort", ["active", "sortOrder"]),

  paymentTransactions: defineTable({
    orderId: v.id("orders"),
    orderNumber: v.string(),
    amount: v.number(),
    method: paymentMethodValidator,
    status: v.union(
      v.literal("pending"),
      v.literal("awaiting_verification"),
      v.literal("verified"),
      v.literal("failed"),
      v.literal("refunded"),
    ),
    provider: v.optional(v.string()),
    providerOrderId: v.optional(v.string()),
    providerPaymentId: v.optional(v.string()),
    upiReference: v.optional(v.string()),
    proofStorageId: v.optional(v.id("_storage")),
    customerNote: v.optional(v.string()),
    adminNote: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
    verifiedAt: v.optional(v.number()),
    verifiedBy: v.optional(v.id("adminUsers")),
  })
    .index("by_order", ["orderId"])
    .index("by_status", ["status"])
    .index("by_provider_order", ["providerOrderId"])
    .index("by_upi_reference", ["upiReference"])
    .index("by_created", ["createdAt"]),

  paymentVerifications: defineTable({
    transactionId: v.id("paymentTransactions"),
    orderId: v.id("orders"),
    orderNumber: v.string(),
    amount: v.number(),
    method: paymentMethodValidator,
    action: v.union(
      v.literal("created"),
      v.literal("verified"),
      v.literal("rejected"),
      v.literal("refunded"),
      v.literal("webhook_confirmed"),
    ),
    reference: v.optional(v.string()),
    note: v.optional(v.string()),
    verifiedBy: v.optional(v.id("adminUsers")),
    verifiedByName: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_transaction", ["transactionId"])
    .index("by_order", ["orderId"])
    .index("by_created", ["createdAt"]),

  // ── Content & settings ─────────────────────────────────────────────────
  reviews: defineTable({
    productId: v.id("products"),
    productName: v.string(),
    customerName: v.string(),
    customerEmail: v.optional(v.string()),
    rating: v.number(),
    title: v.optional(v.string()),
    body: v.string(),
    status: reviewStatusValidator,
    createdAt: v.number(),
    updatedAt: v.number(),
    moderatedAt: v.optional(v.number()),
    moderatedBy: v.optional(v.id("adminUsers")),
  })
    .index("by_product_status", ["productId", "status"])
    .index("by_status_created", ["status", "createdAt"]),

  messages: defineTable({
    name: v.string(),
    email: v.string(),
    phone: v.optional(v.string()),
    subject: v.optional(v.string()),
    message: v.string(),
    status: messageStatusValidator,
    createdAt: v.number(),
    updatedAt: v.number(),
    repliedAt: v.optional(v.number()),
  })
    .index("by_status", ["status"])
    .index("by_created", ["createdAt"]),

  homepageContent: defineTable(homepageContentShape).index("by_key", ["key"]),

  banners: defineTable({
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
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_placement_active", ["placement", "active", "sortOrder"]),

  siteSettings: defineTable({
    key: v.string(),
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
    customisation: customisationValidator,
    updatedAt: v.number(),
  }).index("by_key", ["key"]),

  paymentSettings: defineTable({
    key: v.string(),
    codEnabled: v.boolean(),
    codMaxAmount: v.optional(v.number()),
    codInstructions: v.string(),
    upiEnabled: v.boolean(),
    upiId: v.string(),
    upiPayeeName: v.string(),
    upiInstructions: v.string(),
    upiQrImage: v.optional(v.union(imageValidator, v.null())),
    razorpayEnabled: v.boolean(),
    razorpayKeyId: v.string(),
    razorpayInstructions: v.string(),
    updatedAt: v.number(),
  }).index("by_key", ["key"]),

  // ── Engagement ──────────────────────────────────────────────────────────
  wishlist: defineTable({
    customerKey: v.string(),
    productId: v.id("products"),
    addedAt: v.number(),
  })
    .index("by_customer", ["customerKey"])
    .index("by_customer_product", ["customerKey", "productId"])
    .index("by_product", ["productId"]),

  newsletterSubscribers: defineTable({
    email: v.string(),
    name: v.optional(v.string()),
    status: v.union(v.literal("subscribed"), v.literal("unsubscribed")),
    source: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_email", ["email"]),

  auditLogs: defineTable({
    adminId: v.optional(v.id("adminUsers")),
    adminName: v.optional(v.string()),
    adminEmail: v.optional(v.string()),
    action: v.string(),
    entity: v.string(),
    entityId: v.optional(v.string()),
    details: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_created", ["createdAt"])
    .index("by_entity", ["entity", "entityId"]),
});
