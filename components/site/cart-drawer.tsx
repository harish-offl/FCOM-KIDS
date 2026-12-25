"use client";

import { useCart } from "@/components/cart-provider";
import { useSite } from "@/components/site-provider";
import { Button, Dialog, DialogTitle, SheetContent } from "@/components/ui";
import { formatINR } from "@/lib/utils";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import Link from "next/link";

export function CartDrawer() {
  const { items, count, subtotal, drawerOpen, setDrawerOpen, updateQuantity, removeItem } = useCart();
  const { config } = useSite();
  const threshold = config?.freeShippingThreshold ?? 0;
  const remaining = Math.max(0, threshold - subtotal);
  const progress = threshold > 0 ? Math.min(100, Math.round((subtotal / threshold) * 100)) : 0;

  return (
    <Dialog open={drawerOpen} onOpenChange={setDrawerOpen}>
      <SheetContent side="right" className="w-full max-w-md p-0">
        <DialogTitle className="sr-only">Shopping bag</DialogTitle>
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <p className="eyebrow text-plum">Your bag</p>
            <h2 className="font-display text-2xl font-extrabold text-fg">
              {count > 0 ? `${count} ${count === 1 ? "item" : "items"}` : "Shopping bag"}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="rounded-full bg-fg/5 p-2 text-fg transition hover:bg-fg/10"
            aria-label="Close cart"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {items.length > 0 && threshold > 0 && (
          <div className="border-b border-border bg-card/70 px-5 py-3.5">
            <p className="text-xs font-semibold text-fg">
              {remaining > 0 ? (
                <>
                  Add <span className="text-plum">{formatINR(remaining)}</span> more for free shipping
                </>
              ) : (
                <span className="text-emerald-700">You’ve unlocked free shipping!</span>
              )}
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-fg/10">
              <div className="h-full rounded-full bg-gradient-to-r from-plum to-sunshine transition-all duration-500" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full min-h-[320px] flex-col items-center justify-center text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-plum/10 text-plum">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <h3 className="font-display text-xl font-bold text-fg">Your bag is feeling light</h3>
              <p className="mt-1.5 max-w-xs text-sm text-muted">
                Let’s fix that with something comfy, colourful and made for play.
              </p>
              <Button asChild variant="plum" className="mt-5" onClick={() => setDrawerOpen(false)}>
                <Link href="/shop">Start shopping</Link>
              </Button>
            </div>
          ) : (
            <ul className="space-y-4">
              {items.map((item) => (
                <li key={item.variantId} className="flex gap-3.5 rounded-2xl border border-border bg-card p-3">
                  <Link
                    href={`/product/${item.slug}`}
                    onClick={() => setDrawerOpen(false)}
                    className="h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-fg/5"
                  >
                    {item.image ? (
                      <img src={item.image} alt={item.productName} className="h-full w-full object-cover" />
                    ) : null}
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/product/${item.slug}`}
                        onClick={() => setDrawerOpen(false)}
                        className="line-clamp-2 text-sm font-semibold leading-snug text-fg hover:text-plum"
                      >
                        {item.productName}
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeItem(item.variantId)}
                        className="shrink-0 rounded-full p-1 text-muted transition hover:bg-crimson/10 hover:text-crimson"
                        aria-label={`Remove ${item.productName}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-0.5 text-xs text-muted">
                      {item.size} · {item.colour}
                    </p>
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-full border border-border bg-bg">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                          className="flex h-8 w-8 items-center justify-center rounded-full text-fg transition hover:bg-fg/5 disabled:opacity-40"
                          disabled={item.quantity <= 1}
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-7 text-center text-xs font-bold">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                          className="flex h-8 w-8 items-center justify-center rounded-full text-fg transition hover:bg-fg/5 disabled:opacity-40"
                          disabled={item.quantity >= Math.min(10, item.maxQuantity ?? 10)}
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-bold text-fg">{formatINR(item.unitPrice * item.quantity)}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-border bg-card px-5 py-4">
            <div className="mb-1.5 flex items-center justify-between text-sm">
              <span className="text-muted">Subtotal</span>
              <span className="font-display text-xl font-extrabold text-fg">{formatINR(subtotal)}</span>
            </div>
            <p className="text-xs text-muted">Shipping, coupons and taxes are calculated at checkout.</p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <Button asChild variant="outline" onClick={() => setDrawerOpen(false)}>
                <Link href="/cart">View bag</Link>
              </Button>
              <Button asChild variant="plum" onClick={() => setDrawerOpen(false)}>
                <Link href="/checkout/details">
                  Checkout <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Dialog>
  );
}
