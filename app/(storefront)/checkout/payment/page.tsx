"use client";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { CheckoutProgress } from "@/components/checkout/checkout-progress";
import { useCart } from "@/components/cart-provider";
import { Badge, Button, Checkbox, EmptyState, Input, Skeleton } from "@/components/ui";
import { cn, formatINR } from "@/lib/utils";
import {
  clearCheckoutState,
  loadCheckoutState,
  newIdempotencyKey,
  saveCheckoutState,
  saveOrderToken,
  type CheckoutDetails,
  type CheckoutPaymentMethod,
} from "@/lib/checkout-store";
import { useAction, useMutation, useQuery } from "convex/react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  CreditCard,
  FileText,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
  Trash2,
  Truck,
  UploadCloud,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

type QuoteLine = {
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
  allInStock: boolean;
};

type PaymentConfig = {
  codEnabled: boolean;
  codMaxAmount?: number;
  codInstructions?: string;
  upiEnabled: boolean;
  upiId: string;
  upiPayeeName: string;
  upiInstructions?: string;
  upiQrImageUrl?: string;
  upiQrImageAlt?: string;
  razorpayEnabled: boolean;
  razorpayKeyId: string;
  razorpayInstructions?: string;
  razorpaySecretConfigured: boolean;
};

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

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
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

function buildUpiUri(upiId: string, payeeName: string, amount: number, note: string) {
  const params = new URLSearchParams();
  params.set("pa", upiId);
  params.set("pn", payeeName || "FCOM Kids");
  params.set("am", amount.toFixed(2));
  params.set("cu", "INR");
  params.set("tn", note);
  return `upi://pay?${params.toString()}`;
}

