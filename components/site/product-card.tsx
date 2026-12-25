"use client";

import { api } from "@/convex/_generated/api";
import { Reveal } from "@/components/motion";
import { useCart } from "@/components/cart-provider";
import { useWishlist } from "@/components/wishlist-provider";
import { Badge, Button, Dialog, DialogContent, DialogTitle } from "@/components/ui";
import { cn, formatINR } from "@/lib/utils";
import { useQuery } from "convex/react";
import { ArrowRight, Eye, Heart, Minus, Plus, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

export type ProductCardData = {
  _id: string;
  name: string;
  slug: string;
  shortDescription?: string;
  image?: string;
  images: string[];
  categoryName: string;
  categorySlug?: string;
  price: number;
  mrp: number;
  compareAtPrice?: number;
  discountPercent: number;
  isNewArrival?: boolean;
  isBestSeller?: boolean;
  isFeatured?: boolean;
  isOnSale?: boolean;
  sizes: string[];
  sizesInStock?: string[];
  colours?: string[];
  totalAvailable?: number;
  inStock?: boolean;
  soldCount?: number;
  addedAt?: number;
};

type DetailVariant = {
  _id: string;
  size: string;
  colour: string;
  sku: string;
  price: number;
  available: number;
  lowStockThreshold: number;
};

type DetailData = {
  _id: string;
  name: string;
  slug: string;
  description: string;
  shortDescription?: string;
  images: string[];
  price: number;
  mrp: number;
  compareAtPrice?: number;
  discountPercent: number;
  categoryName: string;
  variants: DetailVariant[];
  rating: number;
  reviewCount: number;
  sizes: string[];
  inStock: boolean;
};

export function ProductCard({ product, priority = false }: { product: ProductCardData; priority?: boolean }) {
  const { addItem } = useCart();
  const { isWishlisted, toggle } = useWishlist();
  const [quickOpen, setQuickOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [size, setSize] = useState<string | null>(null);
  const [qty, setQty] = useState(1);

  const detail = useQuery(
    api.catalog.productBySlug,
    quickOpen ? { slug: product.slug } : "skip",
  ) as DetailData | null | undefined;

  useEffect(() => {
    if (!quickOpen || !detail) return;
    const firstInStock = detail.variants.find((v) => v.available > 0);
    setSize(firstInStock?.size ?? detail.variants[0]?.size ?? null);
    setQty(1);
  }, [quickOpen, detail]);

  const wanted = isWishlisted(product._id);
  const primary = product.image || product.images?.[0];
  const secondary = product.images?.[1];

  const variantsForSize = (detail?.variants ?? []).filter((v) => v.size === size);
  const selectedVariant = variantsForSize.find((v) => v.available > 0) ?? variantsForSize[0];
  const selectedPrice = selectedVariant?.price ?? detail?.price ?? product.price;
  const maxQty = Math.min(10, selectedVariant?.available ?? 0);

  const addFromQuickView = () => {
    if (!detail || !selectedVariant || !size) return;
    if (selectedVariant.available <= 0) return;
    addItem(
      {
        productId: detail._id,
        variantId: selectedVariant._id,
        productName: detail.name,
        slug: detail.slug,
        size: selectedVariant.size,
        colour: selectedVariant.colour,
        image: detail.images[0],
        unitPrice: selectedVariant.price,
        mrp: detail.mrp,
        quantity: Math.min(qty, maxQty),
        maxQuantity: selectedVariant.available,
      },
      { openDrawer: false },
    );
    setQuickOpen(false);
  };

  return (
    <>
      <article
        className="group relative flex h-full flex-col"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <div className="relative overflow-hidden rounded-[1.4rem] bg-card shadow-sm ring-1 ring-border/70 transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-soft">
          <Link href={`/product/${product.slug}`} className="block aspect-[4/5] w-full overflow-hidden bg-fg/5" aria-label={product.name}>
            {primary ? (
              <img
                src={hovered && secondary ? secondary : primary}
                alt={product.name}
                loading={priority ? "eager" : "lazy"}
                className={cn(
                  "h-full w-full object-cover transition-all duration-700",
                  hovered ? "scale-[1.06]" : "scale-100",
                )}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-plum/10 font-display text-xl font-bold text-plum">
                FCOM
              </div>
            )}
          </Link>

          <div className="pointer-events-none absolute left-3 top-3 flex flex-col items-start gap-1.5">
            {product.isNewArrival ? <Badge variant="plum">New</Badge> : null}
            {product.isBestSeller ? <Badge variant="sunshine">Best seller</Badge> : null}
            {product.discountPercent > 0 ? <Badge variant="crimson">-{product.discountPercent}%</Badge> : null}
            {product.totalAvailable === 0 && product.inStock === false ? <Badge variant="outline" className="bg-bg/90">Sold out</Badge> : null}
          </div>

          <button
            type="button"
            onClick={() => toggle(product._id, product.name)}
            aria-label={wanted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
            className={cn(
              "absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border border-border/60 bg-bg/85 backdrop-blur transition hover:scale-105",
              wanted ? "text-crimson" : "text-fg hover:text-crimson",
            )}
          >
            <Heart className={cn("h-[17px] w-[17px]", wanted && "fill-current")} />
          </button>

          <div className="absolute inset-x-3 bottom-3 translate-y-3 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 max-sm:translate-y-0 max-sm:opacity-100">
            <Button type="button" variant="default" size="sm" className="w-full" onClick={() => setQuickOpen(true)}>
              <Eye className="h-4 w-4" /> Quick view
            </Button>
          </div>
        </div>

        <div className="flex flex-1 flex-col px-1 pt-3">
          <p className="text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted">{product.categoryName}</p>
          <Link href={`/product/${product.slug}`} className="mt-1 line-clamp-2 font-display text-[1.05rem] font-bold leading-tight text-fg transition hover:text-plum">
            {product.name}
          </Link>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-display text-lg font-extrabold text-fg">{formatINR(product.price)}</span>
            {product.compareAtPrice ? (
              <>
                <span className="text-xs text-muted line-through">{formatINR(product.mrp)}</span>
                <span className="text-xs font-bold text-crimson">Save {formatINR(product.mrp - product.price)}</span>
              </>
            ) : null}
          </div>
          <div className="mt-2 flex flex-wrap gap-1">
            {(product.sizes ?? []).slice(0, 5).map((s) => {
              const inStock = product.sizesInStock ? product.sizesInStock.includes(s) : true;
              return (
                <span
                  key={s}
                  className={cn(
                    "rounded-md border px-1.5 py-0.5 text-[10px] font-semibold",
                    inStock ? "border-border/70 text-muted" : "border-dashed border-border text-muted/50 line-through",
                  )}
                >
                  {s}
                </span>
              );
            })}
          </div>
        </div>
      </article>

      <Dialog open={quickOpen} onOpenChange={setQuickOpen}>
        <DialogContent size="lg" className="p-0">
          <DialogTitle className="sr-only">Quick view — {product.name}</DialogTitle>
          {!detail ? (
            <div className="grid gap-0 sm:grid-cols-2">
              <div className="aspect-[4/5] animate-pulse bg-fg/10 sm:aspect-auto" />
              <div className="space-y-4 p-6">
                <div className="h-4 w-24 animate-pulse rounded bg-fg/10" />
                <div className="h-8 w-3/4 animate-pulse rounded bg-fg/10" />
                <div className="h-6 w-28 animate-pulse rounded bg-fg/10" />
                <div className="h-24 w-full animate-pulse rounded-xl bg-fg/10" />
              </div>
            </div>
          ) : (
            <div className="grid max-h-[86vh] overflow-y-auto sm:grid-cols-[0.9fr_1.1fr]">
              <div className="relative bg-fg/5 sm:min-h-[480px]">
                {detail.images[0] ? (
                  <img src={detail.images[0]} alt={detail.name} className="h-56 w-full object-cover sm:h-full" />
                ) : null}
                {detail.discountPercent > 0 ? (
                  <Badge variant="crimson" className="absolute left-4 top-4">-{detail.discountPercent}% OFF</Badge>
                ) : null}
              </div>
              <div className="flex flex-col p-5 sm:p-6">
                <p className="eyebrow text-plum">{detail.categoryName}</p>
                <h2 className="mt-1.5 pr-8 font-display text-2xl font-extrabold leading-tight text-fg sm:text-3xl">{detail.name}</h2>
                <div className="mt-3 flex flex-wrap items-baseline gap-2.5">
                  <span className="font-display text-2xl font-extrabold text-fg">{formatINR(selectedPrice)}</span>
                  {detail.compareAtPrice ? (
                    <>
                      <span className="text-sm text-muted line-through">{formatINR(detail.mrp)}</span>
                      <Badge variant="success">You save {formatINR(detail.mrp - detail.price)}</Badge>
                    </>
                  ) : null}
                </div>
                {detail.shortDescription ? <p className="mt-3 text-sm leading-relaxed text-muted">{detail.shortDescription}</p> : null}

                <div className="mt-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-fg">Select size</span>
                    {selectedVariant && selectedVariant.available > 0 && selectedVariant.available <= 5 ? (
                      <span className="text-xs font-semibold text-crimson">Only {selectedVariant.available} left</span>
                    ) : null}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {detail.variants.map((variant, index) => {
                      const active = size === variant.size;
                      const disabled = variant.available <= 0;
                      return (
                        <button
                          key={`${variant.size}-${variant.colour}-${index}`}
                          type="button"
                          disabled={disabled}
                          onClick={() => {
                            setSize(variant.size);
                            setQty(1);
                          }}
                          className={cn(
                            "min-w-16 rounded-full border px-3.5 py-2 text-xs font-bold transition",
                            active
                              ? "border-fg bg-fg text-bg"
                              : "border-border bg-card text-fg hover:border-fg/50",
                            disabled && "cursor-not-allowed border-dashed text-muted/50 line-through hover:border-border",
                          )}
                        >
                          {variant.size}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <div className="inline-flex items-center rounded-full border border-border bg-card">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="flex h-11 w-11 items-center justify-center rounded-full text-fg transition hover:bg-fg/5 disabled:opacity-40"
                      disabled={qty <= 1}
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="min-w-8 text-center text-sm font-bold">{qty}</span>
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.min(maxQty || 1, q + 1))}
                      className="flex h-11 w-11 items-center justify-center rounded-full text-fg transition hover:bg-fg/5 disabled:opacity-40"
                      disabled={qty >= (maxQty || 1)}
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                  <Button
                    type="button"
                    variant="plum"
                    className="min-w-44 flex-1"
                    disabled={!selectedVariant || selectedVariant.available <= 0}
                    onClick={addFromQuickView}
                  >
                    <ShoppingBag className="h-4 w-4" />
                    {selectedVariant && selectedVariant.available > 0 ? "Add to bag" : "Unavailable in this size"}
                  </Button>
                </div>

                <Button asChild variant="link" className="mt-4 self-start">
                  <Link href={`/product/${detail.slug}`} onClick={() => setQuickOpen(false)}>
                    View full details <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export function ProductGrid({ products, className, revealOnScroll = false }: { products: ProductCardData[]; className?: string; revealOnScroll?: boolean }) {
  return (
    <div className={cn("grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 lg:grid-cols-3 xl:grid-cols-4", className)}>
      {products.map((product, index) =>
        revealOnScroll ? (
          <Reveal key={product._id} delay={(index % 4) * 0.045} className="h-full">
            <ProductCard product={product} priority={index < 4} />
          </Reveal>
        ) : (
          <ProductCard key={product._id} product={product} priority={index < 4} />
        ),
      )}
    </div>
  );
}
