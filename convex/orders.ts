import { internalQuery, mutation, query } from "./_generated/server";
import { v } from "convex/values";
import {
  addressValidator,
  cartItemInputValidator,
  paymentMethodValidator,
} from "./lib/validators";
import {
  calculateShipping,
  evaluateCoupon,
  getSiteSettings,
} from "./lib/pricing";
import { hydrateOrder, priceCartLines } from "./lib/orders";
import { digitsOnly, isEmail, isPhone, normalizeEmail } from "./lib/auth";
import type { Doc } from "./_generated/dataModel";

function randomHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function randomDigits(count: number): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(arr[0] % 10 ** count).padStart(count, "0");
}

function publicOrder(order: Doc<"orders">) {
  const { accessToken: _accessToken, idempotencyKey: _idempotencyKey, ...safe } = order;
  return safe;
}

export const quote = query({
  args: {
    items: v.array(cartItemInputValidator),
    couponCode: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { lines, unavailable } = await priceCartLines(ctx, args.items);
    const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
    const settings = await getSiteSettings(ctx);
    const shippingCharge = calculateShipping(
      subtotal,
      0,
      settings?.shippingCharge ?? 0,
      settings?.freeShippingThreshold ?? 0,
    );
    const coupon = await evaluateCoupon(ctx, args.couponCode, subtotal, Date.now());
    const discount = coupon.applied ? coupon.discount : 0;
    const finalShipping = calculateShipping(
      subtotal,
      discount,
      settings?.shippingCharge ?? 0,
      settings?.freeShippingThreshold ?? 0,
    );
    return {
      lines,
      unavailable,
      subtotal,
      discount,
      shippingCharge: finalShipping,
      shippingBeforeDiscount: shippingCharge,
      total: Math.max(0, subtotal - discount) + finalShipping,
      couponCode: coupon.applied ? coupon.code : undefined,
      couponError: !coupon.applied ? coupon.error : undefined,
      couponMessage: coupon.applied ? coupon.message : undefined,
      freeShippingThreshold: settings?.freeShippingThreshold ?? 0,
      allInStock:
        unavailable.length === 0 && lines.every((line) => line.inStock) && lines.length > 0,
    };
  },
});

