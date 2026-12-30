"use client";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useCart } from "@/components/cart-provider";
import { Reveal } from "@/components/motion";
import { ProductGrid, type ProductCardData } from "@/components/site/product-card";
import { useSite } from "@/components/site-provider";
import { useWishlist } from "@/components/wishlist-provider";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger, Badge, Button, EmptyState, Input, Skeleton, Textarea } from "@/components/ui";
import { cn, formatDay, formatINR } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import { ArrowLeft, Check, ChevronRight, Heart, Minus, PackageCheck, Plus, RefreshCcw, Ruler, ShieldCheck, ShoppingBag, Sparkles, Star, Truck } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

type Variant = {
  _id: string;
  size: string;
  colour: string;
  sku: string;
  price: number;
  available: number;
  lowStockThreshold: number;
};

type Review = {
  _id: string;
  customerName: string;
  rating: number;
  title?: string;
  body: string;
  createdAt: number;
};

type ProductDetail = {
  _id: Id<"products">;
  name: string;
  slug: string;
  shortDescription?: string;
  image?: string;
  images: string[];
  categoryName: string;
  categorySlug: string;
  price: number;
  mrp: number;
  compareAtPrice?: number;
  discountPercent: number;
  description: string;
  sku: string;
  deliveryInfo?: string;
  fabricCare?: string;
  isNewArrival?: boolean;
  isBestSeller?: boolean;
  soldCount?: number;
  totalAvailable?: number;
  variants: Variant[];
  rating: number;
  reviewCount: number;
  reviews: Review[];
  related: ProductCardData[];
};

function RatingStars({ value, size = "md" }: { value: number; size?: "sm" | "md" | "lg" }) {
  const sizeClass = size === "sm" ? "h-3.5 w-3.5" : size === "lg" ? "h-5 w-5" : "h-4 w-4";
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={cn(sizeClass, n <= Math.round(value) ? "fill-fg text-fg" : "text-fg/20")} />
      ))}
    </span>
  );
}

function ReviewForm({ productId }: { productId: Id<"products"> }) {
  const submitReview = useMutation(api.reviews.submit);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    if (name.trim().length < 2) {
      toast.error("Please enter your name.");
      return;
    }
    if (body.trim().length < 5) {
      toast.error("Please write a few words about the product.");
      return;
    }
    setLoading(true);
    try {
      const result = await submitReview({
        productId,
        customerName: name.trim(),
        customerEmail: email.trim() || undefined,
        rating,
        title: title.trim() || undefined,
        body: body.trim(),
      });
      toast.success(result.message);
      setDone(true);
      setName("");
      setEmail("");
      setTitle("");
      setBody("");
      setRating(5);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not submit review. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="flex h-full flex-col items-center justify-center rounded-brand border border-dashed border-border bg-card/60 p-8 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600">
          <Check className="h-7 w-7" />
        </span>
        <h3 className="mt-4 font-display text-2xl font-medium text-fg">Thank you for sharing!</h3>
        <p className="mt-2 max-w-sm text-sm text-muted">
          Your review has been submitted for moderation. It’ll appear here once our team approves it.
        </p>
        <Button type="button" variant="outline" size="sm" className="mt-4" onClick={() => setDone(false)}>
          Write another review
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-brand border border-border bg-card p-5 shadow-sm sm:p-6">
      <h3 className="font-display text-2xl font-medium text-fg">Share your experience</h3>
      <p className="mt-1 text-sm text-muted">Reviews are moderated before they appear on the store.</p>
      <div className="mt-4">
        <span className="text-xs font-semibold text-muted">Your rating</span>
        <div className="mt-2 flex items-center gap-1.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRating(n)}
              aria-label={`${n} star${n > 1 ? "s" : ""}`}
              className="rounded-md p-0.5 transition hover:scale-110"
            >
              <Star className={cn("h-7 w-7", n <= rating ? "fill-fg text-fg" : "text-fg/20")} />
            </button>
          ))}
          <span className="ml-2 text-sm font-semibold text-muted">{rating} / 5</span>
        </div>
      </div>
      <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
        <div>
          <label htmlFor="review-name" className="text-xs font-semibold text-muted">Your name *</label>
          <Input id="review-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Priya S." className="mt-1.5" maxLength={60} required />
        </div>
        <div>
          <label htmlFor="review-email" className="text-xs font-semibold text-muted">Email (optional)</label>
          <Input id="review-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="mt-1.5" />
        </div>
      </div>
      <div className="mt-3.5">
        <label htmlFor="review-title" className="text-xs font-semibold text-muted">Review title</label>
        <Input id="review-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Sum it up in a few words" className="mt-1.5" maxLength={100} />
      </div>
      <div className="mt-3.5">
        <label htmlFor="review-body" className="text-xs font-semibold text-muted">Your review *</label>
        <Textarea id="review-body" value={body} onChange={(e) => setBody(e.target.value)} placeholder="How is the fabric, fit and comfort?" className="mt-1.5" rows={4} maxLength={1200} required />
      </div>
      <Button type="submit" variant="plum" loading={loading} className="mt-4">
        Submit review
      </Button>
    </form>
  );
}

