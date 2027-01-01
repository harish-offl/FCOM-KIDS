"use client";

import { SewnText } from "@/components/scroll";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { CheckoutProgress } from "@/components/checkout/checkout-progress";
import { useCart } from "@/components/cart-provider";
import { useSite } from "@/components/site-provider";
import { Badge, Button, EmptyState, Input, Skeleton } from "@/components/ui";
import { cn, formatINR } from "@/lib/utils";
import { useQuery } from "convex/react";
import { ArrowRight, Minus, Plus, ShieldCheck, ShoppingBag, Tag, Trash2, Truck, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";

type QuoteLine = {
  productId: string;
  variantId: string;
  name: string;
  slug: string;
  sku: string;
  size: string;
  colour: string;
  image?: string;
  unitPrice: number;
  mrp: number;
  quantity: number;
  lineTotal: number;
  available: number;
  lowStockThreshold: number;
  inStock: boolean;
};

type QuoteUnavailable = { productId: string; variantId: string; quantity: number; reason: string };

type Quote = {
  lines: QuoteLine[];
  unavailable: QuoteUnavailable[];
  subtotal: number;
  discount: number;
  shippingCharge: number;
  total: number;
  couponCode?: string;
  couponError?: string;
  couponMessage?: string;
  freeShippingThreshold: number;
  allInStock: boolean;
};

export default function CartPage() {
  const { items, updateQuantity, removeItem, clearCart, ready } = useCart();
  const { config } = useSite();
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");

  const cartInput = useMemo(
    () =>
      items.map((item) => ({
        productId: item.productId as Id<"products">,
        variantId: item.variantId as Id<"productVariants">,
        quantity: item.quantity,
      })),
    [items],
  );

  const quote = useQuery(
    api.orders.quote,
    cartInput.length > 0 ? { items: cartInput, couponCode: appliedCoupon || undefined } : "skip",
  ) as Quote | undefined;

  const threshold = quote?.freeShippingThreshold ?? config?.freeShippingThreshold ?? 0;
  const subtotal = quote?.subtotal ?? 0;
  const remaining = Math.max(0, threshold - subtotal);
  const progress = threshold > 0 ? Math.min(100, Math.round((subtotal / threshold) * 100)) : 0;

  const applyCoupon = (event: React.FormEvent) => {
    event.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      toast.error("Enter a coupon code first.");
      return;
    }
    setAppliedCoupon(code);
    setCouponInput(code);
  };

  const lineFor = (variantId: string) => quote?.lines.find((line) => line.variantId === variantId);
  const blocking = Boolean(
    quote && (quote.unavailable.length > 0 || quote.lines.some((line) => !line.inStock) || quote.lines.length === 0),
  );

  if (!ready) {
    return (
      <div className="container-page py-12">
        <Skeleton className="h-10 w-56" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[1.4fr_0.6fr]">
          <div className="space-y-4">
            {Array.from({ length: 2 }).map((_, i) => (
              <Skeleton key={i} className="h-32 w-full rounded-brand" />
            ))}
          </div>
          <Skeleton className="h-72 w-full rounded-brand" />
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="container-page py-16 sm:py-24">
        <EmptyState
          icon={<ShoppingBag className="h-7 w-7" />}
          title="Your bag is empty"
          description="Fill it with comfy, colourful picks your little one will love — from everyday denim to party-ready co-ord sets."
          action={
            <Button asChild variant="plum" size="lg">
              <Link href="/shop">
                Start shopping <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div>
      <div className="container-page py-8 sm:py-12">
        <CheckoutProgress current={0} />
        <nav className="flex items-center gap-1.5 text-xs font-semibold text-muted" aria-label="Breadcrumb">
          <Link href="/" className="hover:text-fg">Home</Link>
          <span>/</span>
          <span className="text-fg">Shopping bag</span>
        </nav>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow text-link">Almost there</p>
            <h1 className="mt-1.5 font-display text-4xl font-medium leading-[1.05] tracking-tight text-fg sm:text-5xl"><SewnText text="Your shopping bag" stitched /></h1>
          </div>
          <button type="button" onClick={() => { clearCart(); setAppliedCoupon(""); toast.info("Shopping bag cleared"); }} className="text-xs font-semibold text-muted underline-offset-2 hover:text-crimson hover:underline">
            Clear bag
          </button>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1.45fr_0.55fr] lg:gap-10">
          <div>
            {threshold > 0 && (
              <div className="mb-5 rounded-brand border border-border bg-card p-4">
                <p className="flex items-center gap-2 text-sm font-semibold text-fg">
                  <Truck className="h-4 w-4 text-link" />
                  {remaining > 0 ? (
                    <>You’re <span className="font-semibold text-link">{formatINR(remaining)}</span> away from free shipping.</>
                  ) : (
                    <>Yay! You’ve unlocked free shipping on this order.</>
                  )}
                </p>
                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-fg/10">
                  <div className="h-full rounded-full bg-plum transition-all duration-500" style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}

            {quote?.unavailable && quote.unavailable.length > 0 ? (
              <div className="mb-5 rounded-brand border border-crimson/30 bg-crimson/8 p-4">
                <p className="text-sm font-semibold text-crimson">Some items in your bag are no longer available</p>
                <ul className="mt-2 space-y-2">
                  {quote.unavailable.map((item) => (
                    <li key={item.variantId} className="flex flex-wrap items-center justify-between gap-2 text-xs text-fg">
                      <span>{item.reason}</span>
                      <button type="button" onClick={() => removeItem(item.variantId)} className="font-semibold text-crimson underline">
                        Remove item
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <ul className="space-y-4">
              {items.map((item) => {
                const line = lineFor(item.variantId);
                const unavailable = quote?.unavailable.some((u) => u.variantId === item.variantId);
                if (unavailable) return null;
                const unitPrice = line?.unitPrice ?? item.unitPrice;
                const limit = Math.min(10, line?.available ?? item.maxQuantity ?? 10);
                const overStock = line && !line.inStock;
                return (
                  <li key={item.variantId} className="rounded-brand border border-border bg-card p-4 shadow-sm sm:p-5">
                    <div className="flex gap-4">
                      <Link href={`/product/${item.slug}`} className="h-32 w-24 shrink-0 overflow-hidden rounded-brand bg-fg/5 sm:h-36 sm:w-28">
                        {item.image ? <img src={item.image} alt={item.productName} className="h-full w-full object-cover" /> : null}
                      </Link>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <Link href={`/product/${item.slug}`} className="font-display text-lg font-medium leading-snug text-fg hover:text-link sm:text-xl">
                              {item.productName}
                            </Link>
                            <p className="mt-1 text-sm text-muted">
                              Size {item.size} · {item.colour}
                            </p>
                            {line ? <p className="mt-1 text-xs font-semibold text-muted">SKU {line.sku}</p> : null}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(item.variantId)}
                            className="shrink-0 rounded-full p-2 text-muted transition hover:bg-crimson/10 hover:text-crimson"
                            aria-label={`Remove ${item.productName}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        {overStock ? (
                          <p className="mt-2 inline-flex w-fit items-center gap-1 rounded-full bg-crimson/10 px-2.5 py-1 text-xs font-semibold text-crimson">
                            Only {line?.available ?? 0} left — please reduce quantity
                          </p>
                        ) : line && line.available <= (line.lowStockThreshold || 5) ? (
                          <p className="mt-2 text-xs font-semibold text-amber-700">Only {line.available} left in this size</p>
                        ) : null}

                        <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-4">
                          <div className="inline-flex items-center rounded-full border border-border bg-bg">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                              disabled={item.quantity <= 1}
                              className="flex h-9 w-9 items-center justify-center rounded-full text-fg transition hover:bg-fg/5 disabled:opacity-40"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-8 text-center text-sm font-semibold">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                              disabled={item.quantity >= limit}
                              className="flex h-9 w-9 items-center justify-center rounded-full text-fg transition hover:bg-fg/5 disabled:opacity-40"
                              aria-label="Increase quantity"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <div className="text-right">
                            <p className="font-display text-xl font-medium text-fg">{formatINR(unitPrice * item.quantity)}</p>
                            {line && line.mrp > unitPrice ? (
                              <p className="text-xs text-muted">
                                <span className="line-through">{formatINR(line.mrp * item.quantity)}</span>{" "}
                                <span className="font-semibold text-crimson">Save {formatINR((line.mrp - unitPrice) * item.quantity)}</span>
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <Button asChild variant="ghost" size="sm" className="mt-5">
              <Link href="/shop">← Continue shopping</Link>
            </Button>
          </div>

          {/* Summary */}
          <aside className="lg:sticky lg:top-36 lg:self-start">
            <div className="rounded-brand border border-border bg-card p-5 shadow-soft sm:p-6">
              <h2 className="font-display text-2xl font-medium text-fg">Order summary</h2>

              {!quote ? (
                <div className="mt-4 space-y-3">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
              ) : (
                <>
                  <div className="mt-4">
                    {appliedCoupon && quote.couponCode ? (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-600/30 bg-emerald-600/10 px-3 py-2.5">
                        <span className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
                          <Tag className="h-3.5 w-3.5" /> {quote.couponCode} applied
                        </span>
                        <button
                          type="button"
                          onClick={() => { setAppliedCoupon(""); setCouponInput(""); }}
                          className="rounded-full p-1 text-emerald-700 hover:bg-emerald-600/10"
                          aria-label="Remove coupon"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={applyCoupon}>
                        <div className="flex gap-2">
                          <Input
                            value={couponInput}
                            onChange={(event) => setCouponInput(event.target.value.toUpperCase())}
                            placeholder="Coupon code"
                            className="h-10 uppercase"
                            aria-label="Coupon code"
                          />
                          <Button type="submit" variant="outline" size="sm" className="h-10 shrink-0">
                            Apply
                          </Button>
                        </div>
                        {quote.couponError ? <p className="mt-1.5 text-xs font-semibold text-crimson">{quote.couponError}</p> : null}
                        {!appliedCoupon ? <p className="mt-1.5 text-xs text-muted">Try <button type="button" className="font-semibold text-link underline" onClick={() => { setAppliedCoupon("WELCOME10"); setCouponInput("WELCOME10"); }}>WELCOME10</button> for 10% off.</p> : null}
                      </form>
                    )}
                  </div>

                  <dl className="mt-5 space-y-2.5 border-t border-border pt-5 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-muted">Subtotal</dt>
                      <dd className="font-semibold text-fg">{formatINR(quote.subtotal)}</dd>
                    </div>
                    {quote.discount > 0 ? (
                      <div className="flex justify-between text-emerald-700">
                        <dt>Coupon discount</dt>
                        <dd className="font-semibold">− {formatINR(quote.discount)}</dd>
                      </div>
                    ) : null}
                    <div className="flex justify-between">
                      <dt className="text-muted">Shipping</dt>
                      <dd className="font-semibold text-fg">{quote.shippingCharge === 0 ? <span className="text-emerald-700">Free</span> : formatINR(quote.shippingCharge)}</dd>
                    </div>
                    <div className="flex items-baseline justify-between border-t border-border pt-3.5">
                      <dt className="font-display text-lg font-medium text-fg">Total</dt>
                      <dd className="font-display text-2xl font-medium text-fg">{formatINR(quote.total)}</dd>
                    </div>
                  </dl>

                  {blocking ? (
                    <p className="mt-4 rounded-xl bg-amber-500/15 px-3 py-2.5 text-xs font-semibold text-amber-800">
                      Please resolve the stock issues above before checking out.
                    </p>
                  ) : null}

                  <Button asChild variant="plum" size="lg" className="mt-5 w-full" aria-disabled={blocking}>
                    {blocking ? (
                      <span className="pointer-events-none opacity-60">Resolve items to continue</span>
                    ) : (
                      <Link href="/checkout/details">
                        Proceed to checkout <ArrowRight className="h-4 w-4" />
                      </Link>
                    )}
                  </Button>
                  <p className="mt-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-muted">
                    <ShieldCheck className="h-3.5 w-3.5 text-link" /> Secure checkout · UPI, Cards, COD
                  </p>
                </>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
