"use client";

import { Marquee } from "@/components/motion";
import { useReducedMotion } from "framer-motion";
import { Sparkles } from "lucide-react";
import Link from "next/link";

type CategoryLink = { _id: string; name: string; slug: string };

function CategoryLinks({ categories, row, copy }: { categories: CategoryLink[]; row: number; copy: number }) {
  return categories.map((category) => (
    <Link
      key={`${copy}-${category._id}`}
      href={`/shop?category=${category.slug}`}
      className={`group inline-flex shrink-0 items-center gap-3 px-5 font-display text-4xl font-extrabold uppercase tracking-tight transition sm:text-5xl lg:text-6xl ${
        row === 0 ? "text-fg hover:text-plum" : "text-plum/45 hover:text-plum"
      } hover:scale-[1.03]`}
    >
      <span>{category.name}</span>
      <Sparkles className="h-5 w-5 shrink-0 text-sunshine sm:h-6 sm:w-6" aria-hidden="true" />
    </Link>
  ));
}

export function CategoryTextMarquee({ categories }: { categories: CategoryLink[] }) {
  const reduce = useReducedMotion();
  if (!categories.length) return null;

  const row = (index: number) => (
    <div className="hide-scrollbar overflow-x-auto py-1">
      <div className="flex w-max">
        <CategoryLinks categories={categories} row={index} copy={0} />
      </div>
    </div>
  );

  return (
    <section className="overflow-hidden border-y border-border bg-card/60 py-7 sm:py-9" aria-label="Scroll through shop categories">
      <p className="container-page eyebrow pb-3 text-plum">Scroll through their favourite categories</p>
      {reduce ? (
        <div className="space-y-1">
          {row(0)}
          {row(1)}
        </div>
      ) : (
        <>
          <Marquee speed="slow" reverse durationSeconds={120} className="py-1">
            {Array.from({ length: 3 }, (_, copy) => (
              <CategoryLinks key={`top-${copy}`} categories={categories} row={0} copy={copy} />
            ))}
          </Marquee>
          <Marquee speed="normal" durationSeconds={100} className="py-1">
            {Array.from({ length: 3 }, (_, copy) => (
              <CategoryLinks key={`bottom-${copy}`} categories={categories} row={1} copy={copy} />
            ))}
          </Marquee>
        </>
      )}
    </section>
  );
}
