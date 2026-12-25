"use client";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Badge, Button, Input, Skeleton } from "@/components/ui";
import { cn, formatDate, formatINR, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS, statusBadgeClass, titleCase } from "@/lib/utils";
import { useAction, useQuery } from "convex/react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Clock, Copy, CreditCard, Headphones, MapPin, PackageCheck, Phone, ReceiptText, ShieldCheck, ShoppingBag, Smartphone, Truck, XCircle } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

type OrderView = {
  _id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: { line1: string; line2?: string; landmark?: string; city: string; state: string; pincode: string };
  subtotal: number;
  discount: number;
  shippingCharge: number;
  total: number;
  couponCode?: string;
  paymentMethod: "cod" | "upi" | "razorpay";
  paymentStatus: string;
  orderStatus: string;
  customerNote?: string;
  trackingNumber?: string;
  trackingCourier?: string;
  cancelReason?: string;
  createdAt: number;
  updatedAt: number;
  confirmedAt?: number;
  packedAt?: number;
  shippedAt?: number;
  deliveredAt?: number;
  cancelledAt?: number;
};

type OrderItemView = {
  _id: string;
  name: string;
  size: string;
  colour: string;
  image?: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
};

type TransactionView = {
  _id: string;
  method: string;
  status: string;
  amount: number;
  provider: string;
  upiReference?: string;
  providerOrderId?: string;
  providerPaymentId?: string;
  proofUrl: string | null;
  createdAt: number;
};

type DetailResponse = {
  order: OrderView;
  items: OrderItemView[];
  paymentTransactions: TransactionView[];
  verifications: { _id: string; action: string; note?: string; createdAt: number }[];
};

type PaymentConfig = {
  upiEnabled: boolean;
  upiId: string;
  upiPayeeName: string;
  upiInstructions?: string;
  razorpayEnabled: boolean;
  razorpayKeyId: string;
  razorpaySecretConfigured: boolean;
  razorpayInstructions?: string;
};

const TOKEN_STORE = "fcom_order_tokens";

function readToken(orderNumber: string): string | null {
  try {
    const raw = window.localStorage.getItem(TOKEN_STORE);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    return map[orderNumber] ?? null;
  } catch {
    return null;
  }
}

