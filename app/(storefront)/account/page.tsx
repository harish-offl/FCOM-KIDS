"use client";

import { api } from "@/convex/_generated/api";
import { Button, Input } from "@/components/ui";
import { cn, formatDate, formatINR, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS, statusBadgeClass, titleCase } from "@/lib/utils";
import { useConvex } from "convex/react";
import { ArrowRight, LogIn, PackageSearch, ShoppingBag, UserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

type CustomerOrdersResult = {
  customer: { name: string; email: string; phone: string };
  orders: {
    order: {
      _id: string;
      orderNumber: string;
      orderStatus: string;
      paymentStatus: string;
      paymentMethod: string;
      total: number;
      createdAt: number;
      trackingNumber?: string;
      trackingCourier?: string;
    };
    items: { name: string; size: string; colour: string; image?: string; quantity: number }[];
    transactions: { method: string; status: string; amount: number; upiReference?: string; providerPaymentId?: string; createdAt: number }[];
  }[];
};

export default function AccountPage() {
  const convex = useConvex();
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<CustomerOrdersResult | null>(null);
  const [lookedUpPhone, setLookedUpPhone] = useState("");

  const lookup = async (event?: React.FormEvent) => {
    event?.preventDefault();
    setError("");
    const cleanEmail = email.trim().toLowerCase();
    const digits = phone.replace(/\D/g, "").slice(-10);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Enter the email address you used when ordering.");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(digits)) {
      setError("Enter the 10-digit mobile number used when ordering.");
      return;
    }
    setLoading(true);
    try {
      const data = (await convex.query(api.orders.customerOrders, { email: cleanEmail, phone: digits })) as CustomerOrdersResult;
      setResult(data);
      setLookedUpPhone(digits);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not find orders with those details.";
      setError(message.replace(/^\[CONVEX[^\]]*\]\s*/i, "").replace(/^Uncaught Error:\s*/i, ""));
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pb-16">
      <section className="relative overflow-hidden border-b border-border bg-card/40">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-plum/15 blur-3xl" />
        <div className="pointer-events-none absolute -left-16 bottom-0 h-64 w-64 rounded-full bg-sunshine/25 blur-3xl" />
        <div className="container-page relative py-10 sm:py-14">
          <nav className="flex items-center gap-1.5 text-xs font-semibold text-muted" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-fg">Home</Link>
            <span>/</span>
            <span className="text-fg">My orders</span>
          </nav>
          <p className="eyebrow mt-5 text-plum">Your FCOM account</p>
          <h1 className="mt-1.5 font-display text-5xl font-extrabold leading-[0.92] tracking-tight text-fg sm:text-6xl">All your orders.</h1>
          <p className="mt-3 max-w-xl text-sm text-muted sm:text-base">Sign in with the email and mobile number you used at checkout to see every order you’ve placed with us.</p>
        </div>
      </section>

      <div className="container-page mt-8 grid gap-8 lg:grid-cols-[0.42fr_0.58fr]">
        <aside>
          <form onSubmit={lookup} noValidate className="rounded-[1.8rem] border border-border bg-card p-5 shadow-soft sm:p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-plum/10 text-plum"><UserRound className="h-5 w-5" /></span>
              <div>
                <h2 className="font-display text-2xl font-extrabold text-fg">Find my orders</h2>
                <p className="text-xs text-muted">No password needed — we verify with your details.</p>
              </div>
            </div>
            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="accountEmail" className="text-xs font-bold uppercase tracking-wider text-muted">Email address</label>
                <Input
                  id="accountEmail"
                  type="email"
                  value={email}
                  onChange={(event) => { setEmail(event.target.value); setError(""); }}
                  placeholder="you@example.com"
                  className="mt-1.5"
                  autoComplete="email"
                />
              </div>
              <div>
                <label htmlFor="accountPhone" className="text-xs font-bold uppercase tracking-wider text-muted">Mobile number</label>
                <div className="relative mt-1.5">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted">+91</span>
                  <Input
                    id="accountPhone"
                    value={phone}
                    onChange={(event) => { setPhone(event.target.value.replace(/\D/g, "").slice(0, 10)); setError(""); }}
                    className="pl-12"
                    placeholder="10-digit mobile number"
                    inputMode="numeric"
                    maxLength={10}
                    autoComplete="tel"
                  />
                </div>
              </div>
              {error ? <p className="rounded-xl bg-crimson/10 px-3 py-2 text-xs font-semibold text-crimson">{error}</p> : null}
              <Button type="submit" variant="plum" size="lg" className="w-full" loading={loading} disabled={loading}>
                {loading ? "Looking up…" : "View my orders"} {!loading && <LogIn className="h-4 w-4" />}
              </Button>
            </div>
            <p className="mt-4 text-[11px] leading-relaxed text-muted">
              Tip: order updates are sent to your email and mobile. Need help with a specific order? Visit{" "}
              <Link href="/track-order" className="font-bold text-plum underline">Track order</Link>.
            </p>
          </form>
        </aside>

        <section>
          {!result ? (
            <div className="flex h-full min-h-64 flex-col items-center justify-center rounded-[1.8rem] border border-dashed border-border bg-card/50 p-8 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-fg/5 text-muted"><PackageSearch className="h-7 w-7" /></span>
              <h2 className="mt-4 font-display text-xl font-extrabold text-fg">Your order history appears here</h2>
              <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-muted">Enter the email and mobile number you used at checkout and we’ll pull up all your orders, tracking and payment status.</p>
            </div>
          ) : result.orders.length === 0 ? (
            <div className="flex h-full min-h-64 flex-col items-center justify-center rounded-[1.8rem] border border-dashed border-border bg-card/50 p-8 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-fg/5 text-muted"><ShoppingBag className="h-7 w-7" /></span>
              <h2 className="mt-4 font-display text-xl font-extrabold text-fg">No orders yet</h2>
              <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-muted">We found your account, {result.customer.name}, but there are no orders linked to it yet.</p>
              <Button asChild variant="plum" className="mt-4"><Link href="/shop">Start shopping <ArrowRight className="h-4 w-4" /></Link></Button>
            </div>
          ) : (
            <div>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-extrabold text-fg">Hi {result.customer.name.split(/\s+/)[0]}!</h2>
                  <p className="text-xs text-muted">{result.orders.length} {result.orders.length === 1 ? "order" : "orders"} found for {result.customer.email}</p>
                </div>
              </div>
              <div className="space-y-4">
                {result.orders.map((entry) => {
                  const order = entry.order;
                  return (
                    <article key={order._id} className="overflow-hidden rounded-[1.6rem] border border-border bg-card shadow-sm transition hover:shadow-soft">
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border p-4 sm:p-5">
                        <div>
                          <p className="font-display text-lg font-extrabold text-fg">#{order.orderNumber}</p>
                          <p className="mt-0.5 text-xs text-muted">Placed {formatDate(order.createdAt)} · {PAYMENT_METHOD_LABELS[order.paymentMethod] ?? titleCase(order.paymentMethod)}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={cn("rounded-full border px-2.5 py-0.5 text-[11px] font-bold", statusBadgeClass(order.orderStatus))}>{titleCase(order.orderStatus)}</span>
                          <span className={cn("rounded-full border px-2.5 py-0.5 text-[11px] font-bold", statusBadgeClass(order.paymentStatus))}>{PAYMENT_STATUS_LABELS[order.paymentStatus] ?? titleCase(order.paymentStatus)}</span>
                        </div>
                      </div>
                      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                        <div className="flex items-center gap-2">
                          <div className="flex -space-x-2.5">
                            {entry.items.slice(0, 4).map((item, index) => (
                              <div key={index} className="h-12 w-10 overflow-hidden rounded-lg border-2 border-card bg-fg/5" title={item.name}>
                                {item.image ? <img src={item.image} alt={item.name} className="h-full w-full object-cover" /> : null}
                              </div>
                            ))}
                          </div>
                          <div className="ml-1">
                            <p className="text-xs font-bold text-fg">{entry.items.reduce((sum, item) => sum + item.quantity, 0)} {entry.items.reduce((sum, item) => sum + item.quantity, 0) === 1 ? "item" : "items"}</p>
                            <p className="mt-0.5 line-clamp-1 max-w-52 text-[11px] text-muted">{entry.items.map((item) => item.name).join(", ")}</p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-4 sm:justify-end">
                          <span className="font-display text-xl font-extrabold text-fg">{formatINR(order.total)}</span>
                          <Button asChild variant="outline" size="sm">
                            <Link href={`/order/${order.orderNumber}?phone=${lookedUpPhone}`}>View order <ArrowRight className="h-3.5 w-3.5" /></Link>
                          </Button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
