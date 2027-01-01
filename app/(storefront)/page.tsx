"use client";

import { api } from "@/convex/_generated/api";
import { ProductGrid, type ProductCardData } from "@/components/site/product-card";
import { Drift, SewnText, ThreadStatement, Unveil } from "@/components/scroll";
import { useSite } from "@/components/site-provider";
import { Button, EmptyState, Input, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui";
import { cn, formatINR } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import { ArrowRight, Check, Heart, Leaf, RefreshCcw, ShieldCheck, Shirt, Sparkles, Star, Truck, Wallet } from "lucide-react";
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
  reviews: ReviewCard[];
  store: { storeName?: string; tagline?: string; shippingCharge?: number; freeShippingThreshold?: number; whatsappNumber?: string } | null;
};

/** Generated placeholder art has text baked in, so show real photography until a banner photo is uploaded. */
const photoOr = (image: string | undefined, fallback: string) => (image && !image.includes("/api/placeholder") ? image : fallback);

function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={cn("h-3.5 w-3.5", n <= Math.round(rating) ? "fill-fg text-fg" : "text-fg/20")} />
      ))}
    </span>
  );
}

function SectionHeading({ title, description, action }: { title: string; description?: string; action?: { label: string; href: string } }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
      <div className="max-w-2xl">
        <h2 className="font-display text-3xl font-medium text-fg sm:text-[2.6rem]"><SewnText text={title} stitched /></h2>
        {description ? <p className="mt-3 text-base leading-relaxed text-muted">{description}</p> : null}
      </div>
      {action ? (
        <Link href={action.href} className="group inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-fg underline-offset-4 hover:underline">
          {action.label} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
        </Link>
      ) : null}
    </div>
  );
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
    <section className="bg-sunshine text-espresso">
      <div className="container-page grid gap-8 py-14 sm:py-20 lg:grid-cols-2 lg:items-center lg:gap-16">
        <div>
          <h2 className="font-display text-4xl font-medium sm:text-5xl"><SewnText text={title || "Join the FCOM family"} /></h2>
          <p className="mt-4 max-w-lg text-base leading-relaxed">
            {description || "Be first to know about new arrivals, festive edits and exclusive offers."}
          </p>
        </div>
        <form onSubmit={submit}>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Your email address"
              aria-label="Email address"
              className="h-13 flex-1 rounded-full border-transparent bg-bg px-6 text-base"
            />
            <Button type="submit" size="lg" loading={loading} className="shrink-0">
              {joined ? <><Check className="h-4 w-4" /> You&apos;re in</> : "Join the list"}
            </Button>
          </div>
          <p className="mt-3 text-sm">No spam. Unsubscribe anytime.</p>
        </form>
      </div>
    </section>
  );
}

