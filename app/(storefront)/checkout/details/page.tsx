"use client";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { CheckoutProgress } from "@/components/checkout/checkout-progress";
import { useCart } from "@/components/cart-provider";
import { Badge, Button, EmptyState, Input, Skeleton, Textarea } from "@/components/ui";
import { formatINR } from "@/lib/utils";
import {
  loadCheckoutState,
  newIdempotencyKey,
  saveCheckoutState,
  type CheckoutDetails,
} from "@/lib/checkout-store";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "convex/react";
import { ArrowLeft, ArrowRight, Lock, ShieldCheck, ShoppingBag, Tag, Truck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

const schema = z.object({
  customerName: z.string().trim().min(2, "Please enter your full name").max(80, "Name is too long"),
  customerEmail: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
  customerPhone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
  line1: z.string().trim().min(5, "Enter house / flat no., building and street"),
  line2: z.string().trim().max(120, "Address line is too long").optional(),
  landmark: z.string().trim().max(100, "Landmark is too long").optional(),
  city: z.string().trim().min(2, "Enter your city"),
  state: z.string().trim().min(2, "Enter your state"),
  pincode: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit PIN code"),
  customerNote: z.string().trim().max(500, "Note must be under 500 characters").optional(),
});

type FormValues = z.infer<typeof schema>;

type QuoteLine = {
  productId: string;
  variantId: string;
  name: string;
  size: string;
  colour: string;
  image?: string;
  quantity: number;
  lineTotal: number;
};

type Quote = {
  lines: QuoteLine[];
  unavailable: { variantId: string; reason: string }[];
  subtotal: number;
  discount: number;
  shippingCharge: number;
  total: number;
  couponCode?: string;
  couponError?: string;
  allInStock: boolean;
};

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-xs font-semibold text-crimson">{message}</p>;
}

