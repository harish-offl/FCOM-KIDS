"use client";

import { api } from "@/convex/_generated/api";
import { BlurText, Magnetic, Reveal, ScallopDivider, SplitText, TiltCard } from "@/components/motion";
import { RibbonTicker } from "@/components/site/ribbon-ticker";
import { CategoryTextMarquee } from "@/components/site/category-text-marquee";
import { ProductGrid, type ProductCardData } from "@/components/site/product-card";
import { useSite } from "@/components/site-provider";
import { Badge, Button, EmptyState, Input, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui";
import { cn, formatINR } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  Gem,
  Heart,
  Leaf,
  Mail,
  Palette,
  ShieldCheck,
  Shirt,
  Sparkles,
  Star,
  Tag,
  Truck,
  Wallet,
} from "lucide-react";
import { InstagramIcon } from "@/components/site/social-icons";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

type CategoryCard = {
  _id: string;
  name: string;
  slug: string;
  description: string;
  image?: string;
  accent: string;
};

type CollectionCard = {
  _id: string;
  title: string;
  slug: string;
  description?: string;
  image?: string;
  badge?: string;
  productCount: number;
  previewImages?: string[];
};

type BannerCard = {
  _id: string;
  title: string;
  subtitle?: string;
  description?: string;
  badge?: string;
  image?: string;
  ctaLabel?: string;
  ctaHref?: string;
  theme: string;
};

type OfferCard = {
  _id: string;
  title: string;
  subtitle?: string;
  description?: string;
  badge?: string;
  ctaLabel?: string;
  ctaHref?: string;
};

type ReviewCard = {
  _id: string;
  productId: string;
  productName: string;
  productSlug: string;
  customerName: string;
  rating: number;
  title?: string;
  body: string;
  createdAt: number;
};

type HomeData = {
  content: {
    announcement: { text: string; active: boolean; linkLabel?: string; linkHref?: string };
    hero: {
      eyebrow?: string;
      heading: string;
      highlight?: string;
      description: string;
      image?: string;
      secondaryImage?: string;
      primaryCta?: { label: string; href: string };
      secondaryCta?: { label: string; href: string };
      active: boolean;
    };
    about: {
      title: string;
      description: string;
      image?: string;
      points: { title: string; description: string }[];
    };
    whyChoose: { title: string; description?: string; items: { title: string; description: string }[] };
    testimonials: { title: string; description?: string; items: { name: string; location?: string; text: string; rating: number }[] };
    social: { title: string; handle?: string; instagramUrl?: string; images: string[] };
    newsletter: { title: string; description?: string };
    footer: { description?: string; copyright?: string };
    sections: Record<string, boolean>;
  };
  featuredCategories: CategoryCard[];
  featuredProducts: ProductCardData[];
  newArrivals: ProductCardData[];
  bestSellers: ProductCardData[];
  banners: BannerCard[];
  offers: OfferCard[];
  collections: CollectionCard[];
  reviews: ReviewCard[];
  store: { storeName?: string; tagline?: string; shippingCharge?: number; freeShippingThreshold?: number; whatsappNumber?: string } | null;
};

const THEME_BG: Record<string, string> = {
  plum: "bg-plum text-cream",
  crimson: "bg-crimson text-cream",
  sunshine: "bg-sunshine text-espresso",
  espresso: "bg-espresso text-cream",
  cream: "bg-card text-fg",
};

const ACCENT_BG: Record<string, string> = {
  plum: "bg-plum text-cream",
  crimson: "bg-crimson text-cream",
  sunshine: "bg-sunshine text-espresso",
  espresso: "bg-espresso text-cream",
};

function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={cn("h-3.5 w-3.5", n <= Math.round(rating) ? "fill-sunshine text-sunshine" : "text-fg/20")} />
      ))}
    </span>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  className,
  light = false,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: { label: string; href: string };
  className?: string;
  light?: boolean;
}) {
  return (
    <div className={cn("flex flex-col gap-5 md:flex-row md:items-end md:justify-between", className)}>
      <div className="max-w-2xl">
        {eyebrow ? <p className={cn("eyebrow", light ? "text-sunshine" : "text-plum")}>{eyebrow}</p> : null}
        <Reveal>
          <h2 className={cn("mt-2 font-display text-4xl font-extrabold leading-[0.95] tracking-tight sm:text-5xl lg:text-[3.4rem]", light ? "text-cream" : "text-fg")}>
            {title}
          </h2>
        </Reveal>
        {description ? <p className={cn("mt-3.5 max-w-xl text-sm leading-relaxed sm:text-base", light ? "text-cream/75" : "text-muted")}>{description}</p> : null}
      </div>
      {action ? (
        <Button asChild variant={light ? "sunshine" : "outline"} className="group shrink-0 self-start md:self-auto">
          <Link href={action.href}>
            {action.label} <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </Button>
      ) : null}
    </div>
  );
}