export const createOrder = mutation({
  args: {
    customerName: v.string(),
    customerEmail: v.string(),
    customerPhone: v.string(),
    shippingAddress: addressValidator,
    items: v.array(cartItemInputValidator),
    couponCode: v.optional(v.string()),
    paymentMethod: paymentMethodValidator,
    idempotencyKey: v.string(),
    customerNote: v.optional(v.string()),
    upiReference: v.optional(v.string()),
    paymentProofStorageId: v.optional(v.id("_storage")),
  },
  handler: async (ctx, args) => {
    const idempotencyKey = args.idempotencyKey.trim();
    if (idempotencyKey.length < 8 || idempotencyKey.length > 120) {
      throw new Error("Invalid checkout attempt. Please reload and try again.");
    }
    const existing = await ctx.db
      .query("orders")
      .withIndex("by_idempotency", (q) => q.eq("idempotencyKey", idempotencyKey))
      .unique();
    if (existing) {
      return {
        orderId: existing._id,
        orderNumber: existing.orderNumber,
        accessToken: existing.accessToken,
        total: existing.total,
        subtotal: existing.subtotal,
        discount: existing.discount,
        shippingCharge: existing.shippingCharge,
        paymentMethod: existing.paymentMethod,
        paymentStatus: existing.paymentStatus,
        duplicate: true,
      };
    }

    const customerName = args.customerName.trim();
    if (customerName.length < 2 || customerName.length > 80) {
      throw new Error("Please enter your full name (2–80 characters).");
    }
    const customerEmail = normalizeEmail(args.customerEmail);
    if (!isEmail(customerEmail)) throw new Error("Please enter a valid email address.");
    const phoneDigits = digitsOnly(args.customerPhone).slice(-10);
    if (!isPhone(phoneDigits)) {
      throw new Error("Please enter a valid 10-digit Indian mobile number.");
    }
    const address = {
      line1: args.shippingAddress.line1.trim(),
      line2: args.shippingAddress.line2?.trim() || undefined,
      landmark: args.shippingAddress.landmark?.trim() || undefined,
      city: args.shippingAddress.city.trim(),
      state: args.shippingAddress.state.trim(),
      pincode: digitsOnly(args.shippingAddress.pincode),
    };
    if (address.line1.length < 5) throw new Error("Please enter a complete delivery address.");
    if (address.city.length < 2) throw new Error("Please enter your city.");
    if (address.state.length < 2) throw new Error("Please enter your state.");
    if (!/^\d{6}$/.test(address.pincode)) throw new Error("Please enter a valid 6-digit PIN code.");
    const customerNote = args.customerNote?.trim().slice(0, 500) || undefined;

    const { lines, unavailable } = await priceCartLines(ctx, args.items);
    if (unavailable.length > 0) throw new Error(unavailable[0].reason);
    if (lines.length === 0) throw new Error("Your cart is empty.");
    const outOfStock = lines.find((line) => !line.inStock);
    if (outOfStock) {
      throw new Error(
        `Only ${outOfStock.available} left in stock for ${outOfStock.name} (${outOfStock.size}). Please update your cart.`,
      );
    }

    const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
    const now = Date.now();
    const coupon = await evaluateCoupon(ctx, args.couponCode, subtotal, now);
    if (args.couponCode && args.couponCode.trim() && !coupon.applied) {
      throw new Error(coupon.error || "That coupon code could not be applied.");
    }
    const discount = coupon.applied ? coupon.discount : 0;

    const settings = await getSiteSettings(ctx);
    if (!settings) throw new Error("Store settings are not configured yet.");
    const shippingCharge = calculateShipping(
      subtotal,
      discount,
      settings.shippingCharge,
      settings.freeShippingThreshold,
    );
    const total = Math.max(0, subtotal - discount) + shippingCharge;

    const method = args.paymentMethod;
    const paymentSettings = await ctx.db
      .query("paymentSettings")
      .withIndex("by_key", (q) => q.eq("key", "main"))
      .unique();

    let upiReference: string | undefined;
    let duplicateUpiNote: string | undefined;
    if (method === "cod") {
      if (!paymentSettings?.codEnabled) throw new Error("Cash on Delivery is currently unavailable.");
      if (paymentSettings.codMaxAmount != null && total > paymentSettings.codMaxAmount) {
        throw new Error(
          `Cash on Delivery is only available for orders up to ₹${paymentSettings.codMaxAmount.toLocaleString("en-IN")}.`,
        );
      }
    } else if (method === "upi") {
      if (!paymentSettings?.upiEnabled || !paymentSettings.upiId) {
        throw new Error("UPI payment is currently unavailable.");
      }
      upiReference = args.upiReference?.trim().toUpperCase();
      if (!upiReference || !/^[A-Za-z0-9]{6,30}$/.test(upiReference)) {
        throw new Error("Enter the UPI transaction / UTR reference number (6–30 letters or digits).");
      }
      const referenceTransactions = await ctx.db
        .query("paymentTransactions")
        .withIndex("by_upi_reference", (q) => q.eq("upiReference", upiReference))
        .collect();
      for (const tx of referenceTransactions) {
        if (tx.status === "failed" || tx.status === "refunded") continue;
        const txOrder = await ctx.db.get("orders", tx.orderId);
        if (txOrder && txOrder.orderStatus === "cancelled") continue;
        duplicateUpiNote = `Duplicate UPI reference — previously used for order ${tx.orderNumber}. Review before verifying.`;
        break;
      }
      if (!args.paymentProofStorageId) {
        throw new Error("Please upload a screenshot of your UPI payment.");
      }
      const meta = await ctx.db.system.get("_storage", args.paymentProofStorageId);
      if (!meta) throw new Error("Payment proof upload was not found. Please upload it again.");
      if (meta.size > 5 * 1024 * 1024) throw new Error("Payment proof must be under 5 MB.");
      const okType =
        (meta.contentType?.startsWith("image/") ?? false) ||
        meta.contentType === "application/pdf";
      if (!okType) throw new Error("Payment proof must be an image or PDF.");
    } else {
      const secretConfigured = Boolean(process.env.RAZORPAY_KEY_SECRET);
      const keyIdConfigured = Boolean(paymentSettings?.razorpayKeyId || process.env.RAZORPAY_KEY_ID);
      if (!paymentSettings?.razorpayEnabled || !keyIdConfigured || !secretConfigured) {
        throw new Error("Razorpay is not configured. Please choose another payment method.");
      }
    }

    // Generate a unique order number
    let orderNumber = "";
    const datePart = new Date(now).toISOString().slice(2, 10).replace(/-/g, "");
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const candidate = `FCOM-${datePart}-${randomDigits(4)}`;
      const clash = await ctx.db
        .query("orders")
        .withIndex("by_orderNumber", (q) => q.eq("orderNumber", candidate))
        .unique();
      if (!clash) {
        orderNumber = candidate;
        break;
      }
    }
    if (!orderNumber) throw new Error("Could not allocate an order number. Please try again.");

    const accessToken = randomHex(24);
    const paymentStatus =
      method === "cod" ? "cod_pending" : method === "upi" ? "awaiting_verification" : "pending";

    // Customer profile upsert
    let customer = await ctx.db
      .query("customers")
      .withIndex("by_email", (q) => q.eq("email", customerEmail))
      .unique();
    if (customer) {
      await ctx.db.patch("customers", customer._id, {
        name: customerName,
        phone: phoneDigits,
        address,
        totalOrders: customer.totalOrders + 1,
        totalSpent: customer.totalSpent + total,
        lastOrderAt: now,
        updatedAt: now,
      });
    } else {
      const customerId = await ctx.db.insert("customers", {
        name: customerName,
        email: customerEmail,
        phone: phoneDigits,
        address,
        totalOrders: 1,
        totalSpent: total,
        lastOrderAt: now,
        createdAt: now,
        updatedAt: now,
      });
      customer = await ctx.db.get("customers", customerId);
    }
    // Customer account record (guest-friendly)
    const existingUser = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", customerEmail))
      .unique();
    if (existingUser) {
      await ctx.db.patch("users", existingUser._id, {
        name: customerName,
        phone: phoneDigits,
        updatedAt: now,
      });
    } else {
      await ctx.db.insert("users", {
        name: customerName,
        email: customerEmail,
        phone: phoneDigits,
        createdAt: now,
        updatedAt: now,
      });
    }

    const orderId = await ctx.db.insert("orders", {
      orderNumber,
      idempotencyKey,
      accessToken,
      customerId: customer?._id,
      customerName,
      customerEmail,
      customerPhone: phoneDigits,
      shippingAddress: address,
      subtotal,
      shippingCharge,
      discount,
      total,
      couponCode: coupon.applied ? coupon.code : undefined,
      paymentMethod: method,
      paymentStatus,
      orderStatus: "pending",
      stockReserved: true,
      stockRestored: false,
      customerNote,
      createdAt: now,
      updatedAt: now,
    });

    // Reserve stock + snapshot order items
    for (const line of lines) {
      await ctx.db.insert("orderItems", {
        orderId,
        productId: line.productId,
        variantId: line.variantId,
        name: line.name,
        sku: line.sku,
        size: line.size,
        colour: line.colour,
        image: line.image,
        unitPrice: line.unitPrice,
        mrp: line.mrp,
        quantity: line.quantity,
        lineTotal: line.lineTotal,
      });
      const stock = await ctx.db
        .query("inventory")
        .withIndex("by_variant", (q) => q.eq("variantId", line.variantId))
        .unique();
      if (!stock || stock.available < line.quantity) {
        throw new Error(
          `Stock changed while placing your order for ${line.name} (${line.size}). Please try again.`,
        );
      }
      const previousAvailable = stock.available;
      const newAvailable = stock.available - line.quantity;
      await ctx.db.patch("inventory", stock._id, {
        available: newAvailable,
        reserved: stock.reserved + line.quantity,
        updatedAt: now,
      });
      await ctx.db.insert("stockAdjustments", {
        productId: line.productId,
        variantId: line.variantId,
        sku: line.sku,
        delta: -line.quantity,
        previousAvailable,
        newAvailable,
        reason: "order_reserved",
        note: orderNumber,
        orderId,
        createdAt: now,
      });
      const product = await ctx.db.get("products", line.productId);
      if (product) {
        await ctx.db.patch("products", product._id, {
          soldCount: product.soldCount + line.quantity,
          updatedAt: now,
        });
      }
    }

    if (coupon.applied) {
      const couponDoc = await ctx.db
        .query("coupons")
        .withIndex("by_code", (q) => q.eq("code", coupon.code))
        .unique();
      if (couponDoc) {
        await ctx.db.patch("coupons", couponDoc._id, {
          usageCount: couponDoc.usageCount + 1,
          updatedAt: now,
        });
      }
    }

    const txId = await ctx.db.insert("paymentTransactions", {
      orderId,
      orderNumber,
      amount: total,
      method,
      status: method === "upi" ? "awaiting_verification" : "pending",
      provider: method === "razorpay" ? "razorpay" : method === "upi" ? "upi_manual" : "cod",
      upiReference: method === "upi" ? upiReference : undefined,
      proofStorageId: method === "upi" ? args.paymentProofStorageId : undefined,
      customerNote,
      adminNote: method === "upi" ? duplicateUpiNote : undefined,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("paymentVerifications", {
      transactionId: txId,
      orderId,
      orderNumber,
      amount: total,
      method,
      action: "created",
      reference: method === "upi" ? upiReference : undefined,
      note:
        method === "cod"
          ? "Cash on Delivery order placed"
          : method === "upi"
            ? duplicateUpiNote
              ? duplicateUpiNote
              : "UPI payment reference submitted — awaiting admin verification"
            : "Razorpay order initiated",
      createdAt: now,
    });

    return {
      orderId,
      orderNumber,
      accessToken,
      total,
      subtotal,
      discount,
      shippingCharge,
      paymentMethod: method,
      paymentStatus,
      duplicate: false,
    };
  },
});

export const getForCustomer = query({
  args: {
    orderNumber: v.string(),
    accessToken: v.optional(v.string()),
    phone: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const order = await ctx.db
      .query("orders")
      .withIndex("by_orderNumber", (q) => q.eq("orderNumber", args.orderNumber.trim().toUpperCase()))
      .unique();
    if (!order) return null;
    const tokenOk = Boolean(args.accessToken && args.accessToken === order.accessToken);
    const phoneOk = Boolean(
      args.phone &&
        digitsOnly(args.phone).slice(-10) === digitsOnly(order.customerPhone).slice(-10),
    );
    if (!tokenOk && !phoneOk) return null;
    const hydrated = await hydrateOrder(ctx, order);
    return { ...hydrated, order: publicOrder(order) };
  },
});

export const trackOrder = query({
  args: { orderNumber: v.string(), phone: v.string() },
  handler: async (ctx, args) => {
    const order = await ctx.db
      .query("orders")
      .withIndex("by_orderNumber", (q) => q.eq("orderNumber", args.orderNumber.trim().toUpperCase()))
      .unique();
    if (!order) throw new Error("No order found with that order number.");
    const phone = digitsOnly(args.phone).slice(-10);
    if (phone.length !== 10 || phone !== digitsOnly(order.customerPhone).slice(-10)) {
      throw new Error("The phone number does not match this order.");
    }
    const items = await ctx.db
      .query("orderItems")
      .withIndex("by_order", (q) => q.eq("orderId", order._id))
      .take(100);
    return {
      orderNumber: order.orderNumber,
      orderStatus: order.orderStatus,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      customerName: order.customerName,
      shippingAddress: order.shippingAddress,
      subtotal: order.subtotal,
      shippingCharge: order.shippingCharge,
      discount: order.discount,
      total: order.total,
      couponCode: order.couponCode,
      trackingNumber: order.trackingNumber,
      trackingCourier: order.trackingCourier,
      cancelReason: order.cancelReason,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      confirmedAt: order.confirmedAt,
      packedAt: order.packedAt,
      shippedAt: order.shippedAt,
      deliveredAt: order.deliveredAt,
      cancelledAt: order.cancelledAt,
      items: items.map((i) => ({
        name: i.name,
        size: i.size,
        colour: i.colour,
        image: i.image,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        lineTotal: i.lineTotal,
      })),
    };
  },
});

export const customerOrders = query({
  args: { email: v.string(), phone: v.string() },
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.email);
    const phone = digitsOnly(args.phone).slice(-10);
    if (!isEmail(email) || phone.length !== 10) {
      throw new Error("Enter the email address and 10-digit phone number used when ordering.");
    }
    const customer = await ctx.db
      .query("customers")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();
    if (!customer || digitsOnly(customer.phone).slice(-10) !== phone) {
      throw new Error("No customer found with those details. Check your email and phone number.");
    }
    const orders = await ctx.db
      .query("orders")
      .withIndex("by_email", (q) => q.eq("customerEmail", email))
      .order("desc")
      .take(50);
    const result = [];
    for (const order of orders) {
      const hydrated = await hydrateOrder(ctx, order);
      result.push({
        order: publicOrder(order),
        items: hydrated.items,
        transactions: hydrated.paymentTransactions.map((tx) => ({
          method: tx.method,
          status: tx.status,
          amount: tx.amount,
          upiReference: tx.upiReference,
          providerPaymentId: tx.providerPaymentId,
          createdAt: tx.createdAt,
        })),
      });
    }
    return { customer: { name: customer.name, email: customer.email, phone: customer.phone, totalOrders: customer.totalOrders, totalSpent: customer.totalSpent }, orders: result };
  },
});

export const getSuccess = query({
  args: { orderId: v.id("orders"), accessToken: v.string() },
  handler: async (ctx, args) => {
    const order = await ctx.db.get("orders", args.orderId);
    if (!order || !args.accessToken || order.accessToken !== args.accessToken) return null;
    const items = await ctx.db
      .query("orderItems")
      .withIndex("by_order", (q) => q.eq("orderId", order._id))
      .take(100);
    return {
      _id: order._id,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      total: order.total,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      orderStatus: order.orderStatus,
      createdAt: order.createdAt,
      itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    };
  },
});

export const getForPaymentInternal = internalQuery({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const order = await ctx.db.get("orders", args.orderId);
    if (!order) return null;
    return {
      _id: order._id,
      orderNumber: order.orderNumber,
      total: order.total,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      orderStatus: order.orderStatus,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      customerPhone: order.customerPhone,
      createdAt: order.createdAt,
    };
  },
});