export default function CheckoutDetailsPage() {
  const router = useRouter();
  const { items, ready, removeItem } = useCart();
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [hydrated, setHydrated] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: {
      customerName: "",
      customerEmail: "",
      customerPhone: "",
      line1: "",
      line2: "",
      landmark: "",
      city: "",
      state: "",
      pincode: "",
      customerNote: "",
    },
  });

  useEffect(() => {
    const stored = loadCheckoutState();
    if (stored.details) {
      const d = stored.details;
      reset({
        customerName: d.customerName ?? "",
        customerEmail: d.customerEmail ?? "",
        customerPhone: d.customerPhone ?? "",
        line1: d.line1 ?? "",
        line2: d.line2 ?? "",
        landmark: d.landmark ?? "",
        city: d.city ?? "",
        state: d.state ?? "",
        pincode: d.pincode ?? "",
        customerNote: d.customerNote ?? "",
      });
    }
    if (stored.couponCode) {
      setAppliedCoupon(stored.couponCode);
      setCouponInput(stored.couponCode);
    }
    setHydrated(true);
  }, [reset]);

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
    ready && cartInput.length > 0 ? { items: cartInput, couponCode: appliedCoupon || undefined } : "skip",
  ) as Quote | undefined;

  const blockingReasons: string[] = [];
  if (quote) {
    if (quote.unavailable.length > 0) blockingReasons.push("Some items are no longer available.");
    if (quote.lines.length === 0) blockingReasons.push("Your bag has no available items.");
    if (quote.lines.some((line) => !quote.allInStock)) blockingReasons.push("Some quantities exceed available stock.");
  }
  const blocked = blockingReasons.length > 0;

  const applyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      toast.error("Enter a coupon code first.");
      return;
    }
    setCouponInput(code);
    setAppliedCoupon(code);
  };

  const onSubmit = handleSubmit((values) => {
    if (blocked) {
      toast.error("Please resolve your bag before continuing.");
      return;
    }
    const stored = loadCheckoutState();
    const details: CheckoutDetails = {
      customerName: values.customerName.trim(),
      customerEmail: values.customerEmail.trim(),
      customerPhone: values.customerPhone.trim(),
      line1: values.line1.trim(),
      line2: values.line2?.trim() ?? "",
      landmark: values.landmark?.trim() ?? "",
      city: values.city.trim(),
      state: values.state.trim(),
      pincode: values.pincode.trim(),
      customerNote: values.customerNote?.trim() ?? "",
    };
    saveCheckoutState({
      details,
      couponCode: quote?.couponCode || undefined,
      idempotencyKey: stored.idempotencyKey || newIdempotencyKey(),
    });
    router.push("/checkout/payment");
  });

  if (!ready || !hydrated) {
    return (
      <div className="container-page py-12">
        <CheckoutProgress current={1} />
        <Skeleton className="h-10 w-56" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[1.4fr_0.6fr]">
          <Skeleton className="h-[520px] w-full rounded-[1.8rem]" />
          <Skeleton className="h-96 w-full rounded-[1.8rem]" />
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="container-page py-16 sm:py-24">
        <CheckoutProgress current={1} />
        <EmptyState
          icon={<ShoppingBag className="h-7 w-7" />}
          title="Nothing to check out yet"
          description="Your bag is empty. Add a few comfy favourites and come back when you’re ready."
          action={
            <Button asChild variant="plum" size="lg">
              <Link href="/shop">Start shopping <ArrowRight className="h-4 w-4" /></Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="container-page py-8 sm:py-12">
      <CheckoutProgress current={1} />
      <nav className="flex items-center gap-1.5 text-xs font-semibold text-muted" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-fg">Home</Link>
        <span>/</span>
        <Link href="/cart" className="hover:text-fg">Bag</Link>
        <span>/</span>
        <span className="text-fg">Details</span>
      </nav>
      <div className="mt-4">
        <p className="eyebrow text-plum">Step 2 of 4</p>
        <h1 className="mt-1.5 font-display text-5xl font-extrabold leading-[0.92] tracking-tight text-fg sm:text-6xl">Delivery details.</h1>
        <p className="mt-3 max-w-xl text-sm text-muted sm:text-base">Tell us where the comfort should land. We’ll save this so you can move straight to payment.</p>
      </div>

      <form onSubmit={onSubmit} noValidate className="mt-8 grid gap-8 lg:grid-cols-[1.4fr_0.6fr] lg:gap-10">
        <div className="space-y-6">
          <section className="rounded-[1.8rem] border border-border bg-card p-5 shadow-sm sm:p-7">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-plum font-display text-sm font-extrabold text-cream">2</span>
              <div>
                <h2 className="font-display text-2xl font-extrabold text-fg">Contact & address</h2>
                <p className="text-xs text-muted">All fields marked * are required.</p>
              </div>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="customerName" className="text-xs font-bold uppercase tracking-wider text-muted">Full name *</label>
                <Input id="customerName" {...register("customerName")} className="mt-1.5" placeholder="e.g. Ananya Raman" autoComplete="name" />
                <FieldError message={errors.customerName?.message} />
              </div>
              <div>
                <label htmlFor="customerEmail" className="text-xs font-bold uppercase tracking-wider text-muted">Email *</label>
                <Input id="customerEmail" type="email" {...register("customerEmail")} className="mt-1.5" placeholder="you@example.com" autoComplete="email" />
                <FieldError message={errors.customerEmail?.message} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="customerPhone" className="text-xs font-bold uppercase tracking-wider text-muted">Mobile number *</label>
                <div className="relative mt-1.5">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted">+91</span>
                  <Input
                    id="customerPhone"
                    {...register("customerPhone")}
                    className="pl-12"
                    placeholder="10-digit mobile number"
                    inputMode="numeric"
                    maxLength={10}
                    autoComplete="tel"
                  />
                </div>
                <FieldError message={errors.customerPhone?.message} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="line1" className="text-xs font-bold uppercase tracking-wider text-muted">Address line 1 *</label>
                <Input id="line1" {...register("line1")} className="mt-1.5" placeholder="House / flat no., building, street" autoComplete="address-line1" />
                <FieldError message={errors.line1?.message} />
              </div>
              <div>
                <label htmlFor="line2" className="text-xs font-bold uppercase tracking-wider text-muted">Address line 2</label>
                <Input id="line2" {...register("line2")} className="mt-1.5" placeholder="Area, locality (optional)" autoComplete="address-line2" />
                <FieldError message={errors.line2?.message} />
              </div>
              <div>
                <label htmlFor="landmark" className="text-xs font-bold uppercase tracking-wider text-muted">Landmark</label>
                <Input id="landmark" {...register("landmark")} className="mt-1.5" placeholder="Near school, temple… (optional)" />
                <FieldError message={errors.landmark?.message} />
              </div>
              <div>
                <label htmlFor="city" className="text-xs font-bold uppercase tracking-wider text-muted">City *</label>
                <Input id="city" {...register("city")} className="mt-1.5" placeholder="e.g. Madurai" autoComplete="address-level2" />
                <FieldError message={errors.city?.message} />
              </div>
              <div>
                <label htmlFor="state" className="text-xs font-bold uppercase tracking-wider text-muted">State *</label>
                <Input id="state" {...register("state")} className="mt-1.5" placeholder="e.g. Tamil Nadu" autoComplete="address-level1" />
                <FieldError message={errors.state?.message} />
              </div>
              <div>
                <label htmlFor="pincode" className="text-xs font-bold uppercase tracking-wider text-muted">PIN code *</label>
                <Input id="pincode" {...register("pincode")} className="mt-1.5" placeholder="6-digit PIN code" inputMode="numeric" maxLength={6} autoComplete="postal-code" />
                <FieldError message={errors.pincode?.message} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="customerNote" className="text-xs font-bold uppercase tracking-wider text-muted">Delivery note (optional)</label>
                <Textarea id="customerNote" {...register("customerNote")} className="mt-1.5 min-h-20" placeholder="Gift message, delivery instruction or landmark…" rows={3} />
                <FieldError message={errors.customerNote?.message} />
              </div>
            </div>
          </section>

          <Button asChild variant="ghost" size="sm">
            <Link href="/cart"><ArrowLeft className="h-4 w-4" /> Back to bag</Link>
          </Button>
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="rounded-[1.8rem] border border-border bg-card p-5 shadow-soft sm:p-6">
            <h2 className="font-display text-2xl font-extrabold text-fg">Order summary</h2>

            {!quote ? (
              <div className="mt-4 space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full rounded-xl" />
                ))}
              </div>
            ) : (
              <>
                <ul className="mt-4 max-h-64 space-y-3 overflow-y-auto pr-1">
                  {quote.lines.map((line) => (
                    <li key={line.variantId} className="flex gap-3">
                      <div className="relative h-16 w-13 shrink-0 overflow-hidden rounded-xl bg-fg/5" style={{ width: 52 }}>
                        {line.image ? <img src={line.image} alt={line.name} className="h-full w-full object-cover" /> : null}
                        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-fg px-1 text-[10px] font-bold text-bg">{line.quantity}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-xs font-bold leading-snug text-fg">{line.name}</p>
                        <p className="mt-0.5 text-[11px] text-muted">Size {line.size} · {line.colour}</p>
                      </div>
                      <span className="shrink-0 text-xs font-bold text-fg">{formatINR(line.lineTotal)}</span>
                    </li>
                  ))}
                  {quote.unavailable.map((item) => (
                    <li key={item.variantId} className="flex items-center justify-between gap-2 rounded-xl border border-crimson/30 bg-crimson/8 p-2.5 text-[11px] font-semibold text-crimson">
                      <span>{item.reason}</span>
                      <button type="button" onClick={() => removeItem(item.variantId)} className="shrink-0 underline">Remove</button>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 border-t border-border pt-4">
                  {appliedCoupon && quote.couponCode ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-600/30 bg-emerald-600/10 px-3 py-2 text-xs font-bold text-emerald-700">
                      <span className="flex items-center gap-1.5"><Badge variant="success">{quote.couponCode}</Badge> Coupon applied</span>
                      <button type="button" onClick={() => { setAppliedCoupon(""); setCouponInput(""); }} className="text-[11px] underline">Remove</button>
                    </div>
                  ) : (
                    <div>
                      <div className="flex gap-2">
                        <Input
                          value={couponInput}
                          onChange={(event) => setCouponInput(event.target.value.toUpperCase())}
                          placeholder="Coupon code"
                          className="h-10 uppercase"
                          aria-label="Coupon code"
                        />
                        <Button type="button" variant="outline" size="sm" className="h-10 shrink-0" onClick={applyCoupon}>
                          <Tag className="h-3.5 w-3.5" /> Apply
                        </Button>
                      </div>
                      {quote.couponError ? <p className="mt-1.5 text-xs font-semibold text-crimson">{quote.couponError}</p> : null}
                      {!appliedCoupon ? (
                        <p className="mt-1.5 text-xs text-muted">
                          Try{" "}
                          <button type="button" className="font-bold text-plum underline" onClick={() => { setCouponInput("WELCOME10"); setAppliedCoupon("WELCOME10"); }}>
                            WELCOME10
                          </button>{" "}
                          for 10% off.
                        </p>
                      ) : null}
                    </div>
                  )}
                </div>

                <dl className="mt-4 space-y-2.5 border-t border-border pt-4 text-sm">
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
                  <div className="flex items-baseline justify-between border-t border-border pt-3">
                    <dt className="font-display text-lg font-extrabold text-fg">Total</dt>
                    <dd className="font-display text-2xl font-extrabold text-fg">{formatINR(quote.total)}</dd>
                  </div>
                </dl>

                {blocked && (
                  <div className="mt-4 rounded-xl bg-crimson/10 px-3 py-2.5 text-xs font-semibold text-crimson">
                    {blockingReasons.map((reason) => (
                      <p key={reason}>{reason}</p>
                    ))}
                  </div>
                )}

                <Button type="submit" variant="plum" size="lg" className="mt-5 w-full" disabled={blocked}>
                  Continue to payment <ArrowRight className="h-4 w-4" />
                </Button>
                <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-muted">
                  <Lock className="h-3.5 w-3.5 text-plum" /> Your details are safe and encrypted
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-4 text-[10px] font-bold uppercase tracking-wide text-muted">
                  <span className="flex items-center justify-center gap-1"><ShieldCheck className="h-3.5 w-3.5 text-plum" /> Secure</span>
                  <span className="flex items-center justify-center gap-1"><Truck className="h-3.5 w-3.5 text-plum" /> Fast dispatch</span>
                </div>
              </>
            )}
          </div>
        </aside>
      </form>
    </div>
  );
}
