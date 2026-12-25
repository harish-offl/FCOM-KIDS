"use client";

import { api } from "@/convex/_generated/api";
import { Button, Input } from "@/components/ui";
import { cn, formatINR, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS, statusBadgeClass, titleCase } from "@/lib/utils";
import { useConvex } from "convex/react";
import { ArrowRight, Check, Clock, MapPin, PackageCheck, PackageSearch, ShoppingBag, Truck, XCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

type TrackedOrder = {
  orderNumber: string;
  orderStatus: string;
  paymentStatus: string;
  paymentMethod: string;
  customerName: string;
  shippingAddress: { line1: string; line2?: string; landmark?: string; city: string; state: string; pincode: string };
  subtotal: number;
  shippingCharge: number;
  discount: number;
  total: number;
  couponCode?: string;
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
  items: { name: string; size: string; colour: string; image?: string; quantity: number; unitPrice: number; lineTotal: number }[];
};

function formatStamp(value?: number) {
  if (!value) return "";
  return new Date(value).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function TrackOrderPage() {
  const convex = useConvex();
  const [orderNumber, setOrderNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<TrackedOrder | null>(null);

  const submit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    setError("");
    setResult(null);
    const number = orderNumber.trim().toUpperCase();
    const digits = phone.replace(/\D/g, "").slice(-10);
    if (number.length < 5) {
      setError("Enter your full order number (e.g. FCOM-XXXXXX).");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(digits)) {
      setError("Enter the 10-digit mobile number used when ordering.");
      return;
    }
    setLoading(true);
    try {
      const data = (await convex.query(api.orders.trackOrder, { orderNumber: number, phone: digits })) as TrackedOrder;
      setResult(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not find that order. Please check your details.";
      setError(message.replace(/^\[CONVEX[^\]]*\]\s*/i, "").replace(/^Uncaught Error:\s*/i, ""));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pb-16">
      <section className="relative overflow-hidden border-b border-border bg-card/40">
        <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-plum/15 blur-3xl" />
        <div className="pointer-events-none absolute -left-16 bottom-0 h-64 w-64 rounded-full bg-sunshine/25 blur-3xl" />
        <div className="container-page relative py-12 sm:py-16">
          <p className="eyebrow text-plum">Where’s my parcel?</p>
          <h1 className="mt-2 font-display text-5xl font-extrabold leading-[0.92] tracking-tight text-fg sm:text-6xl">Track your order.</h1>
          <p className="mt-3 max-w-xl text-sm text-muted sm:text-base">Enter your order number and the mobile number you used at checkout to see live status and delivery updates.</p>

          <form onSubmit={submit} noValidate className="mt-7 grid max-w-2xl gap-3 rounded-[1.8rem] border border-border bg-card p-4 shadow-soft sm:grid-cols-[1.1fr_1fr_auto] sm:items-end sm:p-5">
            <div>
              <label htmlFor="orderNumber" className="text-xs font-bold uppercase tracking-wider text-muted">Order number</label>
              <Input
                id="orderNumber"
                value={orderNumber}
                onChange={(event) => { setOrderNumber(event.target.value.toUpperCase()); setError(""); }}
                placeholder="e.g. FCOM-ABC123"
                className="mt-1.5 uppercase"
                autoComplete="off"
              />
            </div>
            <div>
              <label htmlFor="phone" className="text-xs font-bold uppercase tracking-wider text-muted">Mobile number</label>
              <div className="relative mt-1.5">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted">+91</span>
                <Input
                  id="phone"
                  value={phone}
                  onChange={(event) => { setPhone(event.target.value.replace(/\D/g, "").slice(0, 10)); setError(""); }}
                  className="pl-12"
                  placeholder="10-digit mobile"
                  inputMode="numeric"
                  maxLength={10}
                  autoComplete="tel"
                />
              </div>
            </div>
            <Button type="submit" variant="plum" size="lg" className="w-full sm:w-auto" loading={loading} disabled={loading}>
              Track <ArrowRight className="h-4 w-4" />
            </Button>
            {error ? <p className="text-xs font-semibold text-crimson sm:col-span-3">{error}</p> : null}
          </form>
          <p className="mt-3 text-xs text-muted">
            Found your order number in your confirmation email? It looks like <span className="font-bold text-fg">FCOM-XXXXXX</span>. Lost it?{" "}
            <Link href="/account" className="font-bold text-plum underline">Find all your orders</Link>.
          </p>
        </div>
      </section>

      <div className="container-page mt-8">
        {!result ? (
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { icon: PackageSearch, title: "Enter your details", body: "Use the order number from your confirmation email or order page and the phone number you checked out with." },
              { icon: Truck, title: "See live progress", body: "From confirmation and packing to dispatch and delivery — every update shows up here." },
              { icon: MapPin, title: "Delivery updates", body: "Once shipped, you’ll see the courier partner and tracking number right here." },
            ].map((step, index) => (
              <div key={step.title} className="rounded-[1.6rem] border border-border bg-card p-5">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-plum/10 text-plum"><step.icon className="h-4.5 w-4.5" /></span>
                  <span className="text-[11px] font-bold uppercase tracking-widest text-muted">Step {index + 1}</span>
                </div>
                <h2 className="mt-3 font-display text-lg font-extrabold text-fg">{step.title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-muted">{step.body}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1.4fr_0.6fr]">
            <div className="space-y-6">
              <section className="rounded-[1.8rem] border border-border bg-card p-5 shadow-sm sm:p-7">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className={cn("flex h-12 w-12 items-center justify-center rounded-full", result.orderStatus === "cancelled" ? "bg-crimson/12 text-crimson" : "bg-plum/10 text-plum")}>
                      {result.orderStatus === "cancelled" ? <XCircle className="h-6 w-6" /> : <PackageCheck className="h-6 w-6" />}
                    </span>
                    <div>
                      <p className="eyebrow text-muted">Order #{result.orderNumber}</p>
                      <h2 className="mt-1 font-display text-3xl font-extrabold text-fg">{titleCase(result.orderStatus)}</h2>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className={cn("rounded-full border px-3 py-1 text-[11px] font-bold", statusBadgeClass(result.orderStatus))}>{titleCase(result.orderStatus)}</span>
                    <span className={cn("rounded-full border px-3 py-1 text-[11px] font-bold", statusBadgeClass(result.paymentStatus))}>{PAYMENT_STATUS_LABELS[result.paymentStatus] ?? titleCase(result.paymentStatus)}</span>
                  </div>
                </div>

                {result.orderStatus === "cancelled" ? (
                  <div className="mt-5 rounded-2xl border border-crimson/30 bg-crimson/8 p-4 text-sm font-semibold text-crimson">
                    This order was cancelled on {formatStamp(result.cancelledAt)}.{" "}
                    {result.cancelReason ? <span className="font-normal">Reason: {result.cancelReason}</span> : null}
                  </div>
                ) : (
                  <ol className="mt-7 grid gap-0 sm:grid-cols-5">
                    {[
                      { label: "Placed", at: result.createdAt, done: true },
                      { label: "Confirmed", at: result.confirmedAt, done: Boolean(result.confirmedAt) || ["confirmed", "processing", "shipped", "delivered"].includes(result.orderStatus) },
                      { label: "Packed", at: result.packedAt, done: Boolean(result.packedAt) || ["shipped", "delivered"].includes(result.orderStatus) },
                      { label: "Shipped", at: result.shippedAt, done: Boolean(result.shippedAt) || result.orderStatus === "delivered" },
                      { label: "Delivered", at: result.deliveredAt, done: result.orderStatus === "delivered" || Boolean(result.deliveredAt) },
                    ].map((step, index, array) => {
                      const isLast = index === array.length - 1;
                      const nextDone = !isLast && array[index + 1]?.done;
                      return (
                        <li key={step.label} className="relative flex gap-3 pb-5 sm:flex-col sm:items-center sm:gap-2 sm:pb-0 sm:text-center">
                          {!isLast ? <span className={cn("absolute left-[15px] top-8 hidden h-0.5 w-full sm:block", nextDone ? "bg-plum" : "bg-border")} /> : null}
                          {!isLast ? <span className={cn("absolute left-[15px] top-8 h-full w-0.5 sm:hidden", nextDone ? "bg-plum" : "bg-border")} /> : null}
                          <span className={cn("relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-extrabold", step.done ? "border-plum bg-plum text-cream" : "border-border bg-card text-muted")}>
                            {step.done ? <Check className="h-4 w-4" /> : index + 1}
                          </span>
                          <div className="sm:px-1">
                            <p className={cn("text-xs font-extrabold uppercase tracking-wide", step.done ? "text-fg" : "text-muted")}>{step.label}</p>
                            <p className="mt-0.5 text-[11px] leading-snug text-muted">{step.at ? formatStamp(step.at) : "Pending"}</p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}

                {result.trackingNumber ? (
                  <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl bg-bg p-4 text-xs">
                    <span className="flex items-center gap-1.5 font-bold text-fg"><Truck className="h-4 w-4 text-plum" /> {result.trackingCourier || "Courier"}</span>
                    <span className="font-mono font-semibold text-fg">{result.trackingNumber}</span>
                    <span className="flex items-center gap-1 text-muted"><Clock className="h-3.5 w-3.5" /> Updated {formatStamp(result.updatedAt)}</span>
                  </div>
                ) : null}
              </section>

              <section className="rounded-[1.8rem] border border-border bg-card p-5 shadow-sm sm:p-7">
                <h2 className="flex items-center gap-2.5 font-display text-2xl font-extrabold text-fg"><ShoppingBag className="h-5 w-5 text-plum" /> Items</h2>
                <ul className="mt-4 divide-y divide-border">
                  {result.items.map((item, index) => (
                    <li key={index} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                      <div className="h-18 w-14 shrink-0 overflow-hidden rounded-xl bg-fg/5" style={{ height: 72 }}>
                        {item.image ? <img src={item.image} alt={item.name} className="h-full w-full object-cover" /> : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-base font-extrabold leading-snug text-fg">{item.name}</p>
                        <p className="mt-1 text-xs text-muted">Size {item.size} · {item.colour} · Qty {item.quantity}</p>
                      </div>
                      <span className="shrink-0 font-display text-base font-extrabold text-fg">{formatINR(item.lineTotal)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            <aside className="space-y-5">
              <div className="rounded-[1.8rem] border border-border bg-card p-5 shadow-soft">
                <h2 className="font-display text-xl font-extrabold text-fg">Details</h2>
                <dl className="mt-4 space-y-2.5 text-sm">
                  <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="font-semibold text-fg">{formatINR(result.subtotal)}</dd></div>
                  {result.discount > 0 ? <div className="flex justify-between text-emerald-700"><dt>Discount {result.couponCode ? `(${result.couponCode})` : ""}</dt><dd className="font-semibold">− {formatINR(result.discount)}</dd></div> : null}
                  <div className="flex justify-between"><dt className="text-muted">Shipping</dt><dd className="font-semibold text-fg">{result.shippingCharge === 0 ? "Free" : formatINR(result.shippingCharge)}</dd></div>
                  <div className="flex justify-between border-t border-border pt-3"><dt className="font-display text-base font-extrabold text-fg">Total</dt><dd className="font-display text-xl font-extrabold text-fg">{formatINR(result.total)}</dd></div>
                </dl>
                <div className="mt-4 space-y-1.5 border-t border-border pt-4 text-xs">
                  <p className="flex justify-between gap-3"><span className="text-muted">Payment</span><span className="text-right font-semibold text-fg">{PAYMENT_METHOD_LABELS[result.paymentMethod] ?? titleCase(result.paymentMethod)}</span></p>
                  <p className="flex justify-between gap-3"><span className="text-muted">Placed</span><span className="text-right font-semibold text-fg">{formatStamp(result.createdAt)}</span></p>
                </div>
              </div>
              <div className="rounded-[1.8rem] border border-border bg-card p-5 shadow-sm">
                <h2 className="flex items-center gap-2 font-display text-xl font-extrabold text-fg"><MapPin className="h-4 w-4 text-plum" /> Delivering to</h2>
                <p className="mt-3 text-sm font-bold text-fg">{result.customerName}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  {result.shippingAddress.line1}
                  {result.shippingAddress.line2 ? <><br />{result.shippingAddress.line2}</> : null}
                  <br />{result.shippingAddress.city}, {result.shippingAddress.state} — {result.shippingAddress.pincode}
                </p>
              </div>
              <Button asChild variant="outline" className="w-full"><Link href="/shop">Continue shopping</Link></Button>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