export default function HomePage() {
  const { config } = useSite();
  const facets = useQuery(api.catalog.shopFacets, {}) as { sizes: string[] } | undefined;
  const home = useQuery(api.content.getHomepage, {}) as HomeData | null | undefined;

  if (home === undefined) {
    return (
      <div>
        <Skeleton className="h-[34rem] w-full rounded-none lg:h-[40rem]" />
        <div className="container-page grid grid-cols-2 gap-4 py-16 md:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <Skeleton key={item} className="aspect-[4/5] w-full rounded-brand" />
          ))}
        </div>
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
  const heading = hero.heading || "Big comfort for little trendsetters.";

  const featured = home.featuredProducts.length ? home.featuredProducts : home.newArrivals;
  const categories = home.featuredCategories ?? [];
  const reviews = home.reviews ?? [];
  const testimonialCards =
    reviews.length > 0
      ? reviews.slice(0, 6).map((review) => ({
          key: review._id,
          rating: review.rating,
          title: review.title,
          body: review.body,
          name: review.customerName,
          meta: "",
          productName: review.productName,
          productSlug: review.productSlug,
        }))
      : (content.testimonials?.items ?? []).slice(0, 6).map((item, index) => ({
          key: `${item.name}-${index}`,
          rating: item.rating,
          title: null as string | null,
          body: item.text,
          name: item.name,
          meta: item.location ?? "",
          productName: null as string | null,
          productSlug: null as string | null,
        }));
  const whyItems = content.whyChoose?.items ?? [];
  const whyIcons = [Heart, Shirt, Sparkles, Leaf, Wallet];
  const threshold = config?.freeShippingThreshold ?? home.store?.freeShippingThreshold ?? 999;

  const socialUrl = content.social?.instagramUrl || config?.social?.instagram || "https://www.instagram.com/";
  const socialHandle = content.social?.handle || "@fcomkids";

  const banner = home.banners[0];
  const sizes = facets?.sizes ?? [];
  const services = [
    { icon: Truck, title: "Free shipping", text: `On orders above ${formatINR(threshold)}` },
    { icon: RefreshCcw, title: "Easy exchanges", text: "Within 7 days" },
    { icon: ShieldCheck, title: "Secure payment", text: "UPI, cards and COD" },
  ];

  return (
    <div>
      {/* ── Hero ─────────────────────────────────────────────────────── */}
      {sections.hero !== false && hero.active !== false && (
        <section className="grid bg-plum text-espresso lg:h-[min(42rem,calc(100vh-9.5rem))] lg:min-h-[34rem] lg:grid-cols-[1.15fr_0.85fr_0.6fr]">
          <div className="order-2 flex flex-col justify-center px-4 py-8 sm:px-6 sm:py-14 lg:order-1 lg:px-10 xl:pl-[max(2.5rem,calc((100vw-1440px)/2+2.5rem))]">
            <h1 className="font-display text-[clamp(2.75rem,5.4vw,5.25rem)] font-medium leading-none tracking-[-0.035em]"><SewnText text={heading} /></h1>
            <p className="mt-6 max-w-md text-base font-medium leading-relaxed sm:text-lg">{hero.description}</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-3">
              <Button asChild size="lg" className="px-9">
                <Link href={hero.primaryCta?.href || "/shop"}>{hero.primaryCta?.label || "Shop now"}</Link>
              </Button>
              <Link href={hero.secondaryCta?.href || "/collections"} className="inline-flex min-h-11 items-center text-[15px] font-semibold underline underline-offset-4 hover:no-underline">
                {hero.secondaryCta?.label || "Explore collections"}
              </Link>
            </div>
          </div>
          <div className="order-1 h-[19rem] overflow-hidden sm:h-[34rem] lg:order-2 lg:h-auto lg:min-h-0">
            <img src={photoOr(hero.image, "/products/3-pieces-multicolor-denim-shirt.jpg")} alt="Child wearing an FCOM outfit" fetchPriority="high" className="h-full w-full object-cover object-[50%_22%]" />
          </div>
          <div className="order-3 hidden overflow-hidden lg:block lg:min-h-0">
            <img src={photoOr(hero.secondaryImage, "/products/shacket.jpg")} alt="Child wearing an FCOM layered look" className="h-full w-full object-cover object-[50%_60%]" />
          </div>
        </section>
      )}

      <section aria-label="Store services" className="border-b border-border">
        <ul className="container-page grid grid-cols-3 gap-3 py-5 sm:py-6">
          {services.map((item) => (
            <li key={item.title} className="flex flex-col items-center gap-2 text-center sm:flex-row sm:justify-center sm:gap-3 sm:text-left">
              <item.icon className="h-5 w-5 shrink-0" strokeWidth={1.75} />
              <span>
                <span className="block text-[13px] font-semibold sm:text-sm">{item.title}</span>
                <span className="block text-xs text-muted sm:text-[13px]">{item.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* ── Categories ───────────────────────────────────────────────── */}
      {sections.categories !== false && categories.length > 0 && (
        <section className="container-page pt-14 sm:pt-20">
          <SectionHeading title="Shop by category" action={{ label: "View all styles", href: "/shop" }} />
          <div className="hide-scrollbar -mx-4 mt-7 grid snap-x snap-mandatory scroll-px-4 auto-cols-[42%] grid-flow-col gap-3 overflow-x-auto px-4 sm:mx-0 sm:auto-cols-auto sm:grid-flow-row sm:grid-cols-4 sm:gap-5 sm:overflow-visible sm:px-0">
            {categories.slice(0, 8).map((category, index) => (
              <Link key={category._id} href={`/shop?category=${category.slug}`} className="group snap-start">
                <Unveil className="aspect-[4/5] overflow-hidden rounded-brand bg-card" delay={(index % 4) * 0.08}>
                  {category.image ? (
                    <img src={category.image} alt="" loading="lazy" className="h-full w-full object-cover object-top transition duration-700 group-hover:scale-[1.04]" />
                  ) : null}
                </Unveil>
                <h3 className="mt-3 font-display text-lg font-medium underline-offset-4 group-hover:underline sm:text-xl">{category.name}</h3>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ── Shop by size ─────────────────────────────────────────────── */}
      {sizes.length > 0 && (
        <section className="container-page pt-14 sm:pt-20">
          <div className="grid gap-6 rounded-brand bg-card p-6 sm:p-10 lg:grid-cols-[0.6fr_1.4fr] lg:items-center">
            <div>
              <h2 className="font-display text-2xl font-medium sm:text-3xl"><SewnText text="Shop by size" stitched /></h2>
              <p className="mt-2 text-base text-muted">Go straight to styles that fit.</p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {sizes.map((size) => (
                <Link key={size} href={`/shop?sizes=${encodeURIComponent(size)}`} className="inline-flex h-12 items-center rounded-full bg-bg px-5 text-sm font-semibold text-fg transition hover:bg-fg hover:text-bg">
                  {size}
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── Featured / New arrivals / Best sellers ──────────────────── */}
      {(sections.newArrivals !== false || sections.bestSellers !== false) && (
        <section className="container-page py-14 sm:py-20">
          <SectionHeading title="Fresh fits for busy little days" action={{ label: "Browse everything", href: "/shop" }} />
          <Tabs defaultValue="featured" className="mt-5">
            <TabsList className="hide-scrollbar w-full overflow-x-auto overflow-y-hidden">
              <TabsTrigger value="featured">Featured</TabsTrigger>
              {sections.newArrivals !== false && <TabsTrigger value="new">New arrivals</TabsTrigger>}
              {sections.bestSellers !== false && <TabsTrigger value="best">Best sellers</TabsTrigger>}
            </TabsList>
            {[
              { value: "featured", products: featured, show: true },
              { value: "new", products: home.newArrivals, show: sections.newArrivals !== false },
              { value: "best", products: home.bestSellers, show: sections.bestSellers !== false },
            ]
              .filter((tab) => tab.show)
              .map((tab) => (
                <TabsContent key={tab.value} value={tab.value} className="mt-7">
                  {tab.products.length ? (
                    <ProductGrid products={tab.products.slice(0, 8)} revealOnScroll />
                  ) : (
                    <EmptyState title="Nothing here just yet" description="New styles are on the way. Browse the full shop in the meantime." />
                  )}
                </TabsContent>
              ))}
          </Tabs>
        </section>
      )}

      {/* ── Statement ────────────────────────────────────────────────── */}
      <ThreadStatement text="Made for climbing, spinning, hiding and growing. Fashion that feels like comfort." backdrop="Fashion Comfort" />

      {/* ── Promo banner ─────────────────────────────────────────────── */}
      {sections.promo !== false && banner && (
        <section className="grid bg-espresso text-cream md:grid-cols-2">
          <div className="h-80 overflow-hidden sm:h-[26rem] md:h-[36rem]">
            <Drift>
              <img src={photoOr(banner.image, "/images/girls-collection.jpg")} alt="" loading="lazy" className="h-full w-full object-cover object-[50%_25%]" />
            </Drift>
          </div>
          <div className="flex flex-col items-start justify-center px-4 py-12 sm:px-10 sm:py-20 lg:px-20">
            <h2 className="font-display text-4xl font-medium sm:text-5xl lg:text-6xl"><SewnText text={banner.title} stitched /></h2>
            {banner.description ? <p className="mt-5 max-w-md text-base leading-relaxed text-cream/80 sm:text-lg">{banner.description}</p> : null}
            <Button asChild variant="sunshine" size="lg" className="mt-8">
              <Link href={banner.ctaHref || "/shop"}>{banner.ctaLabel || "Shop now"}</Link>
            </Button>
          </div>
        </section>
      )}

      {/* ── Offers ──────────────────────────────────────────────────── */}
      {home.offers.length > 0 && (
        <section className="container-page pt-14 sm:pt-20" aria-label="Current offers">
          <div className="grid divide-y divide-border border-y border-border md:grid-cols-2 md:divide-x md:divide-y-0">
            {home.offers.slice(0, 2).map((offer) => (
              <div key={offer._id} className="flex items-center justify-between gap-6 py-7 md:px-8 md:first:pl-0 md:last:pr-0">
                <div>
                  <h2 className="font-display text-xl font-medium sm:text-2xl">{offer.title}</h2>
                  {offer.subtitle ? <p className="mt-1 font-semibold">{offer.subtitle}</p> : null}
                  {offer.description ? <p className="mt-2 text-sm leading-relaxed text-muted">{offer.description}</p> : null}
                </div>
                <Button asChild variant="outline" className="shrink-0">
                  <Link href={offer.ctaHref || "/shop"}>{offer.ctaLabel || "Shop now"}</Link>
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── About ───────────────────────────────────────────────────── */}
      {sections.about !== false && content.about && (
        <section className="container-page grid gap-8 py-14 sm:py-20 lg:grid-cols-2 lg:items-center lg:gap-20">
          <Unveil className="aspect-[4/5] max-h-[40rem] w-full overflow-hidden rounded-brand bg-card">
            <Drift>
              <img src={photoOr(content.about.image, "/images/kids-group.jpg")} alt="" loading="lazy" className="h-full w-full object-cover" />
            </Drift>
          </Unveil>
          <div>
            <h2 className="font-display text-3xl font-medium sm:text-5xl"><SewnText text={content.about.title} stitched /></h2>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted">{content.about.description}</p>
            <dl className="mt-8 max-w-xl divide-y divide-border border-y border-border">
              {(content.about.points ?? []).map((point) => (
                <div key={point.title} className="grid gap-1 py-4 sm:grid-cols-[11rem_1fr]">
                  <dt className="font-semibold text-fg">{point.title}</dt>
                  <dd className="text-muted">{point.description}</dd>
                </div>
              ))}
            </dl>
            <Button asChild variant="outline" className="mt-8">
              <Link href="/about">Read our story</Link>
            </Button>
          </div>
        </section>
      )}

      {/* ── Why choose ──────────────────────────────────────────────── */}
      {sections.whyChoose !== false && whyItems.length > 0 && (
        <section className="bg-card">
          <div className="container-page py-14 sm:py-20">
            <SectionHeading title={content.whyChoose?.title || "Why choose FCOM Kids?"} description={content.whyChoose?.description} />
            <ul className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-5">
              {whyItems.map((item, index) => {
                const Icon = whyIcons[index % whyIcons.length];
                return (
                  <li key={item.title} className="flex gap-4 lg:block">
                    <Icon className="h-6 w-6 shrink-0 text-link" strokeWidth={1.75} />
                    <div>
                      <h3 className="font-display text-lg font-medium lg:mt-4">{item.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted">{item.description}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}

      {/* ── Reviews ─────────────────────────────────────────────────── */}
      {sections.reviews !== false && testimonialCards.length > 0 && (
        <section className="container-page py-14 sm:py-20">
          <SectionHeading title={content.testimonials?.title || "Loved by parents & little ones"} />
          <div className="mt-8 grid gap-8 md:grid-cols-3 md:gap-10">
            {testimonialCards.slice(0, 3).map((card) => (
              <figure key={card.key} className="flex flex-col border-t border-fg pt-5">
                <Stars rating={card.rating} />
                <blockquote className="mt-4 flex-1 text-lg leading-relaxed text-fg">{card.body}</blockquote>
                <figcaption className="mt-5 text-sm">
                  <span className="font-semibold">{card.name}</span>
                  {card.meta ? <span className="text-muted">, {card.meta}</span> : null}
                  {card.productSlug && card.productName ? (
                    <Link href={`/product/${card.productSlug}`} className="mt-1 block text-muted underline underline-offset-4 hover:text-fg">
                      {card.productName}
                    </Link>
                  ) : null}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* ── Social gallery ──────────────────────────────────────────── */}
      {sections.social !== false && content.social && (content.social.images ?? []).length > 0 && (
        <section className="pb-14 sm:pb-20">
          <div className="container-page flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-display text-3xl font-medium sm:text-[2.6rem]"><SewnText text={content.social.title || "Follow the fun"} stitched /></h2>
            <a href={socialUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline-offset-4 hover:underline">
              <InstagramIcon className="h-4 w-4" /> {socialHandle}
            </a>
          </div>
          <div className="mt-7 grid grid-cols-3 gap-1 lg:grid-cols-6">
            {content.social.images.slice(0, 6).map((image, index) => (
              <a key={`${image}-${index}`} href={socialUrl} target="_blank" rel="noreferrer" className="block overflow-hidden bg-card">
                <img src={image} alt={`FCOM Kids on Instagram ${index + 1}`} loading="lazy" className="aspect-square w-full object-cover object-[50%_25%] transition duration-700 hover:scale-105" />
              </a>
            ))}
          </div>
        </section>
      )}

      {/* ── Newsletter ──────────────────────────────────────────────── */}
      {sections.newsletter !== false && <NewsletterBanner title={content.newsletter?.title} description={content.newsletter?.description} />}
    </div>
  );
}
