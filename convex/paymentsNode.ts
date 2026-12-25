"use node";

import { action } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Id } from "./_generated/dataModel";

const RAZORPAY_API = "https://api.razorpay.com/v1";

type RazorpayContext = {
  order: {
    _id: Id<"orders">;
    orderNumber: string;
    total: number;
    paymentMethod: string;
    paymentStatus: string;
    orderStatus: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
  };
  transaction: {
    _id: string;
    status: string;
    providerOrderId?: string;
    providerPaymentId?: string;
    amount: number;
  } | null;
  settings: { razorpayEnabled: boolean; razorpayKeyId: string } | null;
} | null;

type RazorpayOrderPayload = {
  razorpayOrderId: string;
  keyId: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  orderNumber: string;
  prefill: { name: string; email: string; contact: string };
};

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function basicAuth(keyId: string, keySecret: string): string {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;
}

function resolveCredentials(settingsKeyId?: string) {
  const keyId = (process.env.RAZORPAY_KEY_ID || settingsKeyId || "").trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
  if (!keyId || !keySecret) {
    throw new Error(
      "Razorpay is not configured on the server. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to the Convex environment.",
    );
  }
  return { keyId, keySecret };
}

export const createRazorpayOrder = action({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args): Promise<RazorpayOrderPayload> => {
    const context: RazorpayContext = await ctx.runQuery(
      internal.payments.getRazorpayContextInternal,
      {
        orderId: args.orderId,
      },
    );
    if (!context) throw new Error("Order not found.");
    const { order, transaction, settings } = context;
    if (order.paymentMethod !== "razorpay") {
      throw new Error("This order is not set up for Razorpay payment.");
    }
    if (order.orderStatus === "cancelled") throw new Error("This order has been cancelled.");
    if (order.paymentStatus === "paid") throw new Error("This order is already paid.");
    if (!settings?.razorpayEnabled) throw new Error("Razorpay payments are currently disabled.");
    const { keyId, keySecret } = resolveCredentials(settings.razorpayKeyId);
    const amountInPaise = order.total * 100;

    if (transaction?.providerOrderId) {
      return {
        razorpayOrderId: transaction.providerOrderId,
        keyId,
        amount: amountInPaise,
        currency: "INR",
        name: "FCOM Kids",
        description: `Order ${order.orderNumber}`,
        orderNumber: order.orderNumber,
        prefill: {
          name: order.customerName,
          email: order.customerEmail,
          contact: order.customerPhone,
        },
      };
    }

    const response = await fetch(`${RAZORPAY_API}/orders`, {
      method: "POST",
      headers: {
        Authorization: basicAuth(keyId, keySecret),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountInPaise,
        currency: "INR",
        receipt: order.orderNumber,
        notes: { orderId: order._id, orderNumber: order.orderNumber },
      }),
    });
    if (!response.ok) {
      console.error("Razorpay order creation failed", response.status, await response.text());
      throw new Error("Unable to start Razorpay payment right now. Please try again.");
    }
    const data = (await response.json()) as { id?: string };
    if (!data.id) throw new Error("Razorpay did not return an order id.");
    await ctx.runMutation(internal.payments.attachRazorpayOrderInternal, {
      orderId: order._id,
      providerOrderId: data.id,
      amount: order.total,
      keyId,
    });
    return {
      razorpayOrderId: data.id,
      keyId,
      amount: amountInPaise,
      currency: "INR",
      name: "FCOM Kids",
      description: `Order ${order.orderNumber}`,
      orderNumber: order.orderNumber,
      prefill: {
        name: order.customerName,
        email: order.customerEmail,
        contact: order.customerPhone,
      },
    };
  },
});