export default function ProductPage() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params.slug === "string" ? params.slug : params.slug?.[0] ?? "";
  const router = useRouter();
  const { config } = useSite();
  const { addItem } = useCart();
  const { isWishlisted, toggle } = useWishlist();

  const product = useQuery(api.catalog.productBySlug, slug ? { slug } : "skip") as ProductDetail | null | undefined;

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!product) return;
    setActiveImage(0);
    const first = product.variants.find((v) => v.available > 0) ?? product.variants[0];
    setSelectedVariantId(first?._id ?? null);
    setQuantity(1);
  }, [product?._id, product]);

  const selectedVariant = useMemo(
    () => product?.variants.find((v) => v._id === selectedVariantId) ?? null,
    [product, selectedVariantId],
  );
  const selectedPrice = selectedVariant?.price ?? product?.price ?? 0;
  const maxQty = Math.min(10, selectedVariant?.available ?? 0);
  const threshold = config?.freeShippingThreshold ?? 999;

  if (product === undefined) {
    return (
      <div className="container-page py-10">
        <Skeleton className="h-4 w-64" />
        <div className="mt-6 grid gap-8 lg:grid-cols-2">
          <div>
            <Skeleton className="aspect-[4/5] w-full rounded-brand" />
            <div className="mt-3 flex gap-2">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-20 w-20 rounded-xl" />
              ))}
            </div>
          </div>
          <div className="space-y-4">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-14 w-4/5" />
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-10 w-52" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-12 w-full rounded-full" />
          </div>
        </div>
      </div>
    );
  }

  if (product === null) {
    return (
      <div className="container-page py-20">
        <EmptyState
          icon={<Sparkles className="h-6 w-6" />}
          title="This piece has moved on"
          description="The product you’re looking for isn’t available anymore. Explore the latest collection for something just as lovely."
          action={
            <Button asChild variant="plum">
              <Link href="/shop">Back to shop</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const images = product.images.length ? product.images : product.image ? [product.image] : [];
  const wanted = isWishlisted(product._id);
  const outOfStock = !selectedVariant || selectedVariant.available <= 0;
  const lowStock = selectedVariant ? selectedVariant.available > 0 && selectedVariant.available <= Math.max(5, selectedVariant.lowStockThreshold) : false;

  const buildCartItem = () => {
    if (!selectedVariant) return null;
    return {
      productId: product._id as string,
      variantId: selectedVariant._id,
      productName: product.name,
      slug: product.slug,
      size: selectedVariant.size,
      colour: selectedVariant.colour,
      image: images[0],
      unitPrice: selectedVariant.price,
      mrp: product.mrp,
      quantity: Math.min(quantity, Math.max(1, selectedVariant.available)),
      maxQuantity: selectedVariant.available,
    };
  };

  const handleAdd = () => {
    if (!selectedVariant) {
      toast.error("Please select a size first.");
      return;
    }
    if (selectedVariant.available <= 0) {
      toast.error("This size is currently out of stock.");
      return;
    }
    const item = buildCartItem();
    if (item) addItem(item, { openDrawer: true });
  };

  const handleBuyNow = () => {
    if (!selectedVariant) {
      toast.error("Please select a size first.");
      return;
    }
    if (selectedVariant.available <= 0) {
      toast.error("This size is currently out of stock.");
      return;
    }
    const item = buildCartItem();
    if (item) {
      addItem(item);
      router.push("/checkout/details");
    }
  };

  const ratingBreakdown = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: product.reviews.filter((r) => r.rating === star).length,
  }));

  return (
    <div>
      <div className="container-page py-6 sm:py-8">
        <nav className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-muted" aria-label="Breadcrumb">
          <Link href="/" className="hover:text-fg">Home</Link>
          <ChevronRight className="h-3 w-3" />
          <Link href="/shop" className="hover:text-fg">Shop</Link>
          <ChevronRight className="h-3 w-3" />
          <Link href={`/shop?category=${product.categorySlug}`} className="hover:text-fg">{product.categoryName}</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="truncate text-fg">{product.name}</span>
        </nav>

        <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-14 xl:gap-20">
          {/* Gallery */}
          <div className="min-w-0">
            <div className="relative overflow-hidden rounded-brand bg-card">
              <div className="aspect-[4/5] w-full overflow-hidden bg-fg/5 lg:aspect-auto lg:h-[min(80vh,820px)]">
                {images[activeImage] ? (
                  <img src={images[activeImage]} alt={product.name} className="h-full w-full object-cover object-top" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-plum/10 font-display text-3xl font-medium text-link">FCOM Kids</div>
                )}
              </div>
              <div className="pointer-events-none absolute left-4 top-4 flex flex-col gap-1.5">
                {product.isNewArrival ? <Badge variant="plum">New arrival</Badge> : product.isBestSeller ? <Badge variant="plum">Best seller</Badge> : null}
                {product.discountPercent > 0 ? <Badge variant="sunshine">Save {product.discountPercent}%</Badge> : null}
              </div>
              <button
                type="button"
                onClick={() => toggle(product._id, product.name)}
                aria-label={wanted ? "Remove from wishlist" : "Save to wishlist"}
                className={cn(
                  "absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full border border-border/60 bg-bg/90 shadow-sm backdrop-blur transition hover:scale-105",
                  wanted ? "text-crimson" : "text-fg hover:text-crimson",
                )}
              >
                <Heart className={cn("h-5 w-5", wanted && "fill-current")} />
              </button>
            </div>

            {images.length > 1 && (
              <div className="mt-3.5 flex gap-2.5 overflow-x-auto pb-1 hide-scrollbar">
                {images.map((image, index) => (
                  <button
                    key={`${image.slice(0, 20)}-${index}`}
                    type="button"
                    onClick={() => setActiveImage(index)}
                    className={cn(
                      "h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 bg-fg/5 transition sm:h-24 sm:w-24",
                      activeImage === index ? "border-plum" : "border-transparent opacity-70 hover:opacity-100",
                    )}
                    aria-label={`Image ${index + 1}`}
                  >
                    <img src={image} alt={`${product.name} view ${index + 1}`} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            <div className="mt-5 hidden gap-3 border-y border-border py-5 sm:grid sm:grid-cols-3">
              {[
                { icon: Truck, title: "Free shipping", text: `Orders ${formatINR(threshold)}+` },
                { icon: RefreshCcw, title: "Easy returns", text: "7-day exchange" },
                { icon: ShieldCheck, title: "Secure checkout", text: "UPI · Cards · COD" },
              ].map((item) => (
                <div key={item.title} className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card text-fg">
                    <item.icon className="h-4 w-4" />
                  </span>
                  <div className="leading-tight">
                    <p className="text-xs font-semibold text-fg">{item.title}</p>
                    <p className="mt-0.5 text-xs text-muted">{item.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Info panel */}
          <div className="min-w-0 lg:sticky lg:top-36">
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/shop?category=${product.categorySlug}`} className="eyebrow text-link hover:underline">
                {product.categoryName}
              </Link>
              <span className="text-muted">·</span>
              <span className="text-xs font-semibold text-muted">SKU {product.sku}</span>
            </div>
            <h1 className="mt-2.5 font-display text-4xl font-medium leading-[1.05] tracking-tight text-fg sm:text-5xl">{product.name}</h1>

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="inline-flex items-center gap-2">
                <RatingStars value={product.rating} />
                <span className="text-sm font-semibold text-fg">{product.reviewCount > 0 ? product.rating.toFixed(1) : "New"}</span>
                <a href="#reviews" className="text-xs font-semibold text-muted underline-offset-2 hover:text-link hover:underline">
                  {product.reviewCount > 0 ? `${product.reviewCount} ${product.reviewCount === 1 ? "review" : "reviews"}` : "Be the first to review"}
                </a>
              </span>
              {typeof product.soldCount === "number" && product.soldCount > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-plum/10 px-2.5 py-1 text-xs font-semibold text-link">
                  <Sparkles className="h-3.5 w-3.5" /> {product.soldCount}+ sold
                </span>
              ) : null}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="font-display text-3xl font-medium leading-none text-fg">{formatINR(selectedPrice)}</span>
              {product.compareAtPrice ? (
                <>
                  <span className="text-base font-medium leading-none text-muted line-through">{formatINR(product.mrp)}</span>
                  <Badge variant="sunshine">You save {formatINR(product.mrp - selectedPrice)}</Badge>
                </>
              ) : null}
              <span className="w-full text-xs font-medium text-muted">Inclusive of all taxes</span>
            </div>

            {product.shortDescription ? <p className="mt-4 text-base leading-relaxed text-muted">{product.shortDescription}</p> : null}

            {/* Variant selection */}
            <div className="mt-7">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold text-fg">Select size</span>
                <Link href="/contact" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted underline-offset-4 hover:text-fg hover:underline">
                  <Ruler className="h-4 w-4" /> Need help with size?
                </Link>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {product.variants.length === 0 ? (
                  <span className="text-sm text-muted">No sizes configured for this product.</span>
                ) : (
                  product.variants.map((variant) => {
                    const active = selectedVariantId === variant._id;
                    const soldOut = variant.available <= 0;
                    return (
                      <button
                        key={variant._id}
                        type="button"
                        disabled={soldOut}
                        onClick={() => {
                          setSelectedVariantId(variant._id);
                          setQuantity(1);
                        }}
                        className={cn(
                          "relative w-[6.5rem] shrink-0 rounded-brand border px-3.5 py-2.5 text-left transition",
                          active ? "border-fg bg-fg text-bg shadow-sm" : "border-border bg-card text-fg hover:border-fg/50",
                          soldOut && "cursor-not-allowed border-dashed bg-transparent text-muted/50 line-through hover:border-border",
                        )}
                      >
                        <span className="block text-sm font-semibold leading-tight">{variant.size}</span>
                        <span className={cn("mt-0.5 block text-xs font-semibold", active ? "text-bg/70" : "text-muted")}>{variant.colour}</span>
                        {!soldOut && variant.available <= 3 ? (
                          <span className="absolute -right-1.5 -top-1.5 rounded-full bg-crimson px-1.5 py-0.5 text-xs font-semibold text-cream">
                            {variant.available} left
                          </span>
                        ) : null}
                      </button>
                    );
                  })
                )}
              </div>
              {selectedVariant ? (
                <p className={cn("mt-3 flex items-center gap-1.5 text-xs font-semibold", outOfStock ? "text-crimson" : lowStock ? "text-amber-700" : "text-emerald-700")}>
                  {outOfStock ? (
                    <>This size is out of stock — try another size.</>
                  ) : lowStock ? (
                    <>Hurry, only {selectedVariant.available} left in {selectedVariant.size}!</>
                  ) : (
                    <>
                      <Check className="h-3.5 w-3.5" /> In stock — ready to dispatch
                    </>
                  )}
                </p>
              ) : null}
            </div>

            {/* Quantity + CTA */}
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="inline-flex h-13 w-full shrink-0 items-center justify-between rounded-full border border-border bg-card px-2 sm:w-36">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-fg transition hover:bg-fg/5 disabled:opacity-40"
                  aria-label="Decrease quantity"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="min-w-6 text-center text-base font-semibold">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(maxQty || 1, q + 1))}
                  disabled={quantity >= maxQty}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-fg transition hover:bg-fg/5 disabled:opacity-40"
                  aria-label="Increase quantity"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <Button type="button" variant="plum" size="lg" className="min-w-0 flex-1" onClick={handleAdd} disabled={outOfStock}>
                <ShoppingBag className="h-5 w-5" /> {outOfStock ? "Out of stock" : "Add to bag"}
              </Button>
              <Button type="button" variant="outline" size="lg" className="min-w-0 flex-1" onClick={handleBuyNow} disabled={outOfStock}>
                Buy it now
              </Button>
            </div>

            <button
              type="button"
              onClick={() => toggle(product._id, product.name)}
              className={cn(
                "mt-3 inline-flex items-center gap-2 rounded-full px-1 py-1 text-sm font-semibold transition hover:text-crimson",
                wanted ? "text-crimson" : "text-muted",
              )}
            >
              <Heart className={cn("h-4 w-4", wanted && "fill-current")} />
              {wanted ? "Saved to wishlist" : "Save to wishlist"}
            </button>

            {/* Quick trust list mobile */}
            <div className="mt-6 grid grid-cols-1 gap-2.5 rounded-brand border border-border bg-card p-4 text-sm sm:hidden">
              <p className="flex items-center gap-2 text-fg"><Truck className="h-4 w-4 text-link" /> Free shipping on orders {formatINR(threshold)}+</p>
              <p className="flex items-center gap-2 text-fg"><PackageCheck className="h-4 w-4 text-link" /> Dispatched in 1–2 business days</p>
              <p className="flex items-center gap-2 text-fg"><RefreshCcw className="h-4 w-4 text-link" /> Easy 7-day returns & exchanges</p>
            </div>

            {/* Accordions */}
            <Accordion type="single" collapsible defaultValue="details" className="mt-7 border-t border-border">
              <AccordionItem value="details">
                <AccordionTrigger>Product details</AccordionTrigger>
                <AccordionContent>{product.description || product.shortDescription || "Product details coming soon."}</AccordionContent>
              </AccordionItem>
              <AccordionItem value="delivery">
                <AccordionTrigger>Delivery information</AccordionTrigger>
                <AccordionContent>
                  {product.deliveryInfo || `Dispatched within 1–2 business days. Free shipping on orders above ${formatINR(threshold)}.`}
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="care">
                <AccordionTrigger>Fabric & care</AccordionTrigger>
                <AccordionContent>{product.fabricCare || "Gentle machine wash with similar colours. Do not bleach. Dry in shade."}</AccordionContent>
              </AccordionItem>
              <AccordionItem value="sku" className="border-b-0">
                <AccordionTrigger>Product code</AccordionTrigger>
                <AccordionContent>
                  <p>SKU: {product.sku}</p>
                  {selectedVariant ? <p className="mt-1">Selected variant: {selectedVariant.sku}</p> : null}
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </div>
      </div>

      {/* Reviews */}
      <section id="reviews" className="bg-card/60 py-14 sm:py-20">
        <div className="container-page">
          <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="eyebrow text-link">Parent reviews</p>
              <h2 className="mt-2 font-display text-4xl font-medium leading-[1.05] sm:text-5xl">What families are saying.</h2>
              <div className="mt-6 flex items-center gap-5 rounded-brand border border-border bg-bg p-5">
                <div className="text-center">
                  <p className="font-display text-5xl font-medium leading-none text-fg">{product.reviewCount > 0 ? product.rating.toFixed(1) : "—"}</p>
                  <RatingStars value={product.rating} size="sm" />
                  <p className="mt-1.5 text-xs font-semibold text-muted">{product.reviewCount} approved {product.reviewCount === 1 ? "review" : "reviews"}</p>
                </div>
                <div className="flex-1 space-y-1.5">
                  {ratingBreakdown.map((row) => (
                    <div key={row.star} className="flex items-center gap-2 text-xs font-semibold text-muted">
                      <span className="w-3">{row.star}</span>
                      <Star className="h-3 w-3 fill-fg text-fg" />
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-fg/10">
                        <div
                          className="h-full rounded-full bg-sunshine"
                          style={{ width: `${product.reviewCount > 0 ? Math.round((row.count / product.reviewCount) * 100) : 0}%` }}
                        />
                      </div>
                      <span className="w-5 text-right">{row.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div className="grid gap-4 sm:grid-cols-2">
                {product.reviews.map((review) => (
                  <Reveal key={review._id}>
                    <figure className="flex h-full flex-col rounded-brand border border-border bg-bg p-5">
                      <div className="flex items-center justify-between gap-2">
                        <RatingStars value={review.rating} size="sm" />
                        <span className="text-xs font-semibold text-muted">{formatDay(review.createdAt)}</span>
                      </div>
                      {review.title ? <figcaption className="mt-2.5 font-display text-lg font-medium leading-snug text-fg">{review.title}</figcaption> : null}
                      <blockquote className="mt-1.5 flex-1 text-sm leading-relaxed text-muted">{review.body}</blockquote>
                      <p className="mt-4 flex items-center gap-2 border-t border-border pt-3 text-xs font-semibold text-fg">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-plum font-display text-xs font-medium text-cream">
                          {review.customerName.slice(0, 2).toUpperCase()}
                        </span>
                        {review.customerName}
                        <span className="ml-auto rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-700">Verified</span>
                      </p>
                    </figure>
                  </Reveal>
                ))}
                {product.reviews.length === 0 && (
                  <div className="flex flex-col items-center justify-center rounded-brand border border-dashed border-border bg-bg p-8 text-center sm:col-span-2">
                    <Star className="h-8 w-8 text-sunshine" />
                    <p className="mt-3 font-display text-xl font-medium text-fg">No reviews yet</p>
                    <p className="mt-1 max-w-sm text-sm text-muted">Be the first to share how this piece fits, feels and holds up to playtime.</p>
                  </div>
                )}
              </div>
              <div className="mt-6">
                <ReviewForm productId={product._id} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Related */}
      {product.related.length > 0 && (
        <section className="container-page py-14 sm:py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow text-link">You might also like</p>
              <h2 className="mt-2 font-display text-4xl font-medium leading-[1.05] sm:text-5xl">More from {product.categoryName}.</h2>
            </div>
            <Button asChild variant="outline">
              <Link href={`/shop?category=${product.categorySlug}`}>
                View category <ChevronRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
          <ProductGrid products={product.related.slice(0, 4)} className="mt-8 xl:grid-cols-4" />
        </section>
      )}

      <div className="container-page pb-12">
        <Button asChild variant="ghost" size="sm">
          <Link href="/shop">
            <ArrowLeft className="h-4 w-4" /> Back to all styles
          </Link>
        </Button>
      </div>

      {/* Phone: keep price and add-to-bag within thumb reach */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-4 border-t border-border bg-bg px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 lg:hidden">
        <div className="shrink-0">
          <p className="text-lg font-semibold leading-tight">{formatINR(selectedPrice)}</p>
          {selectedVariant ? <p className="text-xs text-muted">Size {selectedVariant.size}</p> : null}
        </div>
        <Button type="button" size="lg" className="flex-1" onClick={handleAdd} disabled={outOfStock}>
          {outOfStock ? "Out of stock" : "Add to bag"}
        </Button>
      </div>
    </div>
  );
}
