"use client";

import { api } from "@/convex/_generated/api";
import { Reveal } from "@/components/motion";
import { Badge, Button, EmptyState, Skeleton } from "@/components/ui";
import { useQuery } from "convex/react";
import { ArrowUpRight, Layers, Sparkles } from "lucide-react";
import Link from "next/link";

type Collection = {
  _id: string;
  title: string;
  slug: string;
  description?: string;
  image?: string;
  badge?: string;
  productCount: number;
  previewImages: string[];
};

export default function CollectionsPage() {
  const collections = useQuery(api.catalog.listCollections, {}) as Collection[] | undefined;

  return (
    <div>
      <section className="relative overflow-hidden border-b border-border bg-card/40">
        <div className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-plum/15 blur-3xl" />
        <div className="pointer-events-none absolute -left-16 bottom-0 h-64 w-64 rounded-full bg-sunshine/25 blur-3xl" />
        <div className="container-page relative py-12 sm:py-16">
          <nav className="flex items-center gap-1.5 text-xs font-semibold text-muted" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-fg">Home</Link>
            <span>/</span>
            <span className="text-fg">Collections</span>
          </nav>
          <p className="eyebrow mt-5 text-plum">Curated edits</p>
          <h1 className="mt-2 max-w-3xl font-display text-5xl font-extrabold leading-[0.9] tracking-tight text-fg sm:text-6xl lg:text-7xl">
            Collections for every kind of little adventure.
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
            From rugged denim days to celebration-ready co-ord sets — explore our curated edits and find the perfect fit for their personality.
          </p>
        </div>
      </section>

      <section className="container-page py-12 sm:py-16">
        {collections === undefined ? (
          <div className="grid gap-5 md:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-[360px] w-full rounded-[2rem]" />
            ))}
          </div>
        ) : collections.length === 0 ? (
          <EmptyState
            icon={<Layers className="h-6 w-6" />}
            title="Collections are being curated"
            description="Check back soon for our latest edits, or explore the full shop in the meantime."
            action={
              <Button asChild variant="plum">
                <Link href="/shop">Shop all styles</Link>
              </Button>
            }
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {collections.map((collection, index) => (
              <Reveal key={collection._id} delay={index * 0.06}>
                <Link
                  href={`/collections/${collection.slug}`}
                  className="group relative flex h-full min-h-[380px] flex-col justify-between overflow-hidden rounded-[2rem] border border-border bg-card p-6 shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:shadow-pop sm:min-h-[420px] sm:p-8"
                >
                  {collection.image ? (
                    <img src={collection.image} alt={collection.title} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                  ) : (
                    <div className="absolute inset-0 bg-plum" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-espresso/90 via-espresso/40 to-espresso/5" />
                  <div className="relative z-10 flex items-start justify-between gap-3">
                    {collection.badge ? <Badge variant="sunshine">{collection.badge}</Badge> : <span />}
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-cream/95 text-espresso transition group-hover:bg-sunshine">
                      <ArrowUpRight className="h-5 w-5" />
                    </span>
                  </div>
                  <div className="relative z-10 max-w-lg text-cream">
                    {collection.previewImages.length > 0 ? (
                      <div className="mb-4 flex -space-x-3">
                        {collection.previewImages.slice(0, 4).map((img, i) => (
                          <img key={i} src={img} alt="" className="h-13 w-13 rounded-full border-2 border-cream object-cover" style={{ width: 52, height: 52 }} />
                        ))}
                      </div>
                    ) : null}
                    <h2 className="font-display text-4xl font-extrabold leading-[0.93] sm:text-5xl">{collection.title}</h2>
                    {collection.description ? <p className="mt-3 max-w-md text-sm leading-relaxed text-cream/80 sm:text-base">{collection.description}</p> : null}
                    <div className="mt-5 flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-sunshine">
                        <Sparkles className="h-4 w-4" /> {collection.productCount} {collection.productCount === 1 ? "style" : "styles"}
                      </span>
                      <span className="text-sm font-bold text-cream">Explore collection →</span>
                    </div>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