export const verifyRazorpayPayment = action({
  args: {
    orderId: v.id("orders"),
    razorpayOrderId: v.string(),
    razorpayPaymentId: v.string(),
    razorpaySignature: v.string(),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{ ok: boolean; alreadyPaid?: boolean; paymentId?: string }> => {
    const context: RazorpayContext = await ctx.runQuery(
      internal.payments.getRazorpayContextInternal,
      {
        orderId: args.orderId,
      },
    );
    if (!context) throw new Error("Order not found.");
    const { order, transaction, settings } = context;
    if (order.paymentMethod !== "razorpay") {
      throw new Error("This order is not set up for Razorpay payment.");
    }
    if (order.paymentStatus === "paid") return { ok: true, alreadyPaid: true };
    if (transaction?.providerOrderId && transaction.providerOrderId !== args.razorpayOrderId) {
      throw new Error("This payment does not belong to the specified order.");
    }
    const { keyId, keySecret } = resolveCredentials(settings?.razorpayKeyId);
    const expected = createHmac("sha256", keySecret)
      .update(`${args.razorpayOrderId}|${args.razorpayPaymentId}`)
      .digest("hex");
    if (!safeEqual(expected, args.razorpaySignature)) {
      throw new Error(
        "Payment signature verification failed. No payment was recorded. If money was deducted, contact support with your order number.",
      );
    }

    // Independent server-side check of the payment with Razorpay.
    const paymentResponse = await fetch(
      `${RAZORPAY_API}/payments/${encodeURIComponent(args.razorpayPaymentId)}`,
      { headers: { Authorization: basicAuth(keyId, keySecret) } },
    );
    if (!paymentResponse.ok) {
      console.error("Razorpay payment fetch failed", paymentResponse.status);
      throw new Error("Could not confirm the payment with Razorpay. Please contact support.");
    }
    const payment = (await paymentResponse.json()) as {
      id?: string;
      order_id?: string;
      amount?: number;
      status?: string;
    };
    if (payment.order_id !== args.razorpayOrderId) {
      throw new Error("Payment order mismatch. No payment was recorded.");
    }
    if (payment.amount !== order.total * 100) {
      throw new Error("Payment amount does not match the order total. Please contact support.");
    }
    if (payment.status !== "captured" && payment.status !== "authorized") {
      throw new Error(`Payment is not complete yet (gateway status: ${payment.status ?? "unknown"}).`);
    }

    await ctx.runMutation(internal.payments.markRazorpayPaidInternal, {
      orderId: order._id,
      providerOrderId: args.razorpayOrderId,
      providerPaymentId: args.razorpayPaymentId,
      note: "Razorpay payment verified (signature + gateway status + amount)",
      action: "verified",
    });
    return { ok: true, paymentId: args.razorpayPaymentId };
  },
});

export const processWebhook = action({
  args: { rawBody: v.string(), signature: v.string() },
  handler: async (ctx, args): Promise<{ status: number; body: Record<string, unknown> }> => {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) {
      return { status: 500, body: { ok: false, error: "webhook_secret_not_configured" } };
    }
    const expected = createHmac("sha256", secret).update(args.rawBody).digest("hex");
    if (!args.signature || !safeEqual(expected, args.signature)) {
      return { status: 401, body: { ok: false, error: "invalid_signature" } };
    }
    let event: {
      event?: string;
      payload?: { payment?: { entity?: Record<string, unknown> } };
    };
    try {
      event = JSON.parse(args.rawBody);
    } catch {
      return { status: 400, body: { ok: false, error: "invalid_json" } };
    }
    const eventName = String(event.event ?? "");
    if (
      eventName === "payment.captured" ||
      eventName === "payment.authorized" ||
      eventName === "payment.failed"
    ) {
      const payment = event.payload?.payment?.entity ?? {};
      const providerOrderId = payment.order_id ? String(payment.order_id) : "";
      const providerPaymentId = payment.id ? String(payment.id) : "";
      if (!providerOrderId || !providerPaymentId) {
        return { status: 200, body: { ok: true, ignored: "missing_payment_entity" } };
      }
      if (eventName === "payment.failed") {
        const errorObj = payment.error as { description?: string } | undefined;
        await ctx.runMutation(internal.payments.webhookFailInternal, {
          providerOrderId,
          providerPaymentId,
          reason: String(errorObj?.description ?? payment.error_description ?? "Payment failed at gateway"),
        });
        return { status: 200, body: { ok: true, handled: "payment_failed" } };
      }
      const result = (await ctx.runMutation(internal.payments.webhookConfirmInternal, {
        providerOrderId,
        providerPaymentId,
        amountInPaise: Number(payment.amount ?? 0),
        event: eventName,
      })) as Record<string, unknown>;
      return { status: 200, body: { ...result, ok: true } };
    }
    return { status: 200, body: { ok: true, ignored: eventName || "unknown_event" } };
  },
});