export default function CheckoutPaymentPage() {
  const router = useRouter();
  const { items, ready, clearCart } = useCart();

  const [hydrated, setHydrated] = useState(false);
  const [details, setDetails] = useState<CheckoutDetails | undefined>(undefined);
  const [couponCode, setCouponCode] = useState<string | undefined>(undefined);
  const [method, setMethod] = useState<CheckoutPaymentMethod>("upi");
  const [upiReference, setUpiReference] = useState("");
  const [upiError, setUpiError] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrError, setQrError] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const idempotencyRef = useRef<string | null>(null);

  const createOrder = useMutation(api.orders.createOrder);
  const generateProofUrl = useMutation(api.files.generateProofUploadUrl);
  const createRazorpayOrderAction = useAction(api.paymentsNode.createRazorpayOrder);
  const verifyRazorpayAction = useAction(api.paymentsNode.verifyRazorpayPayment);

  useEffect(() => {
    const stored = loadCheckoutState();
    if (!stored.details) {
      router.replace("/checkout/details");
      return;
    }
    setDetails(stored.details);
    setCouponCode(stored.couponCode);
    if (stored.method) setMethod(stored.method);
    idempotencyRef.current = stored.idempotencyKey || null;
    setHydrated(true);
  }, [router]);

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
    ready && hydrated && cartInput.length > 0
      ? { items: cartInput, couponCode: couponCode || undefined }
      : "skip",
  ) as Quote | undefined;

  const paymentConfig = useQuery(api.content.getPaymentConfig, {}) as PaymentConfig | undefined;

  const total = quote?.total ?? 0;
  const codAllowed = Boolean(
    paymentConfig?.codEnabled && !(paymentConfig.codMaxAmount != null && total > paymentConfig.codMaxAmount),
  );
  const upiAllowed = Boolean(paymentConfig?.upiEnabled && paymentConfig.upiId);
  const razorpayAllowed = Boolean(
    paymentConfig?.razorpayEnabled && paymentConfig.razorpayKeyId && paymentConfig.razorpaySecretConfigured,
  );

  useEffect(() => {
    if (!paymentConfig || !hydrated) return;
    const allowed: CheckoutPaymentMethod[] = [];
    if (upiAllowed) allowed.push("upi");
    if (codAllowed) allowed.push("cod");
    if (razorpayAllowed) allowed.push("razorpay");
    if (allowed.length > 0 && !allowed.includes(method)) {
      setMethod(allowed[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentConfig, hydrated, codAllowed, upiAllowed, razorpayAllowed]);

  useEffect(() => {
    if (!proofFile) {
      setProofPreview(null);
      return;
    }
    if (proofFile.type.startsWith("image/")) {
      const url = URL.createObjectURL(proofFile);
      setProofPreview(url);
      return () => URL.revokeObjectURL(url);
    }
    setProofPreview(null);
  }, [proofFile]);

  const upiUri = useMemo(() => {
    if (!paymentConfig?.upiId || total <= 0) return "";
    const name = details?.customerName?.trim();
    return buildUpiUri(
      paymentConfig.upiId,
      paymentConfig.upiPayeeName || "FCOM Kids",
      total,
      name ? `FCOM Order ${name}` : "FCOM Order",
    );
  }, [paymentConfig?.upiId, paymentConfig?.upiPayeeName, total, details?.customerName]);

  useEffect(() => {
    let cancelled = false;
    if (!upiUri) {
      setQrDataUrl(null);
      setQrError(false);
      return;
    }
    import("qrcode")
      .then((mod) => {
        const QR = mod.default ?? mod;
        return QR.toDataURL(upiUri, { width: 360, margin: 1, errorCorrectionLevel: "M" });
      })
      .then((url) => {
        if (!cancelled) {
          setQrDataUrl(url);
          setQrError(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrDataUrl(null);
          setQrError(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [upiUri]);

  const blockingReasons: string[] = [];
  if (quote) {
    if (quote.unavailable.length > 0) blockingReasons.push("Some items are no longer available.");
    if (quote.lines.length === 0) blockingReasons.push("Your bag has no available items.");
    if (!quote.allInStock) blockingReasons.push("Some quantities exceed available stock.");
  }
  const blocked = blockingReasons.length > 0;

  const handleProof = (file: File | null) => {
    if (!file) {
      setProofFile(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Payment proof must be under 5 MB.");
      return;
    }
    const okType = file.type.startsWith("image/") || file.type === "application/pdf";
    if (!okType) {
      toast.error("Payment proof must be an image or PDF.");
      return;
    }
    setProofFile(file);
  };

  const chooseMethod = (value: CheckoutPaymentMethod) => {
    setMethod(value);
    saveCheckoutState({ method: value });
  };

  const goToSuccess = (orderId: string, orderNumber: string, accessToken: string) => {
    saveOrderToken(orderId, accessToken);
    saveOrderToken(orderNumber, accessToken);
    clearCart();
    clearCheckoutState();
    router.push(`/checkout/success/${orderId}?token=${accessToken}`);
  };

  const handleSubmit = async () => {
    if (submitting || !details || !quote || !paymentConfig) return;
    if (blocked) {
      toast.error("Please resolve your bag before placing the order.");
      return;
    }
    const allowed: CheckoutPaymentMethod[] = [];
    if (upiAllowed) allowed.push("upi");
    if (codAllowed) allowed.push("cod");
    if (razorpayAllowed) allowed.push("razorpay");
    if (!allowed.includes(method)) {
      toast.error("Please choose an available payment method.");
      return;
    }
    if (method === "upi") {
      const ref = upiReference.trim().toUpperCase();
      if (!/^[A-Za-z0-9]{6,30}$/.test(ref)) {
        setUpiError("Enter the UPI transaction / UTR reference number (6–30 letters or digits).");
        toast.error("Please enter a valid UPI reference number.");
        return;
      }
      if (!proofFile) {
        toast.error("Please upload a payment screenshot.");
        return;
      }
    }
    setUpiError("");
    if (!acceptTerms) {
      toast.error("Please accept the terms and privacy policy to place your order.");
      return;
    }

    if (!idempotencyRef.current) {
      idempotencyRef.current = newIdempotencyKey();
      saveCheckoutState({ idempotencyKey: idempotencyRef.current });
    }

    setSubmitting(true);
    try {
      let paymentProofStorageId: Id<"_storage"> | undefined;
      if (method === "upi" && proofFile) {
        const postUrl = await generateProofUrl({});
        const res = await fetch(postUrl, {
          method: "POST",
          headers: { "Content-Type": proofFile.type || "application/octet-stream" },
          body: proofFile,
        });
        if (!res.ok) throw new Error("Could not upload payment proof. Please try again.");
        const json = (await res.json()) as { storageId?: string };
        if (!json.storageId) throw new Error("Payment proof upload did not return an id.");
        paymentProofStorageId = json.storageId as Id<"_storage">;
      }

      const result = await createOrder({
        customerName: details.customerName,
        customerEmail: details.customerEmail,
        customerPhone: details.customerPhone,
        shippingAddress: {
          line1: details.line1,
          line2: details.line2 || undefined,
          landmark: details.landmark || undefined,
          city: details.city,
          state: details.state,
          pincode: details.pincode,
        },
        items: cartInput,
        couponCode: quote.couponCode || undefined,
        paymentMethod: method,
        idempotencyKey: idempotencyRef.current,
        customerNote: details.customerNote || undefined,
        upiReference: method === "upi" ? upiReference.trim().toUpperCase() : undefined,
        paymentProofStorageId,
      });

      idempotencyRef.current = null;

      if (method !== "razorpay") {
        toast.success(
          method === "upi"
            ? "Order placed! We’ll verify your UPI payment shortly."
            : "Order placed successfully!",
        );
        goToSuccess(result.orderId, result.orderNumber, result.accessToken);
        return;
      }

      let payload: RazorpayOrderPayload;
      try {
        payload = await createRazorpayOrderAction({ orderId: result.orderId as Id<"orders"> });
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not start Razorpay payment. Open your order for next steps.");
        goToSuccess(result.orderId, result.orderNumber, result.accessToken);
        return;
      }
      const scriptOk = await loadRazorpayScript();
      if (!scriptOk || !window.Razorpay) {
        toast.error("Could not load Razorpay checkout. Your order is saved — open it for next steps.");
        goToSuccess(result.orderId, result.orderNumber, result.accessToken);
        return;
      }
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
        modal: {
          ondismiss: () => {
            toast.info("Payment window closed. Your order is saved — payment is still pending.");
            goToSuccess(result.orderId, result.orderNumber, result.accessToken);
          },
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            await verifyRazorpayAction({
              orderId: result.orderId as Id<"orders">,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            toast.success("Payment verified! Your order is confirmed.");
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "Payment verification failed. Please contact support.");
          } finally {
            goToSuccess(result.orderId, result.orderNumber, result.accessToken);
          }
        },
      });
      checkout.open();
      setSubmitting(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not place order. Please try again.");
      setSubmitting(false);
    }
  };

  if (!ready || !hydrated) {
    return (
      <div className="container-page py-12">
        <CheckoutProgress current={2} />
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
        <CheckoutProgress current={2} />
        <EmptyState
          icon={<Smartphone className="h-7 w-7" />}
          title="Your bag is empty"
          description="Add a few comfy favourites before heading to payment."
          action={
            <Button asChild variant="plum" size="lg">
              <Link href="/shop">Start shopping <ArrowRight className="h-4 w-4" /></Link>
            </Button>
          }
        />
      </div>
    );
  }

  const anyMethodAvailable = codAllowed || upiAllowed || razorpayAllowed;
  const methodDisabledReason = (value: CheckoutPaymentMethod) => {
    if (value === "cod") {
      if (!paymentConfig?.codEnabled) return "Cash on Delivery is currently unavailable.";
      if (paymentConfig.codMaxAmount != null && total > paymentConfig.codMaxAmount)
        return `COD is available for orders up to ${formatINR(paymentConfig.codMaxAmount)}.`;
      return "";
    }
    if (value === "upi") return upiAllowed ? "" : "UPI payment is currently unavailable.";
    if (value === "razorpay") {
      if (!paymentConfig?.razorpayEnabled) return "Razorpay is currently disabled.";
      if (!paymentConfig.razorpayKeyId || !paymentConfig.razorpaySecretConfigured)
        return "Razorpay is not fully configured yet.";
      return "";
    }
    return "";
  };

  const submitLabel =
    method === "razorpay"
      ? "Place order & pay"
      : method === "upi"
        ? "Submit payment proof"
        : "Place order";

  return (
    <div className="container-page py-8 sm:py-12">
      <CheckoutProgress current={2} />
      <nav className="flex items-center gap-1.5 text-xs font-semibold text-muted" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-fg">Home</Link>
        <span>/</span>
        <Link href="/cart" className="hover:text-fg">Bag</Link>
        <span>/</span>
        <Link href="/checkout/details" className="hover:text-fg">Details</Link>
        <span>/</span>
        <span className="text-fg">Payment</span>
      </nav>
      <div className="mt-4">
        <p className="eyebrow text-plum">Step 3 of 4</p>
        <h1 className="mt-1.5 font-display text-5xl font-extrabold leading-[0.92] tracking-tight text-fg sm:text-6xl">Payment.</h1>
        <p className="mt-3 max-w-xl text-sm text-muted sm:text-base">
          Pay securely via UPI, card or cash on delivery. UPI payments are verified by our team before dispatch.
        </p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.4fr_0.6fr] lg:gap-10">
        <div className="space-y-6">
          <section className="rounded-[1.8rem] border border-border bg-card p-5 shadow-sm sm:p-7">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-plum font-display text-sm font-extrabold text-cream">3</span>
              <div>
                <h2 className="font-display text-2xl font-extrabold text-fg">Choose payment method</h2>
                <p className="text-xs text-muted">All payment details are verified securely.</p>
              </div>
            </div>

            {!paymentConfig ? (
              <div className="mt-6 space-y-3">
                <Skeleton className="h-20 w-full rounded-2xl" />
                <Skeleton className="h-20 w-full rounded-2xl" />
              </div>
            ) : !anyMethodAvailable ? (
              <div className="mt-6 rounded-2xl border border-crimson/30 bg-crimson/8 p-4 text-sm font-semibold text-crimson">
                No payment methods are currently available. Please contact the store for assistance.
              </div>
            ) : (
              <div className="mt-6 space-y-3">
                {(
                  [
                    {
                      value: "upi" as CheckoutPaymentMethod,
                      icon: Smartphone,
                      title: "UPI (QR / UPI ID)",
                      subtitle: paymentConfig.upiId
                        ? `Pay to ${paymentConfig.upiId} and upload your payment screenshot`
                        : "UPI ID not configured",
                    },
                    {
                      value: "cod" as CheckoutPaymentMethod,
                      icon: Wallet,
                      title: "Cash on Delivery",
                      subtitle:
                        paymentConfig.codMaxAmount != null
                          ? `Available for orders up to ${formatINR(paymentConfig.codMaxAmount)}`
                          : "Pay in cash when your order arrives",
                    },
                    {
                      value: "razorpay" as CheckoutPaymentMethod,
                      icon: CreditCard,
                      title: "Razorpay",
                      subtitle: "UPI, cards, netbanking & wallets — verified instantly",
                    },
                  ] as const
                ).map((option) => {
                  const reason = methodDisabledReason(option.value);
                  const disabled = Boolean(reason);
                  const active = method === option.value;
                  const Icon = option.icon;
                  return (
                    <div key={option.value}>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => chooseMethod(option.value)}
                        aria-pressed={active}
                        className={cn(
                          "flex w-full items-start gap-3.5 rounded-2xl border p-4 text-left transition",
                          active ? "border-plum bg-plum/8 shadow-sm" : "border-border bg-bg hover:border-plum/50",
                          disabled && "cursor-not-allowed opacity-50 hover:border-border",
                        )}
                      >
                        <span className={cn("mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full", active ? "bg-plum text-cream" : "bg-fg/5 text-fg")}>
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-base font-extrabold text-fg">{option.title}</span>
                            {option.value === "upi" && !disabled ? <Badge variant="success">Recommended</Badge> : null}
                            {option.value === "razorpay" && !disabled ? <Badge variant="success">Instant</Badge> : null}
                            {option.value === "cod" && !disabled ? <Badge variant="outline">Pay at door</Badge> : null}
                          </span>
                          <span className="mt-0.5 block text-xs leading-relaxed text-muted">{reason || option.subtitle}</span>
                        </span>
                        <span className={cn("mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2", active ? "border-plum bg-plum text-cream" : "border-border")}>
                          {active ? <Check className="h-3 w-3" /> : null}
                        </span>
                      </button>

                      {active && option.value === "upi" && (
                        <div className="mt-3 space-y-5 rounded-2xl border border-dashed border-plum/40 bg-plum/5 p-4">
                          <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-start">
                            <div className="mx-auto flex flex-col items-center gap-2 sm:mx-0">
                              {qrDataUrl ? (
                                <img
                                  src={qrDataUrl}
                                  alt="UPI QR code for this order amount"
                                  className="h-44 w-44 rounded-xl border border-border bg-white object-contain p-2"
                                />
                              ) : qrError || !upiUri ? (
                                paymentConfig.upiQrImageUrl ? (
                                  <img
                                    src={paymentConfig.upiQrImageUrl}
                                    alt={paymentConfig.upiQrImageAlt || "FCOM Kids UPI payment QR"}
                                    className="h-44 w-44 rounded-xl border border-border bg-white object-contain p-2"
                                  />
                                ) : (
                                  <div className="flex h-44 w-44 flex-col items-center justify-center rounded-xl border border-border bg-white text-xs text-muted">
                                    <QrCode className="h-7 w-7" /> QR unavailable
                                  </div>
                                )
                              ) : (
                                <Skeleton className="h-44 w-44 rounded-xl" />
                              )}
                              <span className="text-[10px] font-bold uppercase tracking-wide text-muted">
                                Scan with any UPI app
                              </span>
                            </div>
                            <div className="min-w-0">
                              <div className="rounded-xl bg-bg p-3.5">
                                <p className="text-xs font-bold uppercase tracking-wider text-muted">Amount to pay</p>
                                <p className="mt-1 font-display text-3xl font-extrabold text-fg">{formatINR(total)}</p>
                                <p className="mt-2 text-xs font-bold uppercase tracking-wider text-muted">Pay to UPI ID</p>
                                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                                  <span className="break-all font-display text-lg font-extrabold text-fg">{paymentConfig.upiId}</span>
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
                                </div>
                                {paymentConfig.upiPayeeName ? (
                                  <p className="mt-1.5 text-xs text-muted">
                                    Payee: <span className="font-semibold text-fg">{paymentConfig.upiPayeeName}</span>
                                  </p>
                                ) : null}
                              </div>
                              {upiUri ? (
                                <a
                                  href={upiUri}
                                  className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border border-plum/40 bg-card px-4 text-xs font-bold text-plum transition hover:bg-plum/10"
                                >
                                  <Smartphone className="h-4 w-4" /> Open in UPI app
                                </a>
                              ) : null}
                              {paymentConfig.upiInstructions ? (
                                <p className="mt-3 text-xs leading-relaxed text-muted">{paymentConfig.upiInstructions}</p>
                              ) : null}
                            </div>
                          </div>

                          <div>
                            <label htmlFor="upiReference" className="text-xs font-bold uppercase tracking-wider text-muted">
                              UPI transaction / UTR reference *
                            </label>
                            <Input
                              id="upiReference"
                              value={upiReference}
                              onChange={(event) => {
                                setUpiReference(event.target.value.replace(/[^A-Za-z0-9]/g, "").slice(0, 30));
                                setUpiError("");
                              }}
                              className="mt-1.5"
                              placeholder="e.g. 4198XXXXXX12 (6–30 letters / digits)"
                              maxLength={30}
                              autoCapitalize="characters"
                            />
                            {upiError ? (
                              <p className="mt-1 text-xs font-semibold text-crimson">{upiError}</p>
                            ) : (
                              <p className="mt-1.5 text-[11px] text-muted">
                                You’ll find this in your UPI app’s payment details after paying. Each reference can only be submitted once.
                              </p>
                            )}
                          </div>

                          <div>
                            <span className="text-xs font-bold uppercase tracking-wider text-muted">
                              Payment screenshot * (under 5 MB)
                            </span>
                            <label
                              htmlFor="proof"
                              className="mt-2 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-bg px-4 py-5 text-center transition hover:border-plum"
                            >
                              {proofPreview ? (
                                <img src={proofPreview} alt="Payment proof preview" className="max-h-36 rounded-xl object-contain" />
                              ) : proofFile ? (
                                <FileText className="h-8 w-8 text-plum" />
                              ) : (
                                <UploadCloud className="h-7 w-7 text-muted" />
                              )}
                              <span className="text-xs font-semibold text-fg">
                                {proofFile ? proofFile.name : "Tap to upload payment screenshot"}
                              </span>
                              <span className="text-[11px] text-muted">JPG, PNG or PDF · Max 5 MB</span>
                              <input
                                id="proof"
                                type="file"
                                accept="image/*,application/pdf"
                                className="sr-only"
                                onChange={(event) => handleProof(event.target.files?.[0] ?? null)}
                              />
                            </label>
                            {proofFile ? (
                              <button
                                type="button"
                                onClick={() => setProofFile(null)}
                                className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-crimson hover:underline"
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Remove file
                              </button>
                            ) : null}
                            <p className="mt-2 text-[11px] leading-relaxed text-muted">
                              Your order stays pending until our team verifies the payment against our account.
                            </p>
                          </div>
                        </div>
                      )}

                      {active && option.value === "cod" && (
                        <div className="mt-3 rounded-2xl bg-bg p-3.5 text-xs leading-relaxed text-muted">
                          {paymentConfig.codInstructions || "Pay in cash when your order is delivered."}
                        </div>
                      )}

                      {active && option.value === "razorpay" && (
                        <div className="mt-3 rounded-2xl bg-bg p-3.5 text-xs leading-relaxed text-muted">
                          {paymentConfig.razorpayInstructions ||
                            "Razorpay’s secure checkout will open after you place the order. Payments are verified automatically on our server."}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-border bg-bg p-3.5">
              <Checkbox id="acceptTerms" checked={acceptTerms} onCheckedChange={(checked) => setAcceptTerms(checked === true)} />
              <label htmlFor="acceptTerms" className="cursor-pointer text-xs leading-relaxed text-muted">
                I agree to the{" "}
                <Link href="/terms" target="_blank" className="font-bold text-plum underline">Terms of Service</Link>,{" "}
                <Link href="/privacy" target="_blank" className="font-bold text-plum underline">Privacy Policy</Link> and{" "}
                <Link href="/returns" target="_blank" className="font-bold text-plum underline">Returns Policy</Link>.
              </label>
            </div>
          </section>

          <Button asChild variant="ghost" size="sm">
            <Link href="/checkout/details"><ArrowLeft className="h-4 w-4" /> Back to details</Link>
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
                {details ? (
                  <div className="mt-4 rounded-xl bg-bg p-3.5 text-xs">
                    <p className="font-bold text-fg">{details.customerName}</p>
                    <p className="mt-1 text-muted">
                      {details.line1}
                      {details.line2 ? `, ${details.line2}` : ""}, {details.city}, {details.state} — {details.pincode}
                    </p>
                    <p className="mt-1 text-muted">+91 {details.customerPhone} · {details.customerEmail}</p>
                  </div>
                ) : null}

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
                    <li key={item.variantId} className="rounded-xl border border-crimson/30 bg-crimson/8 p-2.5 text-[11px] font-semibold text-crimson">
                      {item.reason}
                    </li>
                  ))}
                </ul>

                <dl className="mt-4 space-y-2.5 border-t border-border pt-4 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-muted">Subtotal</dt>
                    <dd className="font-semibold text-fg">{formatINR(quote.subtotal)}</dd>
                  </div>
                  {quote.discount > 0 ? (
                    <div className="flex justify-between text-emerald-700">
                      <dt>Coupon discount {quote.couponCode ? <Badge variant="success" className="ml-1">{quote.couponCode}</Badge> : null}</dt>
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

                <Button
                  type="button"
                  variant="plum"
                  size="lg"
                  className="mt-5 w-full"
                  loading={submitting}
                  disabled={blocked || !anyMethodAvailable || !paymentConfig || !details}
                  onClick={handleSubmit}
                >
                  {submitting ? "Processing…" : submitLabel}
                  {!submitting && <ArrowRight className="h-4 w-4" />}
                </Button>
                <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-muted">
                  <Lock className="h-3.5 w-3.5 text-plum" /> Secure checkout · Verified totals
                </p>
                <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-4 text-[10px] font-bold uppercase tracking-wide text-muted">
                  <span className="flex items-center justify-center gap-1"><ShieldCheck className="h-3.5 w-3.5 text-plum" /> Secure</span>
                  <span className="flex items-center justify-center gap-1"><Truck className="h-3.5 w-3.5 text-plum" /> Fast dispatch</span>
                  <span className="flex items-center justify-center gap-1"><Check className="h-3.5 w-3.5 text-plum" /> Easy returns</span>
                </div>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
