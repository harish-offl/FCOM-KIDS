"use client";

import { SewnText } from "@/components/scroll";
import { useWishlist } from "@/components/wishlist-provider";
import { Badge, Button, EmptyState, Skeleton } from "@/components/ui";
import { formatINR } from "@/lib/utils";
import { ArrowRight, Heart, ShoppingBag, Trash2 } from "lucide-react";
import Link from "next/link";

export default function WishlistPage() {
  const { items, toggle, customerKey } = useWishlist();

  return (
    <div className="pb-16">
      <section className="relative overflow-hidden border-b border-border bg-card/40">
        <div className="container-page relative py-10 sm:py-14">
          <nav className="flex items-center gap-1.5 text-xs font-semibold text-muted" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-fg">Home</Link>
            <span>/</span>
            <span className="text-fg">Wishlist</span>
          </nav>
          <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow text-link">Saved for later</p>
              <h1 className="mt-1.5 font-display text-4xl font-medium leading-[1.05] tracking-tight text-fg sm:text-5xl"><SewnText text="Your wishlist." stitched /></h1>
              <p className="mt-3 max-w-lg text-sm text-muted sm:text-base">All the comfy favourites you’ve hearted, in one place — on this device.</p>
            </div>
            {items && items.length > 0 ? (
              <Badge variant="plum" className="px-3 py-1 text-xs">{items.length} {items.length === 1 ? "item" : "items"} saved</Badge>
            ) : null}
          </div>
        </div>
      </section>

      <div className="container-page mt-8">
        {!customerKey || items === undefined ? (
          <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="space-y-3">
                <Skeleton className="aspect-[4/5] w-full rounded-brand" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/3" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="py-10 sm:py-16">
            <EmptyState
              icon={<Heart className="h-7 w-7" />}
              title="No favourites yet"
              description="Tap the heart on any style you love and it’ll be waiting for you here — ready when you are."
              action={
                <Button asChild variant="plum" size="lg">
                  <Link href="/shop">Explore the collection <ArrowRight className="h-4 w-4" /></Link>
                </Button>
              }
            />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
            {items.map((item) => {
              const inStock = item.sizesInStock?.length > 0;
              return (
                <article key={item._id} className="group overflow-hidden rounded-brand border border-border bg-card transition hover:shadow-soft">
                  <div className="relative aspect-[4/5] overflow-hidden bg-fg/5">
                    <Link href={`/product/${item.slug}`} aria-label={`View ${item.name}`}>
                      {item.image ? (
                        <img src={item.image} alt={item.name} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                      ) : null}
                    </Link>
                    {item.discountPercent > 0 ? <Badge variant="crimson" className="absolute left-3 top-3">{item.discountPercent}% off</Badge> : null}
                    <button
                      type="button"
                      onClick={() => toggle(item._id, item.name)}
                      aria-label={`Remove ${item.name} from wishlist`}
                      className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-card/90 text-crimson shadow-soft backdrop-blur transition hover:bg-crimson hover:text-cream"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="p-4">
                    <p className="text-xs font-semibold text-muted">{item.categoryName}</p>
                    <Link href={`/product/${item.slug}`} className="mt-1 block">
                      <h2 className="line-clamp-2 font-display text-base font-medium leading-tight text-fg transition group-hover:text-link">{item.name}</h2>
                    </Link>
                    <div className="mt-2 flex flex-wrap items-baseline gap-2">
                      <span className="font-display text-lg font-medium text-fg">{formatINR(item.price)}</span>
                      {item.mrp > item.price ? <span className="text-xs text-muted line-through">{formatINR(item.mrp)}</span> : null}
                    </div>
                    <p className="mt-1.5 text-xs text-muted">
                      {inStock ? `Available in ${item.sizesInStock.slice(0, 4).join(", ")}${item.sizesInStock.length > 4 ? "…" : ""}` : "Currently out of stock"}
                    </p>
                    <div className="mt-4 flex items-center gap-2">
                      <Button asChild variant="plum" size="sm" className="flex-1">
                        <Link href={`/product/${item.slug}`}>
                          <ShoppingBag className="h-3.5 w-3.5" /> Choose size
                        </Link>
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {items && items.length > 0 ? (
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-brand border border-dashed border-border bg-card/60 p-4 text-xs text-muted">
            <span>Hearts are saved on this device. Open any product to pick a size and add it to your bag.</span>
            <Button asChild variant="outline" size="sm"><Link href="/shop">Keep browsing</Link></Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