function HeroImage({ src, alt, className }: { src?: string; alt: string; className?: string }) {
  if (!src) {
    return <div className={cn("flex items-center justify-center bg-plum/15 font-display text-2xl font-bold text-plum", className)}>FCOM Kids</div>;
  }
  return <img src={src} alt={alt} className={cn("h-full w-full object-cover", className)} />;
}

function NewsletterBanner({ title, description }: { title?: string; description?: string }) {
  const subscribe = useMutation(api.messages.subscribeNewsletter);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [joined, setJoined] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!email.trim() || loading) return;
    setLoading(true);
    try {
      const result = await subscribe({ email: email.trim(), source: "homepage" });
      toast.success(result.message);
      setEmail("");
      setJoined(true);
      setTimeout(() => setJoined(false), 4000);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Please enter a valid email address.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="container-page">
      <Reveal>
        <div className="grain relative overflow-hidden rounded-[2.2rem] bg-plum px-6 py-10 text-cream sm:px-10 sm:py-14 lg:px-16">
          <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-sunshine/90 blur-[2px]" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-crimson/60" />
          <div className="pointer-events-none absolute right-40 top-8 hidden rotate-12 rounded-2xl bg-cream px-4 py-2 font-display text-sm font-extrabold text-plum shadow-pop lg:block">
            Little fits, big joy ✦
          </div>
          <div className="relative z-10 max-w-2xl">
            <p className="eyebrow text-sunshine">The insider list</p>
            <h2 className="mt-3 font-display text-4xl font-extrabold leading-[0.95] sm:text-5xl">
              {title || "Join the FCOM family"}
            </h2>
            <p className="mt-3.5 max-w-xl text-sm leading-relaxed text-cream/80 sm:text-base">
              {description || "Be first to know about new arrivals, festive edits and exclusive offers."}
            </p>
            <form onSubmit={submit} className="mt-6 flex max-w-xl flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Mail className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-cream/60" />
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Your email address"
                  aria-label="Email address"
                  className="h-12 border-cream/20 bg-cream/10 pl-11 text-cream placeholder:text-cream/55 focus-visible:border-sunshine focus-visible:ring-sunshine/25"
                />
              </div>
              <Button type="submit" variant="sunshine" size="lg" loading={loading} className="shrink-0">
                {joined ? (
                  <>
                    <Check className="h-4 w-4" /> You&apos;re in
                  </>
                ) : (
                  <>
                    Join the list <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </form>
            <p className="mt-3 text-xs text-cream/55">No spam, only good drops. Unsubscribe anytime.</p>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

export default function HomePage() {
  const { config } = useSite();
  const home = useQuery(api.content.getHomepage, {}) as HomeData | null | undefined;

  if (home === undefined) {
    return (
      <div>
        <section className="container-page grid gap-10 py-10 lg:grid-cols-2 lg:py-16">
          <div className="space-y-5">
            <Skeleton className="h-7 w-40 rounded-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-5/6" />
            <Skeleton className="h-20 w-2/3" />
            <Skeleton className="h-5 w-full max-w-lg" />
            <Skeleton className="h-5 w-4/5 max-w-lg" />
            <div className="flex gap-3 pt-2">
              <Skeleton className="h-13 w-40 rounded-full" />
              <Skeleton className="h-13 w-44 rounded-full" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Skeleton className="row-span-2 h-full min-h-[380px] rounded-[2rem]" />
            <Skeleton className="h-[180px] rounded-[2rem]" />
            <Skeleton className="h-[180px] rounded-[2rem]" />
          </div>
        </section>
      </div>
    );
  }

  if (home === null) {
    return (
      <div className="container-page py-24">
        <EmptyState
          icon={<Sparkles className="h-6 w-6" />}
          title="The storefront is getting dressed"
          description="Homepage content hasn't been configured yet. Run the seed or add content from the admin dashboard."
          action={
            <Button asChild variant="plum">
              <Link href="/shop">Browse products</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const { content } = home;
  const sections = content.sections ?? {};
  const hero = content.hero;
  const layout = config?.customisation?.heroLayout ?? "editorial";
  const heading = hero.heading || "Big comfort for little trendsetters.";
  const highlight = hero.highlight?.trim();
  const highlightIndex = highlight ? heading.toLowerCase().lastIndexOf(highlight.toLowerCase()) : -1;
  const headingBefore = highlightIndex >= 0 ? heading.slice(0, highlightIndex) : heading;
  const headingAfter = highlightIndex >= 0 ? heading.slice(highlightIndex + (highlight?.length ?? 0)) : "";

  const featured = home.featuredProducts.length ? home.featuredProducts : home.newArrivals;
  const categories = home.featuredCategories ?? [];
  const collections = home.collections ?? [];
  const reviews = home.reviews ?? [];
  const whyItems = content.whyChoose?.items ?? [];
  const whyIcons = [Heart, Shirt, Sparkles, Leaf, Wallet];
  const whyColors = ["bg-plum text-cream", "bg-sunshine text-espresso", "bg-crimson text-cream", "bg-espresso text-cream", "bg-card text-fg"];
  const threshold = config?.freeShippingThreshold ?? home.store?.freeShippingThreshold ?? 999;

  const trustItems = [
    `Free shipping on orders above ${formatINR(threshold)}`,
    "Secure payments · UPI, cards, COD",
    "Thoughtfully made for all-day comfort",
    "Fresh drops every season",
    "Playful colours, timeless denim",
  ];
  const ribbonWords = ["Comfy", "Cloud-soft", "Playproof", "Kid-approved", "Seriously soft", "Fashion Comfort"];

  const socialUrl = content.social?.instagramUrl || config?.social?.instagram || "https://www.instagram.com/";
  const socialHandle = content.social?.handle || "@fcomkids";

  return (
    <div className="overflow-hidden">
      {/* ── Hero ─────────────────────────────────────────────────────── */}
      {sections.hero !== false && hero.active !== false && (
        <section className="relative pb-10 pt-8 sm:pb-16 sm:pt-12 lg:pb-20 lg:pt-16">
          <div className="pointer-events-none absolute inset-0 -z-10">
            <div className="absolute -left-32 top-20 h-96 w-96 rounded-full bg-sunshine/20 blur-3xl" />
            <div className="absolute -right-24 top-0 h-[28rem] w-[28rem] rounded-full bg-plum/15 blur-3xl" />
            <div className="absolute bottom-0 left-1/3 h-64 w-64 rounded-full bg-crimson/10 blur-3xl" />
            <svg className="absolute inset-0 h-full w-full opacity-[0.35]" aria-hidden="true">
              <pattern id="hero-dots" width="28" height="28" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1.2" fill="currentColor" className="text-fg/25" />
              </pattern>
              <rect width="100%" height="100%" fill="url(#hero-dots)" />
            </svg>
          </div>

          <div
            className={cn(
              "container-page grid items-center gap-10 lg:gap-14",
              layout === "centered" ? "max-w-5xl text-center" : "lg:grid-cols-[1.05fr_0.95fr]",
              layout === "split" && "lg:grid-cols-2",
            )}
          >
            <div className={cn(layout === "centered" && "flex flex-col items-center")}>
              <Reveal>
                <span className={cn("inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-fg shadow-sm")}>
                  <span className="h-2 w-2 animate-pulse rounded-full bg-crimson" />
                  {hero.eyebrow || "FCOM Kids · Madurai"}
                </span>
              </Reveal>

              <h1 className="mt-5 font-display text-[2.65rem] font-extrabold leading-[0.92] tracking-[-0.04em] text-fg sm:text-6xl lg:text-[4.35rem] xl:text-[4.9rem]">
                <SplitText text={headingBefore.trim()} />{" "}
                {highlightIndex >= 0 && highlight ? (
                  <span className="relative inline-block whitespace-nowrap text-plum">
                    <SplitText text={highlight} delay={0.2} />
                    <svg viewBox="0 0 300 22" preserveAspectRatio="none" className="absolute -bottom-1.5 left-0 h-3 w-full text-sunshine sm:-bottom-2 sm:h-4" aria-hidden="true">
                      <path d="M4 14 C60 4 130 22 190 10 C240 2 275 12 296 8" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
                    </svg>
                  </span>
                ) : null}
                {headingAfter.trim() ? <SplitText text={` ${headingAfter.trim()}`} delay={0.25} /> : null}
              </h1>

              <BlurText
                text={hero.description}
                className={cn("mt-6 max-w-xl text-base leading-relaxed text-muted sm:text-lg", layout === "centered" && "mx-auto")}
                delay={0.2}
              />

              <Reveal delay={0.15} className={cn("mt-8 flex flex-wrap items-center gap-3", layout === "centered" && "justify-center")}>
                <Magnetic strength={0.18}>
                  <Button asChild size="lg" variant="plum" className="group px-7">
                    <Link href={hero.primaryCta?.href || "/shop"}>
                      {hero.primaryCta?.label || "Shop Now"}
                      <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                    </Link>
                  </Button>
                </Magnetic>
                <Button asChild size="lg" variant="outline" className="bg-bg/60 backdrop-blur">
                  <Link href={hero.secondaryCta?.href || "/collections"}>
                    {hero.secondaryCta?.label || "Explore Collections"}
                  </Link>
                </Button>
              </Reveal>

              <Reveal delay={0.25}>
                <div className={cn("mt-9 flex flex-wrap items-center gap-x-7 gap-y-4", layout === "centered" && "justify-center")}>
                  <div className="flex items-center gap-3">
                    <div className="flex -space-x-2.5">
                      {["bg-plum", "bg-sunshine", "bg-crimson", "bg-espresso"].map((color, index) => (
                        <span key={color} className={cn("flex h-9 w-9 items-center justify-center rounded-full border-2 border-bg text-[10px] font-extrabold text-cream", color)}>
                          {["PS", "KR", "DM", "+"][index]}
                        </span>
                      ))}
                    </div>
                    <div>
                      <Stars rating={5} />
                      <p className="mt-0.5 text-xs font-semibold text-muted">Loved by parents across India</p>
                    </div>
                  </div>
                  <div className="h-9 w-px bg-border max-sm:hidden" />
                  <div>
                    <p className="font-display text-2xl font-extrabold leading-none text-fg">100%</p>
                    <p className="mt-1 text-xs font-semibold text-muted">Comfort-first fabrics</p>
                  </div>
                </div>
              </Reveal>
            </div>

            {/* Hero visual collage */}
            <div className="relative mx-auto w-full max-w-[560px]">
              <Reveal delay={0.1}>
                <TiltCard intensity={5} className="relative">
                  <div className="relative overflow-hidden rounded-[2.4rem] border-[6px] border-card bg-fg/5 shadow-pop">
                    <HeroImage src={hero.image} alt="FCOM Kids new season" className="aspect-[4/5] sm:aspect-[5/5.6]" />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-espresso/40 via-transparent to-transparent" />
                    <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3">
                      <div className="rounded-2xl bg-cream/95 px-4 py-2.5 text-espresso shadow-soft backdrop-blur">
                        <p className="eyebrow text-plum">New season</p>
                        <p className="font-display text-lg font-extrabold leading-tight">The Comfort Drop</p>
                      </div>
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sunshine text-espresso shadow-soft">
                        <ArrowUpRight className="h-5 w-5" />
                      </span>
                    </div>
                  </div>
                </TiltCard>
              </Reveal>

              <Reveal delay={0.3} className="absolute -bottom-7 -left-2 w-36 sm:-left-8 sm:w-44 lg:-left-12">
                <div className="rotate-[-6deg] overflow-hidden rounded-[1.6rem] border-[5px] border-bg bg-card shadow-pop">
                  <HeroImage src={hero.secondaryImage} alt="Fashion Comfort" className="aspect-square" />
                </div>
              </Reveal>

              <div className="absolute -right-3 -top-4 hidden h-20 w-20 animate-spin-slow items-center justify-center rounded-full border-2 border-dashed border-plum/50 sm:flex lg:-right-6">
                <Sparkles className="h-7 w-7 text-plum" />
              </div>

              <Reveal delay={0.4} className="absolute -right-2 bottom-16 sm:-right-6 sm:bottom-24">
                <div className="rotate-6 rounded-2xl border border-border bg-card px-3.5 py-2.5 shadow-pop">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-plum/10 text-plum">
                      <Truck className="h-4 w-4" />
                    </span>
                    <div className="leading-tight">
                      <p className="text-[11px] font-extrabold text-fg">Free shipping</p>
                      <p className="text-[10px] text-muted">on orders {formatINR(threshold)}+</p>
                    </div>
                  </div>
                </div>
              </Reveal>
            </div>
          </div>
        </section>
      )}

      {/* ── Crossed ribbon ticker ────────────────────────────────────── */}
      <RibbonTicker topItems={trustItems} bottomItems={ribbonWords} />

      {/* ── Categories ───────────────────────────────────────────────── */}
      {sections.categories !== false && categories.length > 0 && (
        <section className="container-page py-16 sm:py-20">
          <SectionHeading
            eyebrow="Shop by category"
            title="Find their next favourite."
            description="From everyday denim to festive co-ord sets — every piece is picked for comfort first and playful style always."
            action={{ label: "View all styles", href: "/shop" }}
          />
          <div className="mt-9 grid grid-cols-2 gap-3.5 sm:gap-4 md:grid-cols-4">
            {categories.slice(0, 8).map((category, index) => (
              <Reveal key={category._id} delay={index * 0.04}>
                <Link
                  href={`/shop?category=${category.slug}`}
                  className={cn(
                    "group relative flex h-full flex-col overflow-hidden rounded-[1.6rem] border border-border bg-card shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:shadow-pop",
                    index === 0 && "md:col-span-2 md:row-span-2",
                    index === 5 && "md:col-span-2",
                  )}
                >
                  <div className={cn("relative overflow-hidden", index === 0 ? "aspect-[4/3] md:aspect-[4/4.1]" : "aspect-[4/3]")}>
                    {category.image ? (
                      <img src={category.image} alt={category.name} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-espresso/55 via-transparent to-transparent opacity-70" />
                    <span className="absolute left-3 top-3 rounded-full bg-bg/90 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-fg backdrop-blur">
                      0{index + 1}
                    </span>
                  </div>
                  <div className="flex flex-1 items-center justify-between gap-3 px-4 py-4">
                    <div>
                      <h3 className={cn("font-display font-extrabold leading-tight text-fg", index === 0 ? "text-2xl" : "text-base sm:text-lg")}>{category.name}</h3>
                      {index === 0 || index === 5 ? <p className="mt-1 text-xs text-muted sm:text-sm">{category.description}</p> : null}
                    </div>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-fg/5 text-fg transition group-hover:bg-plum group-hover:text-cream">
                      <ChevronRight className="h-4 w-4" />
                    </span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {sections.categories !== false && categories.length > 0 ? <CategoryTextMarquee categories={categories} /> : null}

      {/* ── Featured / New arrivals / Best sellers ──────────────────── */}
      {(sections.newArrivals !== false || sections.bestSellers !== false) && (
        <section className="relative py-16 sm:py-20">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[65%] bg-card/60" />
          <div className="container-page relative">
            <Tabs defaultValue="featured">
              <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
                <div>
                  <p className="eyebrow text-plum">Parent-approved picks</p>
                  <Reveal>
                    <h2 className="mt-2 max-w-xl font-display text-4xl font-extrabold leading-[0.95] tracking-tight sm:text-5xl">Fresh fits for busy little days.</h2>
                  </Reveal>
                </div>
                <TabsList className="self-start">
                  <TabsTrigger value="featured">Featured</TabsTrigger>
                  {sections.newArrivals !== false && <TabsTrigger value="new">New arrivals</TabsTrigger>}
                  {sections.bestSellers !== false && <TabsTrigger value="best">Best sellers</TabsTrigger>}
                </TabsList>
              </div>

              <TabsContent value="featured" className="mt-8">
                {featured.length ? (
                  <ProductGrid products={featured.slice(0, 8)} revealOnScroll />
                ) : (
                  <EmptyState title="No products yet" description="Add and publish products from the admin dashboard." />
                )}
              </TabsContent>
              {sections.newArrivals !== false && (
                <TabsContent value="new" className="mt-8">
                  {home.newArrivals.length ? (
                    <ProductGrid products={home.newArrivals.slice(0, 8)} revealOnScroll />
                  ) : (
                    <EmptyState title="No new arrivals yet" description="Mark products as new arrivals in the admin dashboard." />
                  )}
                </TabsContent>
              )}
              {sections.bestSellers !== false && (
                <TabsContent value="best" className="mt-8">
                  {home.bestSellers.length ? (
                    <ProductGrid products={home.bestSellers.slice(0, 8)} revealOnScroll />
                  ) : (
                    <EmptyState title="No best sellers yet" description="Flag best sellers in the admin dashboard." />
                  )}
                </TabsContent>
              )}
            </Tabs>

            <Reveal className="mt-10 flex justify-center">
              <Button asChild variant="outline" className="group">
                <Link href="/shop">
                  Browse the full collection
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                </Link>
              </Button>
            </Reveal>
          </div>
        </section>
      )}

      {/* ── Promo banners ────────────────────────────────────────────── */}
      {sections.promo !== false && home.banners.length > 0 && (
        <section className="container-page py-8 sm:py-12">
          <div className="grid gap-5 lg:grid-cols-2">
            {home.banners.slice(0, 2).map((banner, index) => (
              <Reveal key={banner._id} delay={index * 0.08}>
                <div className={cn("grain group relative flex min-h-[380px] flex-col justify-between overflow-hidden rounded-[2.2rem] p-6 shadow-soft sm:min-h-[440px] sm:p-9", THEME_BG[banner.theme] ?? THEME_BG.plum)}>
                  <div className="absolute inset-0">
                    {banner.image ? (
                      <img src={banner.image} alt={banner.title} loading="lazy" className="h-full w-full object-cover opacity-70 transition duration-700 group-hover:scale-105" />
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-espresso/85 via-espresso/30 to-transparent" />
                  </div>
                  <div className="relative z-10 flex items-start justify-between gap-3">
                    {banner.badge ? <Badge variant="sunshine" className="text-[11px]">{banner.badge}</Badge> : <span />}
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-cream/95 text-espresso">
                      <Tag className="h-5 w-5" />
                    </span>
                  </div>
                  <div className="relative z-10 max-w-md text-cream">
                    {banner.subtitle ? <p className="eyebrow text-sunshine">{banner.subtitle}</p> : null}
                    <h3 className="mt-2 font-display text-4xl font-extrabold leading-[0.93] sm:text-5xl">{banner.title}</h3>
                    {banner.description ? <p className="mt-3 text-sm leading-relaxed text-cream/80 sm:text-base">{banner.description}</p> : null}
                    <Button asChild variant="sunshine" className="group/btn mt-6">
                      <Link href={banner.ctaHref || "/shop"}>
                        {banner.ctaLabel || "Shop now"}
                        <ArrowRight className="h-4 w-4 transition group-hover/btn:translate-x-1" />
                      </Link>
                    </Button>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* ── Featured collections ────────────────────────────────────── */}
      {sections.featuredCollections !== false && collections.length > 0 && (
        <section className="container-page py-16 sm:py-20">
          <SectionHeading
            eyebrow="Curated for you"
            title="Collections made for every kind of day."
            description="Playground-ready, party-ready, picture-ready — pick a mood and we’ve got the outfit sorted."
            action={{ label: "All collections", href: "/collections" }}
          />
          <div className="mt-9 grid gap-4 md:grid-cols-2">
            {collections.slice(0, 4).map((collection, index) => (
              <Reveal key={collection._id} delay={index * 0.07}>
                <Link
                  href={`/collections/${collection.slug}`}
                  className={cn(
                    "group relative flex h-full min-h-[320px] flex-col justify-between overflow-hidden rounded-[2rem] border border-border bg-card p-6 shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:shadow-pop sm:min-h-[360px] sm:p-8",
                    index === 0 && "md:col-span-2 md:min-h-[320px] md:flex-row md:items-center",
                  )}
                >
                  <div className={cn("absolute inset-0", index === 0 ? "md:left-1/2" : "")}>
                    {collection.image ? (
                      <img src={collection.image} alt={collection.title} loading="lazy" className="h-full w-full object-cover opacity-90 transition duration-700 group-hover:scale-105" />
                    ) : (
                      <div className={cn("h-full w-full", ACCENT_BG[["plum", "crimson", "sunshine", "espresso"][index % 4]])} />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-espresso/85 via-espresso/35 to-espresso/5" />
                  </div>
                  <div className="relative z-10 flex items-center justify-between gap-2">
                    {collection.badge ? <Badge variant="sunshine">{collection.badge}</Badge> : <span />}
                    <span className="inline-flex items-center gap-1 rounded-full bg-cream/90 px-2.5 py-1 text-[11px] font-bold text-espresso">
                      {collection.productCount} {collection.productCount === 1 ? "style" : "styles"}
                    </span>
                  </div>
                  <div className={cn("relative z-10 max-w-md text-cream", index === 0 && "md:max-w-sm")}>
                    {collection.previewImages && collection.previewImages.length > 0 ? (
                      <div className="mb-4 flex -space-x-3 md:hidden">
                        {collection.previewImages.slice(0, 3).map((img, i) => (
                          <img key={i} src={img} alt="" className="h-12 w-12 rounded-full border-2 border-cream object-cover" />
                        ))}
                      </div>
                    ) : null}
                    <h3 className="font-display text-3xl font-extrabold leading-[0.95] sm:text-4xl">{collection.title}</h3>
                    {collection.description ? <p className="mt-2.5 text-sm leading-relaxed text-cream/80">{collection.description}</p> : null}
                    <span className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-sunshine">
                      Explore collection <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </span>
                  </div>
                  {index === 0 && collection.previewImages && collection.previewImages.length > 0 ? (
                    <div className="relative z-10 hidden shrink-0 md:flex md:items-center md:gap-3">
                      {collection.previewImages.slice(0, 3).map((img, i) => (
                        <div key={i} className={cn("overflow-hidden rounded-2xl border-4 border-cream/90 bg-card shadow-pop", i === 1 ? "h-44 w-32 -translate-y-4" : "h-36 w-28")}>
                          <img src={img} alt="" className="h-full w-full object-cover" />
                        </div>
                      ))}
                    </div>
                  ) : null}
                </Link>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* ── Offers ──────────────────────────────────────────────────── */}
      {home.offers.length > 0 && (
        <section className="container-page pb-6">
          <div className="grid gap-4 sm:grid-cols-2">
            {home.offers.slice(0, 2).map((offer, index) => (
              <Reveal key={offer._id} delay={index * 0.06}>
                <div className={cn("flex h-full flex-col justify-between gap-4 rounded-[1.8rem] border border-dashed p-6 sm:flex-row sm:items-center", index === 0 ? "border-plum/40 bg-plum/8" : "border-sunshine/60 bg-sunshine/15")}>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {offer.badge ? <Badge variant={index === 0 ? "plum" : "sunshine"}>{offer.badge}</Badge> : null}
                      <span className="font-display text-lg font-extrabold text-fg">{offer.title}</span>
                    </div>
                    {offer.subtitle ? <p className="mt-1.5 font-semibold text-fg">{offer.subtitle}</p> : null}
                    {offer.description ? <p className="mt-1 text-sm leading-relaxed text-muted">{offer.description}</p> : null}
                  </div>
                  <Button asChild variant={index === 0 ? "plum" : "sunshine"} className="shrink-0 self-start sm:self-center">
                    <Link href={offer.ctaHref || "/shop"}>{offer.ctaLabel || "Shop now"}</Link>
                  </Button>
                </div>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* ── Why choose ──────────────────────────────────────────────── */}
      {sections.whyChoose !== false && whyItems.length > 0 && (
        <section className="container-page py-16 sm:py-20">
          <SectionHeading
            eyebrow="The FCOM difference"
            title={content.whyChoose?.title || "Why choose FCOM Kids?"}
            description={content.whyChoose?.description || "Five reasons parents keep coming back to FCOM – Fashion Comfort."}
          />
          <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {whyItems.map((item, index) => {
              const Icon = whyIcons[index % whyIcons.length];
              const activeIndex = Math.min(index, 4);
              return (
                <Reveal key={`${item.title}-${index}`} delay={index * 0.05}>
                  <div className={cn("flex h-full flex-col rounded-[1.6rem] border border-border p-5 shadow-sm transition duration-300 hover:-translate-y-1.5 hover:shadow-pop", whyColors[activeIndex])}>
                    <div className="flex items-center justify-between">
                      <span className={cn("flex h-11 w-11 items-center justify-center rounded-2xl", activeIndex === 1 ? "bg-espresso text-cream" : activeIndex === 4 ? "bg-plum text-cream" : "bg-cream/20")}>
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="font-display text-2xl font-extrabold opacity-35">0{index + 1}</span>
                    </div>
                    <h3 className="mt-5 font-display text-xl font-extrabold leading-tight">{item.title}</h3>
                    <p className={cn("mt-2 text-sm leading-relaxed", activeIndex === 4 ? "text-muted" : "opacity-80")}>{item.description}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </section>
      )}

      {/* ── About ───────────────────────────────────────────────────── */}
      {sections.about !== false && content.about && (
        <section className="relative py-12 sm:py-16">
          <div className="container-page">
            <div className="grain relative overflow-hidden rounded-[2.4rem] bg-card p-5 shadow-soft sm:p-8 lg:p-12">
              <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
                <Reveal className="order-2 lg:order-1">
                  <div className="relative mx-auto max-w-[480px]">
                    <div className="overflow-hidden rounded-[2rem] border-[6px] border-bg shadow-pop">
                      {content.about.image ? (
                        <img src={content.about.image} alt={content.about.title} loading="lazy" className="aspect-[5/5.4] w-full object-cover" />
                      ) : (
                        <div className="aspect-square bg-plum/10" />
                      )}
                    </div>
                    <div className="absolute -bottom-5 -right-3 flex items-center gap-2 rounded-2xl bg-sunshine px-4 py-3 text-espresso shadow-pop sm:-right-5">
                      <Gem className="h-5 w-5" />
                      <div className="leading-tight">
                        <p className="font-display text-sm font-extrabold">Fashion Comfort</p>
                        <p className="text-[10px] font-bold uppercase tracking-wider opacity-70">Madurai, TN</p>
                      </div>
                    </div>
                  </div>
                </Reveal>
                <div className="order-1 lg:order-2">
                  <Badge variant="plum">Our story</Badge>
                  <h2 className="mt-4 font-display text-4xl font-extrabold leading-[0.95] text-fg sm:text-5xl">{content.about.title}</h2>
                  <p className="mt-4 text-sm leading-relaxed text-muted sm:text-base">{content.about.description}</p>
                  <div className="mt-6 space-y-3">
                    {(content.about.points ?? []).map((point, index) => (
                      <div key={`${point.title}-${index}`} className="flex gap-3 rounded-2xl border border-border bg-bg/60 p-3.5">
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-plum text-cream">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                        <div>
                          <p className="text-sm font-bold text-fg">{point.title}</p>
                          <p className="mt-0.5 text-sm text-muted">{point.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <Button asChild variant="plum" className="group mt-6">
                    <Link href="/about">
                      Read our story <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ── Reviews / testimonials ──────────────────────────────────── */}
      {sections.reviews !== false && (
        <section className="relative bg-espresso py-16 text-cream sm:py-20">
          <ScallopDivider color="var(--bg)" flip className="absolute -top-[41px] left-0 sm:-top-[59px]" />
          <div className="container-page">
            <SectionHeading
              light
              eyebrow="Real words from parents"
              title={content.testimonials?.title || "Loved by parents & little ones"}
              description={content.testimonials?.description || "Honest reviews from families who dress their little ones in FCOM."}
            />
            <div className="mt-9 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {reviews.length > 0
                ? reviews.slice(0, 6).map((review, index) => (
                    <Reveal key={review._id} delay={index * 0.05}>
                      <figure className="flex h-full flex-col rounded-[1.6rem] border border-cream/15 bg-cream/[0.06] p-5 backdrop-blur-sm">
                        <Stars rating={review.rating} />
                        {review.title ? <figcaption className="mt-3 font-display text-lg font-bold leading-snug text-cream">{review.title}</figcaption> : null}
                        <blockquote className="mt-2 flex-1 text-sm leading-relaxed text-cream/75">“{review.body}”</blockquote>
                        <div className="mt-5 flex items-center justify-between gap-3 border-t border-cream/10 pt-4">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-plum font-display text-xs font-extrabold text-cream">
                              {review.customerName.slice(0, 2).toUpperCase()}
                            </span>
                            <div className="leading-tight">
                              <p className="text-sm font-bold text-cream">{review.customerName}</p>
                              <p className="mt-0.5 text-[11px] text-cream/55">Verified buyer</p>
                            </div>
                          </div>
                          <Link href={`/product/${review.productSlug}`} className="max-w-[45%] truncate text-[11px] font-semibold text-sunshine hover:underline">
                            {review.productName}
                          </Link>
                        </div>
                      </figure>
                    </Reveal>
                  ))
                : (content.testimonials?.items ?? []).slice(0, 6).map((item, index) => (
                    <Reveal key={`${item.name}-${index}`} delay={index * 0.05}>
                      <figure className="flex h-full flex-col rounded-[1.6rem] border border-cream/15 bg-cream/[0.06] p-5 backdrop-blur-sm">
                        <Stars rating={item.rating} />
                        <blockquote className="mt-3 flex-1 font-display text-lg font-semibold leading-snug text-cream/90">“{item.text}”</blockquote>
                        <figcaption className="mt-5 border-t border-cream/10 pt-4">
                          <p className="text-sm font-bold text-cream">{item.name}</p>
                          {item.location ? <p className="mt-0.5 text-[11px] text-cream/55">{item.location}</p> : null}
                        </figcaption>
                      </figure>
                    </Reveal>
                  ))}
            </div>
            {reviews.length === 0 && content.testimonials?.description ? (
              <p className="mt-5 text-center text-xs text-cream/50">{content.testimonials.description}</p>
            ) : null}
          </div>
          <ScallopDivider color="var(--bg)" className="absolute -bottom-[41px] left-0 sm:-bottom-[59px]" />
        </section>
      )}

      {/* ── Social gallery ──────────────────────────────────────────── */}
      {sections.social !== false && content.social && (content.social.images ?? []).length > 0 && (
        <section className="container-page py-16 sm:py-24">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow text-plum">On the gram</p>
              <Reveal>
                <h2 className="mt-2 font-display text-4xl font-extrabold leading-[0.95] sm:text-5xl">{content.social.title || "Follow the fun"}</h2>
              </Reveal>
              <p className="mt-2 text-sm text-muted">Tag us in your little one’s FCOM looks — <span className="font-bold text-plum">{socialHandle}</span></p>
            </div>
            <Button asChild variant="outline" className="group self-start">
              <a href={socialUrl} target="_blank" rel="noreferrer">
                <InstagramIcon className="h-4 w-4" /> Follow on Instagram
              </a>
            </Button>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {content.social.images.slice(0, 6).map((image, index) => (
              <Reveal key={`${image.slice(0, 24)}-${index}`} delay={index * 0.04}>
                <a
                  href={socialUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(
                    "group relative block overflow-hidden rounded-[1.4rem] bg-fg/5 shadow-sm transition duration-300 hover:-translate-y-1.5 hover:shadow-pop",
                    index % 2 === 1 ? "sm:translate-y-4" : "",
                  )}
                >
                  <img src={image} alt={`FCOM Kids on Instagram ${index + 1}`} loading="lazy" className="aspect-square w-full object-cover transition duration-700 group-hover:scale-110" />
                  <div className="absolute inset-0 flex items-center justify-center bg-espresso/45 opacity-0 backdrop-blur-[1px] transition group-hover:opacity-100">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-cream text-espresso">
                      <InstagramIcon className="h-5 w-5" />
                    </span>
                  </div>
                </a>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* ── Newsletter ──────────────────────────────────────────────── */}
      {sections.newsletter !== false && (
        <div className="pb-16 pt-2 sm:pb-20">
          <NewsletterBanner title={content.newsletter?.title} description={content.newsletter?.description} />
        </div>
      )}
    </div>
  );
}