function saveToken(orderNumber: string, token: string) {
  try {
    const raw = window.localStorage.getItem(TOKEN_STORE);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[orderNumber] = token;
    window.localStorage.setItem(TOKEN_STORE, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function loadRazorpay(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const existing = document.querySelector<HTMLScriptElement>('script[data-razorpay="true"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.dataset.razorpay = "true";
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function OrderPage() {
  const params = useParams<{ orderNumber: string }>();
  const reduceMotion = useReducedMotion();
  const orderNumber = (typeof params.orderNumber === "string" ? params.orderNumber : params.orderNumber?.[0] ?? "").toUpperCase();

  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [phoneAttempt, setPhoneAttempt] = useState<string | null>(null);
  const [phoneInput, setPhoneInput] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    if (!orderNumber) return;
    const queryToken = new URLSearchParams(window.location.search).get("token");
    if (queryToken) {
      saveToken(orderNumber, queryToken);
      setToken(queryToken);
      return;
    }
    const queryPhone = new URLSearchParams(window.location.search).get("phone");
    if (queryPhone && /^[6-9]\d{9}$/.test(queryPhone.replace(/\D/g, "").slice(-10))) {
      const digits = queryPhone.replace(/\D/g, "").slice(-10);
      setPhoneInput(digits);
      setPhoneAttempt(digits);
      setToken(null);
      return;
    }
    setToken(readToken(orderNumber));
  }, [orderNumber]);

  const queryArgs = useMemo(() => {
    if (!orderNumber) return "skip" as const;
    if (token) return { orderNumber, accessToken: token };
    if (phoneAttempt) return { orderNumber, phone: phoneAttempt };
    return "skip" as const;
  }, [orderNumber, token, phoneAttempt]);

  const detail = useQuery(api.orders.getForCustomer, queryArgs) as DetailResponse | null | undefined;
  const paymentConfig = useQuery(api.content.getPaymentConfig, {}) as PaymentConfig | undefined;
  const createRazorpayOrder = useAction(api.paymentsNode.createRazorpayOrder);
  const verifyRazorpay = useAction(api.paymentsNode.verifyRazorpayPayment);

  const order = detail?.order;
  const firstName = order?.customerName?.split(/\s+/)[0] ?? "there";

  const steps = useMemo(() => {
    if (!order) return [];
    return [
      { label: "Order placed", note: formatDate(order.createdAt), done: true, at: order.createdAt },
      { label: "Confirmed", note: order.confirmedAt ? formatDate(order.confirmedAt) : "We’re reviewing your order", done: Boolean(order.confirmedAt) || ["confirmed", "processing", "shipped", "delivered"].includes(order.orderStatus), at: order.confirmedAt },
      { label: "Packed", note: order.packedAt ? formatDate(order.packedAt) : "Wrapped with care", done: Boolean(order.packedAt) || ["shipped", "delivered"].includes(order.orderStatus), at: order.packedAt },
      { label: "Shipped", note: order.shippedAt ? formatDate(order.shippedAt) : order.trackingNumber ? `Tracking ${order.trackingNumber}` : "On its way soon", done: Boolean(order.shippedAt) || order.orderStatus === "delivered", at: order.shippedAt },
      { label: "Delivered", note: order.deliveredAt ? formatDate(order.deliveredAt) : "Right to your doorstep", done: order.orderStatus === "delivered" || Boolean(order.deliveredAt), at: order.deliveredAt },
    ];
  }, [order]);

  const currentStepIndex = steps.findIndex((step) => !step.done);

  const submitPhone = () => {
    const digits = phoneInput.replace(/\D/g, "").slice(-10);
    if (!/^[6-9]\d{9}$/.test(digits)) {
      setPhoneError("Enter the 10-digit mobile number used when ordering.");
      return;
    }
    setPhoneError("");
    setPhoneAttempt(digits);
    setToken(null);
  };

  const handlePayNow = async () => {
    if (!order || paying) return;
    setPaying(true);
    try {
      const payload = await createRazorpayOrder({ orderId: order._id as Id<"orders"> });
      const loaded = await loadRazorpay();
      if (!loaded || !window.Razorpay) throw new Error("Could not load Razorpay checkout. Please try again.");
      const RazorpayCtor = window.Razorpay;
      const checkout = new RazorpayCtor({
        key: payload.keyId,
        amount: payload.amount,
        currency: payload.currency,
        name: payload.name,
        description: payload.description,
        order_id: payload.razorpayOrderId,
        prefill: payload.prefill,
        notes: { orderNumber: payload.orderNumber },
        theme: { color: "#8E2676" },
        modal: { ondismiss: () => setPaying(false) },
        handler: async (response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          try {
            await verifyRazorpay({
              orderId: order._id as Id<"orders">,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            toast.success("Payment verified! Thank you.");
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "Payment verification failed. Please contact support.");
          } finally {
            setPaying(false);
          }
        },
      });
      checkout.open();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start payment.");
      setPaying(false);
    }
  };

  if (token === undefined) {
    return (
      <div className="container-page py-12">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mt-6 h-48 w-full rounded-[2rem]" />
        <Skeleton className="mt-6 h-80 w-full rounded-[2rem]" />
      </div>
    );
  }

  // Access gate: no token, invalid token, or awaiting phone verification.
  const needsGate = (!token && !phoneAttempt) || (detail === null && !phoneAttempt);
  if (needsGate) {
    return (
      <div className="container-page flex min-h-[64vh] items-center justify-center py-14">
        <div className="w-full max-w-md rounded-[2rem] border border-border bg-card p-7 text-center shadow-soft">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-plum/12 text-plum">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-display text-3xl font-extrabold text-fg">Find your order</h1>
          <p className="mt-2 text-sm text-muted">
            Order <span className="font-bold text-fg">#{orderNumber}</span> is protected. Enter the mobile number used at checkout to view its details.
          </p>
          <div className="mt-6 text-left">
            <label htmlFor="phone" className="text-xs font-bold uppercase tracking-wider text-muted">Mobile number</label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted">+91</span>
              <Input
                id="phone"
                value={phoneInput}
                onChange={(event) => { setPhoneInput(event.target.value.replace(/\D/g, "").slice(0, 10)); setPhoneError(""); }}
                onKeyDown={(event) => { if (event.key === "Enter") submitPhone(); }}
                className="pl-12"
                placeholder="10-digit mobile number"
                inputMode="numeric"
                maxLength={10}
                autoComplete="tel"
              />
            </div>
            {phoneError ? <p className="mt-1.5 text-xs font-semibold text-crimson">{phoneError}</p> : null}
            <Button variant="plum" className="mt-4 w-full" size="lg" onClick={submitPhone}>
              View order <ArrowRight className="h-4 w-4" />
            </Button>
            <Link href="/track-order" className="mt-3 block text-center text-xs font-semibold text-plum hover:underline">
              Track with order number & phone instead
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (detail === null || detail === undefined) {
    return (
      <div className="container-page py-12">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mt-6 h-48 w-full rounded-[2rem]" />
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_0.6fr]">
          <Skeleton className="h-96 w-full rounded-[2rem]" />
          <Skeleton className="h-80 w-full rounded-[2rem]" />
        </div>
      </div>
    );
  }

  const { order: currentOrder, items, paymentTransactions } = detail;
  const latestTx = paymentTransactions[paymentTransactions.length - 1];
  const isCancelled = currentOrder.orderStatus === "cancelled";
  const isPaid = currentOrder.paymentStatus === "paid";
  const isRazorpayPending =
    currentOrder.paymentMethod === "razorpay" && !isPaid && currentOrder.paymentStatus !== "failed" && !isCancelled;
  const isUpiPending =
    currentOrder.paymentMethod === "upi" && currentOrder.paymentStatus === "awaiting_verification" && !isCancelled;
  const isCod = currentOrder.paymentMethod === "cod";

  return (
    <div className="pb-16">
      {/* Confirmation hero */}
      <section className="relative overflow-hidden border-b border-border bg-card/50">
        <div className={cn("pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full blur-3xl", isCancelled ? "bg-crimson/15" : "bg-emerald-500/15")} />
        <div className="pointer-events-none absolute -left-10 bottom-0 h-64 w-64 rounded-full bg-sunshine/20 blur-3xl" />
        <div className="container-page relative py-9 sm:py-12">
          <Link href="/shop" className="inline-flex items-center gap-1.5 text-xs font-bold text-muted hover:text-fg">
            <ArrowLeft className="h-3.5 w-3.5" /> Continue shopping
          </Link>
          <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className={cn("flex h-14 w-14 shrink-0 items-center justify-center rounded-full", isCancelled ? "bg-crimson/12 text-crimson" : "bg-emerald-600/12 text-emerald-700")}>
                {isCancelled ? <XCircle className="h-7 w-7" /> : <CheckCircle2 className="h-8 w-8" />}
              </div>
              <div>
                <p className="eyebrow text-plum">Order #{currentOrder.orderNumber}</p>
                <h1 className="mt-1.5 font-display text-4xl font-extrabold leading-[0.95] tracking-tight text-fg sm:text-5xl">
                  {isCancelled
                    ? "This order was cancelled."
                    : isUpiPending
                      ? `Thanks, ${firstName}! Just verifying your payment.`
                      : isRazorpayPending
                        ? `Almost done, ${firstName} — complete payment.`
                        : isPaid || isCod
                          ? `Thank you, ${firstName}! Your order is in.`
                          : `Order received, ${firstName}!`}
                </h1>
                <p className="mt-2 max-w-xl text-sm text-muted">
                  {isCancelled
                    ? currentOrder.cancelReason || "If you have questions about this cancellation, our team is happy to help."
                    : isRazorpayPending
                      ? "Your bag is reserved. Complete the payment below so we can start packing."
                      : isUpiPending
                        ? "We’ve received your UPI reference. Our team usually verifies within a few business hours."
                        : isPaid
                          ? "We’ve received your payment and sent the confirmation to your email. A dispatch update will follow shortly."
                          : "We’ve reserved your pieces and sent a confirmation to your email. Please keep the exact amount ready at delivery."}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
              <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold", statusBadgeClass(currentOrder.orderStatus))}>
                {titleCase(currentOrder.orderStatus)}
              </span>
              <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold", statusBadgeClass(currentOrder.paymentStatus))}>
                {PAYMENT_STATUS_LABELS[currentOrder.paymentStatus] ?? titleCase(currentOrder.paymentStatus)}
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="container-page mt-8 grid gap-6 lg:grid-cols-[1.4fr_0.6fr] lg:gap-8">
        <div className="space-y-6">
          {/* Payment action */}
          {isRazorpayPending && (
            <section className="rounded-[1.8rem] border border-sunshine/50 bg-sunshine/10 p-5 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sunshine text-espresso"><CreditCard className="h-5 w-5" /></span>
                  <div>
                    <h2 className="font-display text-xl font-extrabold text-fg">Complete your Razorpay payment</h2>
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      {paymentConfig?.razorpayInstructions || "UPI, cards, netbanking & wallets are accepted. Your order will be confirmed as soon as payment succeeds."}
                    </p>
                    <p className="mt-1.5 text-sm font-extrabold text-fg">Amount payable: {formatINR(currentOrder.total)}</p>
                  </div>
                </div>
                <Button variant="sunshine" size="lg" className="shrink-0" loading={paying || !paymentConfig} disabled={!paymentConfig?.razorpayEnabled || !paymentConfig?.razorpayKeyId || !paymentConfig?.razorpaySecretConfigured} onClick={handlePayNow}>
                  Pay {formatINR(currentOrder.total)} <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </section>
          )}

          {isUpiPending && (
            <section className="rounded-[1.8rem] border border-plum/30 bg-plum/6 p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-plum text-cream"><Smartphone className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-xl font-extrabold text-fg">UPI payment awaiting verification</h2>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    {latestTx?.proofUrl
                      ? "We’ve received your payment reference and proof. Our team will verify and confirm your order shortly."
                      : "We’ve received your payment reference. If you haven’t paid yet, pay the amount below and contact us with your reference."}
                  </p>
                  <dl className="mt-4 grid gap-2.5 text-sm sm:grid-cols-2">
                    <div className="rounded-xl bg-bg p-3">
                      <dt className="text-[11px] font-bold uppercase tracking-wider text-muted">Amount</dt>
                      <dd className="mt-0.5 font-display text-lg font-extrabold text-fg">{formatINR(currentOrder.total)}</dd>
                    </div>
                    <div className="rounded-xl bg-bg p-3">
                      <dt className="text-[11px] font-bold uppercase tracking-wider text-muted">Your UPI reference</dt>
                      <dd className="mt-0.5 break-all font-mono text-sm font-bold text-fg">{latestTx?.upiReference || "—"}</dd>
                    </div>
                    {paymentConfig?.upiId ? (
                      <div className="rounded-xl bg-bg p-3 sm:col-span-2">
                        <dt className="text-[11px] font-bold uppercase tracking-wider text-muted">Store UPI ID</dt>
                        <dd className="mt-0.5 flex flex-wrap items-center justify-between gap-2">
                          <span className="font-display text-lg font-extrabold text-fg">{paymentConfig.upiId}</span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(paymentConfig.upiId);
                                toast.success("UPI ID copied");
                              } catch {
                                toast.error("Could not copy — please copy it manually.");
                              }
                            }}
                          >
                            <Copy className="h-3.5 w-3.5" /> Copy
                          </Button>
                        </dd>
                        {paymentConfig.upiPayeeName ? <p className="mt-1 text-xs text-muted">Payee: {paymentConfig.upiPayeeName}</p> : null}
                      </div>
                    ) : null}
                  </dl>
                  {latestTx?.proofUrl ? (
                    <a href={latestTx.proofUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-plum underline">
                      View submitted payment proof
                    </a>
                  ) : null}
                </div>
              </div>
            </section>
          )}

          {isPaid && (
            <section className="rounded-[1.8rem] border border-emerald-600/30 bg-emerald-600/8 p-5">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
                <p className="text-sm font-semibold text-fg">Payment of {formatINR(currentOrder.total)} confirmed via {PAYMENT_METHOD_LABELS[currentOrder.paymentMethod] ?? titleCase(currentOrder.paymentMethod)}. No further payment is needed.</p>
              </div>
            </section>
          )}

          {isCod && !isCancelled && (
            <section className="rounded-[1.8rem] border border-border bg-card p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-fg/5 text-fg"><Truck className="h-5 w-5" /></span>
                <p className="text-sm text-muted">
                  <span className="font-bold text-fg">Cash on Delivery.</span> Please keep <span className="font-bold text-fg">{formatINR(currentOrder.total)}</span> ready when your order arrives. You can pay by cash or UPI to the delivery partner.
                </p>
              </div>
            </section>
          )}

          {/* Timeline */}
          {!isCancelled && (
            <motion.section
              initial={reduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-[1.8rem] border border-border bg-card p-5 shadow-sm sm:p-7"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-extrabold text-fg">Order journey</h2>
                <span className="text-xs font-semibold text-muted">Last updated {formatDate(currentOrder.updatedAt)}</span>
              </div>
              <ol className="mt-6 grid gap-0 sm:grid-cols-5">
                {steps.map((step, index) => {
                  const isLast = index === steps.length - 1;
                  const nextDone = !isLast && Boolean(steps[index + 1]?.done);
                  const isCurrent = !step.done && index === currentStepIndex;
                  const stepDelay = reduceMotion ? 0 : 0.12 + index * 0.14;
                  return (
                    <li key={step.label} className="relative flex gap-3 pb-5 sm:flex-col sm:items-center sm:gap-2 sm:pb-0 sm:text-center">
                      {!isLast ? (
                        <span className="absolute left-1/2 top-4 hidden h-0.5 w-full -translate-y-1/2 overflow-hidden rounded-full bg-border sm:block">
                          <motion.span
                            className="block h-full w-full origin-left rounded-full bg-gradient-to-r from-plum to-plum/70"
                            initial={reduceMotion ? false : { scaleX: 0 }}
                            animate={{ scaleX: nextDone ? 1 : 0 }}
                            transition={{ duration: reduceMotion ? 0 : 0.7, delay: stepDelay, ease: [0.22, 1, 0.36, 1] }}
                          />
                          {nextDone && !reduceMotion ? (
                            <motion.span
                              className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/60 to-transparent"
                              initial={{ left: "-35%" }}
                              animate={{ left: "110%" }}
                              transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut", delay: stepDelay }}
                            />
                          ) : null}
                        </span>
                      ) : null}
                      {!isLast ? (
                        <span className="absolute left-4 top-4 h-full w-0.5 -translate-x-1/2 overflow-hidden rounded-full bg-border sm:hidden">
                          <motion.span
                            className="block h-full w-full origin-top rounded-full bg-gradient-to-b from-plum to-plum/70"
                            initial={reduceMotion ? false : { scaleY: 0 }}
                            animate={{ scaleY: nextDone ? 1 : 0 }}
                            transition={{ duration: reduceMotion ? 0 : 0.7, delay: stepDelay, ease: [0.22, 1, 0.36, 1] }}
                          />
                        </span>
                      ) : null}
                      <motion.span
                        initial={reduceMotion ? false : { scale: 0.6, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: "spring", stiffness: 340, damping: 20, delay: reduceMotion ? 0 : index * 0.12 }}
                        className={cn(
                          "relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-extrabold transition-colors",
                          step.done
                            ? "border-plum bg-plum text-cream shadow-[0_0_0_4px_rgba(142,38,118,0.12)]"
                            : isCurrent
                              ? "border-plum bg-card text-plum shadow-[0_0_0_5px_rgba(142,38,118,0.12)]"
                              : "border-border bg-card text-muted",
                        )}
                      >
                        {step.done && !reduceMotion ? (
                          <motion.span
                            className="pointer-events-none absolute inset-0 rounded-full border-2 border-plum"
                            initial={{ opacity: 0.7, scale: 1 }}
                            animate={{ opacity: 0, scale: 1.9 }}
                            transition={{ duration: 0.9, delay: stepDelay, ease: "easeOut" }}
                          />
                        ) : null}
                        {isCurrent && !reduceMotion ? (
                          <motion.span
                            className="pointer-events-none absolute inset-0 rounded-full border-2 border-plum/50"
                            animate={{ scale: [1, 1.55, 1], opacity: [0.7, 0.15, 0.7] }}
                            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                          />
                        ) : null}
                        {step.done ? (
                          <motion.span
                            className="relative flex items-center justify-center"
                            initial={reduceMotion ? false : { scale: 0, rotate: -45 }}
                            animate={{ scale: 1, rotate: 0 }}
                            transition={{
                              type: "spring",
                              stiffness: 460,
                              damping: 16,
                              delay: reduceMotion ? 0 : 0.18 + index * 0.14,
                            }}
                          >
                            <Check className="h-4 w-4" />
                          </motion.span>
                        ) : (
                          <motion.span
                            className="relative flex items-center justify-center"
                            animate={isCurrent && !reduceMotion ? { y: [0, -2, 0], scale: [1, 1.08, 1] } : undefined}
                            transition={{ duration: 1.7, repeat: Infinity, ease: "easeInOut" }}
                          >
                            {index + 1}
                          </motion.span>
                        )}
                      </motion.span>
                      <motion.div
                        className="sm:px-1"
                        initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, delay: reduceMotion ? 0 : 0.16 + index * 0.12, ease: "easeOut" }}
                      >
                        <p className={cn("text-xs font-extrabold uppercase tracking-wide", step.done ? "text-fg" : "text-muted")}>{step.label}</p>
                        <p className="mt-0.5 text-[11px] leading-snug text-muted">{step.note}</p>
                      </motion.div>
                    </li>
                  );
                })}
              </ol>
              {currentOrder.trackingNumber ? (
                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl bg-bg p-4 text-xs">
                  <span className="flex items-center gap-1.5 font-bold text-fg"><PackageCheck className="h-4 w-4 text-plum" /> {currentOrder.trackingCourier || "Courier"}</span>
                  <span className="font-mono font-semibold text-fg">{currentOrder.trackingNumber}</span>
                </div>
              ) : null}
            </motion.section>
          )}

          {/* Items */}
          <section className="rounded-[1.8rem] border border-border bg-card p-5 shadow-sm sm:p-7">
            <div className="flex items-center gap-2.5">
              <ShoppingBag className="h-5 w-5 text-plum" />
              <h2 className="font-display text-2xl font-extrabold text-fg">Items in this order</h2>
            </div>
            <ul className="mt-5 divide-y divide-border">
              {items.map((item) => (
                <li key={item._id} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                  <div className="h-20 w-16 shrink-0 overflow-hidden rounded-xl bg-fg/5">
                    {item.image ? <img src={item.image} alt={item.name} className="h-full w-full object-cover" /> : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-base font-extrabold leading-snug text-fg">{item.name}</p>
                    <p className="mt-1 text-xs text-muted">Size {item.size} · {item.colour} · Qty {item.quantity}</p>
                    <p className="mt-1 text-xs text-muted">{formatINR(item.unitPrice)} each</p>
                  </div>
                  <span className="shrink-0 font-display text-base font-extrabold text-fg">{formatINR(item.lineTotal)}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Payment history */}
          {detail.verifications.length > 0 ? (
            <section className="rounded-[1.8rem] border border-border bg-card p-5 shadow-sm sm:p-7">
              <div className="flex items-center gap-2.5">
                <ReceiptText className="h-5 w-5 text-plum" />
                <h2 className="font-display text-2xl font-extrabold text-fg">Payment activity</h2>
              </div>
              <ol className="mt-5 space-y-4">
                {detail.verifications.map((entry) => (
                  <li key={entry._id} className="flex gap-3">
                    <span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-plum/10 text-plum"><Clock className="h-3.5 w-3.5" /></span>
                    <div>
                      <p className="text-xs font-bold text-fg">{titleCase(entry.action)}</p>
                      {entry.note ? <p className="mt-0.5 text-xs text-muted">{entry.note}</p> : null}
                      <p className="mt-0.5 text-[11px] text-muted">{formatDate(entry.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </div>

        {/* Sidebar */}
        <aside className="space-y-5 lg:sticky lg:top-28 lg:self-start">
          <div className="rounded-[1.8rem] border border-border bg-card p-5 shadow-soft sm:p-6">
            <h2 className="font-display text-2xl font-extrabold text-fg">Bill summary</h2>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="font-semibold text-fg">{formatINR(currentOrder.subtotal)}</dd></div>
              {currentOrder.discount > 0 ? (
                <div className="flex justify-between text-emerald-700">
                  <dt>Discount {currentOrder.couponCode ? <Badge variant="success" className="ml-1">{currentOrder.couponCode}</Badge> : null}</dt>
                  <dd className="font-semibold">− {formatINR(currentOrder.discount)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between"><dt className="text-muted">Shipping</dt><dd className="font-semibold text-fg">{currentOrder.shippingCharge === 0 ? <span className="text-emerald-700">Free</span> : formatINR(currentOrder.shippingCharge)}</dd></div>
              <div className="flex items-baseline justify-between border-t border-border pt-3">
                <dt className="font-display text-lg font-extrabold text-fg">Total</dt>
                <dd className="font-display text-2xl font-extrabold text-fg">{formatINR(currentOrder.total)}</dd>
              </div>
            </dl>
            <div className="mt-4 space-y-2 border-t border-border pt-4 text-xs">
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted">Payment method</span>
                <span className="text-right font-semibold text-fg">{PAYMENT_METHOD_LABELS[currentOrder.paymentMethod] ?? titleCase(currentOrder.paymentMethod)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted">Payment status</span>
                <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-bold", statusBadgeClass(currentOrder.paymentStatus))}>{PAYMENT_STATUS_LABELS[currentOrder.paymentStatus] ?? titleCase(currentOrder.paymentStatus)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted">Placed on</span>
                <span className="font-semibold text-fg">{formatDate(currentOrder.createdAt)}</span>
              </div>
            </div>
          </div>

          <div className="rounded-[1.8rem] border border-border bg-card p-5 shadow-sm sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-xl font-extrabold text-fg"><MapPin className="h-4 w-4 text-plum" /> Delivery address</h2>
            <p className="mt-3 text-sm font-bold text-fg">{currentOrder.customerName}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              {currentOrder.shippingAddress.line1}
              {currentOrder.shippingAddress.line2 ? <><br />{currentOrder.shippingAddress.line2}</> : null}
              {currentOrder.shippingAddress.landmark ? <><br />Landmark: {currentOrder.shippingAddress.landmark}</> : null}
              <br />{currentOrder.shippingAddress.city}, {currentOrder.shippingAddress.state} — {currentOrder.shippingAddress.pincode}
            </p>
            <div className="mt-3 space-y-1 border-t border-border pt-3 text-xs text-muted">
              <p className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5 text-plum" /> +91 {currentOrder.customerPhone}</p>
              <p>{currentOrder.customerEmail}</p>
            </div>
            {currentOrder.customerNote ? (
              <div className="mt-3 rounded-xl bg-bg p-3 text-xs text-muted">
                <span className="font-bold text-fg">Note: </span>{currentOrder.customerNote}
              </div>
            ) : null}
          </div>

          <div className="rounded-[1.8rem] border border-dashed border-plum/35 bg-plum/5 p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-fg"><Headphones className="h-4 w-4 text-plum" /> Need a hand?</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">Quote order #{currentOrder.orderNumber} when you reach out and we’ll sort it quickly.</p>
            <div className="mt-3 grid gap-2">
              <Button asChild variant="outline" size="sm"><Link href="/contact">Contact support</Link></Button>
              <Button asChild variant="ghost" size="sm"><Link href="/track-order">Track another order</Link></Button>
              <Button asChild variant="ghost" size="sm"><Link href="/account">View all my orders</Link></Button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
