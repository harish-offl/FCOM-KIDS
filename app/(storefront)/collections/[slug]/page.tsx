"use client";

import { api } from "@/convex/_generated/api";
import { ProductGrid, type ProductCardData } from "@/components/site/product-card";
import { Badge, Button, EmptyState, Skeleton } from "@/components/ui";
import { useQuery } from "convex/react";
import { ArrowLeft, Sparkles } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

type CollectionDetail = {
  _id: string;
  title: string;
  slug: string;
  description?: string;
  image?: string;
  badge?: string;
  products: ProductCardData[];
};

export default function CollectionDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params.slug === "string" ? params.slug : params.slug?.[0] ?? "";
  const collection = useQuery(api.catalog.collectionBySlug, slug ? { slug } : "skip") as CollectionDetail | null | undefined;

  if (collection === undefined) {
    return (
      <div className="container-page py-10">
        <Skeleton className="h-[280px] w-full rounded-[2rem]" />
        <div className="mt-8 grid grid-cols-2 gap-5 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[4/5] w-full rounded-[1.4rem]" />
          ))}
        </div>
      </div>
    );
  }

  if (collection === null) {
    return (
      <div className="container-page py-20">
        <EmptyState
          icon={<Sparkles className="h-6 w-6" />}
          title="This collection isn’t available"
          description="It may have been renamed or hidden. Explore our other edits or the full shop."
          action={
            <Button asChild variant="plum">
              <Link href="/collections">All collections</Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div>
      <div className="container-page pt-6">
        <nav className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-muted" aria-label="Breadcrumb">
          <Link href="/" className="hover:text-fg">Home</Link>
          <span>/</span>
          <Link href="/collections" className="hover:text-fg">Collections</Link>
          <span>/</span>
          <span className="text-fg">{collection.title}</span>
        </nav>
      </div>

      <section className="container-page mt-5">
        <div className="relative overflow-hidden rounded-[2rem] bg-espresso text-cream sm:rounded-[2.5rem]">
          {collection.image ? (
            <img src={collection.image} alt={collection.title} className="absolute inset-0 h-full w-full object-cover opacity-65" />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-r from-espresso/95 via-espresso/70 to-espresso/20" />
          <div className="relative z-10 flex min-h-[300px] max-w-2xl flex-col justify-end px-6 py-8 sm:min-h-[360px] sm:px-10 sm:py-12">
            {collection.badge ? <Badge variant="sunshine" className="self-start">{collection.badge}</Badge> : null}
            <h1 className="mt-4 font-display text-5xl font-extrabold leading-[0.9] tracking-tight sm:text-6xl">{collection.title}</h1>
            {collection.description ? <p className="mt-4 max-w-xl text-sm leading-relaxed text-cream/85 sm:text-base">{collection.description}</p> : null}
            <p className="mt-5 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-sunshine">
              <Sparkles className="h-4 w-4" /> {collection.products.length} {collection.products.length === 1 ? "style" : "styles"} in this edit
            </p>
          </div>
        </div>
      </section>

      <section className="container-page py-10 sm:py-14">
        {collection.products.length === 0 ? (
          <EmptyState
            title="Styles are on their way"
            description="There are no published products in this collection yet."
            action={
              <Button asChild variant="plum">
                <Link href="/shop">Shop all styles</Link>
              </Button>
            }
          />
        ) : (
          <>
            <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="eyebrow text-plum">Shop the edit</p>
                <h2 className="mt-1.5 font-display text-3xl font-extrabold sm:text-4xl">Pieces in {collection.title}</h2>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href="/collections">All collections</Link>
              </Button>
            </div>
            <ProductGrid products={collection.products} />
          </>
        )}

        <div className="mt-12">
          <Button asChild variant="ghost" size="sm">
            <Link href="/collections">
              <ArrowLeft className="h-4 w-4" /> Back to collections
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
