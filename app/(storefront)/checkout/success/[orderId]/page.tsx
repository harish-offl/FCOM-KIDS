"use client";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { CheckoutProgress } from "@/components/checkout/checkout-progress";
import { Button } from "@/components/ui";
import { readOrderToken, saveOrderToken } from "@/lib/checkout-store";
import { formatINR } from "@/lib/utils";
import { useQuery } from "convex/react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Truck,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

type SuccessOrder = {
  _id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  total: number;
  paymentMethod: "cod" | "upi" | "razorpay";
  paymentStatus: string;
  orderStatus: string;
  createdAt: number;
  itemCount: number;
};

export default function CheckoutSuccessPage() {
  const params = useParams<{ orderId: string }>();
  const searchParams = useSearchParams();
  const orderId = typeof params.orderId === "string" ? params.orderId : params.orderId?.[0] ?? "";
  const queryToken = searchParams.get("token");
  const [token, setToken] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const looksLikeId = orderId.length >= 20;

  useEffect(() => {
    if (!orderId) {
      setChecked(true);
      return;
    }
    const resolved = queryToken || readOrderToken(orderId);
    if (queryToken) saveOrderToken(orderId, queryToken);
    setToken(resolved);
    setChecked(true);
  }, [orderId, queryToken]);

  const order = useQuery(
    api.orders.getSuccess,
    checked && token && looksLikeId
      ? { orderId: orderId as Id<"orders">, accessToken: token }
      : "skip",
  ) as SuccessOrder | null | undefined;

  if (!checked || (token && looksLikeId && order === undefined)) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-gradient-to-br from-emerald-600 via-emerald-500 to-green-600 px-4 py-16">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-white/70 border-t-transparent" />
      </div>
    );
  }

  if (!token || !looksLikeId || order === null || order === undefined) {
    return (
      <div className="flex min-h-[75vh] items-center justify-center bg-gradient-to-br from-emerald-700 via-emerald-600 to-green-600 px-4 py-16">
        <div className="w-full max-w-md rounded-[2rem] bg-white p-7 text-center shadow-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-display text-3xl font-extrabold text-fg">Order not found</h1>
          <p className="mt-2 text-sm text-muted">
            We couldn’t verify this order link. If you just placed an order, check your email or track it with your order number and mobile number.
          </p>
          <div className="mt-6 grid gap-2.5">
            <Button asChild variant="plum" size="lg">
              <Link href="/track-order">Track my order <ArrowRight className="h-4 w-4" /></Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/shop">Continue shopping</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const isPaid = order.paymentStatus === "paid";
  const isUpiPending = order.paymentMethod === "upi" && order.paymentStatus === "awaiting_verification";
  const isFailed = order.paymentStatus === "failed";
  const isCod = order.paymentMethod === "cod";

  const headline = isFailed
    ? "Something needs attention."
    : isPaid
      ? "Payment successful!"
      : isUpiPending
        ? "Order placed — payment under verification."
        : isCod
          ? "Order placed!"
          : "Order placed!";

  const subline = isFailed
    ? "Your payment could not be verified. Please contact our support team with your order number so we can help."
    : isPaid
      ? "We’ve received your payment and started preparing your order."
      : isUpiPending
        ? "Thanks! We’ve received your UPI reference and screenshot. Our team usually verifies within a few business hours."
        : "Thank you for shopping with FCOM Kids. A confirmation has been sent to your email.";

  const firstName = order.customerName.split(/\s+/)[0] || "there";

  return (
    <div className="relative min-h-[85vh] overflow-hidden bg-gradient-to-br from-emerald-700 via-emerald-600 to-green-600">
      <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-lime-300/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-emerald-300/25 blur-3xl" />

      <div className="container-page relative py-10 sm:py-14">
        <div className="mx-auto max-w-2xl">
          <div className="rounded-[2rem] bg-white/95 p-5 shadow-2xl backdrop-blur sm:p-8">
            <CheckoutProgress current={3} />

            <div className="flex flex-col items-center text-center">
              <div className={isFailed ? "flex h-20 w-20 items-center justify-center rounded-full bg-crimson/10 text-crimson" : "flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"}>
                {isFailed ? (
                  <XCircle className="h-11 w-11" />
                ) : (
                  <CheckCircle2 className="h-11 w-11" />
                )}
              </div>
              <p className="mt-5 eyebrow text-emerald-700">Order #{order.orderNumber}</p>
              <h1 className="mt-2 font-display text-4xl font-extrabold leading-[0.95] tracking-tight text-fg sm:text-5xl">
                {headline}
              </h1>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted">
                {firstName}, {subline.charAt(0).toLowerCase() + subline.slice(1)}
              </p>
            </div>

            <div className="mt-7 grid gap-3 rounded-2xl border border-emerald-600/20 bg-emerald-50 p-4 text-sm sm:grid-cols-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Amount</p>
                <p className="mt-0.5 font-display text-xl font-extrabold text-fg">{formatINR(order.total)}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Items</p>
                <p className="mt-0.5 font-display text-xl font-extrabold text-fg">
                  {order.itemCount} {order.itemCount === 1 ? "piece" : "pieces"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Payment</p>
                <p className="mt-0.5 font-display text-xl font-extrabold text-fg">
                  {order.paymentMethod === "cod" ? "COD" : order.paymentMethod === "upi" ? "UPI" : "Razorpay"}
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-start gap-3 rounded-2xl border border-border bg-bg p-4 text-xs leading-relaxed text-muted">
              {isUpiPending ? (
                <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              ) : isCod ? (
                <Truck className="mt-0.5 h-5 w-5 shrink-0 text-plum" />
              ) : isPaid ? (
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
              ) : (
                <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-plum" />
              )}
              <div>
                {isUpiPending ? (
                  <>
                    <span className="font-bold text-fg">Awaiting payment verification.</span> We’ll update this page and
                    your order status as soon as our team confirms your UPI payment. You can safely close this page —
                    your order is saved.
                  </>
                ) : isFailed ? (
                  <>
                    <span className="font-bold text-fg">Payment failed or was rejected.</span> No payment has been
                    confirmed for this order. Please reach out to support before trying again.
                  </>
                ) : isCod ? (
                  <>
                    <span className="font-bold text-fg">Cash on Delivery.</span> Please keep{" "}
                    <span className="font-bold text-fg">{formatINR(order.total)}</span> ready when your order arrives.
                  </>
                ) : isPaid ? (
                  <>
                    <span className="font-bold text-fg">Payment confirmed.</span> Your order is now being prepared for
                    dispatch. We’ll share tracking details soon.
                  </>
                ) : (
                  <>
                    <span className="font-bold text-fg">Your order is confirmed.</span> We’ve sent the details to{" "}
                    {order.customerEmail}.
                  </>
                )}
              </div>
            </div>

            <ol className="mt-5 grid gap-3 text-xs text-muted sm:grid-cols-3">
              <li className="flex items-start gap-2 rounded-xl border border-border p-3">
                <PackageCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <span><span className="font-bold text-fg">Order received.</span> Stock is reserved for you.</span>
              </li>
              <li className="flex items-start gap-2 rounded-xl border border-border p-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <span><span className="font-bold text-fg">{isUpiPending ? "Payment verification." : "Order confirmation."}</span> {isUpiPending ? "Our team checks your UPI reference." : "We confirm your order quickly."}</span>
              </li>
              <li className="flex items-start gap-2 rounded-xl border border-border p-3">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <span><span className="font-bold text-fg">Packed & shipped.</span> Tracking details follow.</span>
              </li>
            </ol>

            <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
              <Button asChild variant="plum" size="lg" className="flex-1">
                <Link href={`/order/${order.orderNumber}?token=${encodeURIComponent(token)}`}>
                  View order details <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="flex-1">
                <Link href="/shop"><ShoppingBag className="h-4 w-4" /> Continue shopping</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
