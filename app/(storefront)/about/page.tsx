"use client";

import { Reveal } from "@/components/motion";
import { useSite } from "@/components/site-provider";
import { Button } from "@/components/ui";
import { ArrowRight, Baby, Heart, Leaf, MapPin, ShieldCheck, Shirt, Sparkles, Sun } from "lucide-react";
import Link from "next/link";

const VALUES = [
  { icon: Heart, title: "Made with love", body: "Every design starts with what real kids actually reach for — soft, playful and easy to move in." },
  { icon: Leaf, title: "Skin-friendly fabrics", body: "Breathable cotton and gentle blends chosen for Tamil Nadu’s warm, humid days." },
  { icon: ShieldCheck, title: "Honest pricing", body: "Comfort-first quality at fair prices, with clear discounts and no hidden charges." },
  { icon: Shirt, title: "Thoughtful details", body: "Easy closures, stretch waists, tag-free necks and room to grow where it matters." },
];

const STATS = [
  { value: "8+", label: "Curated style categories" },
  { value: "10k+", label: "Happy little customers" },
  { value: "4.8", label: "Average parent rating" },
  { value: "100%", label: "Quality checked pieces" },
];

export default function AboutPage() {
  const { config } = useSite();

  return (
    <div className="pb-16">
      <section className="relative overflow-hidden border-b border-border bg-card/40">
        <div className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-plum/15 blur-3xl" />
        <div className="pointer-events-none absolute -left-16 bottom-0 h-64 w-64 rounded-full bg-sunshine/30 blur-3xl" />
        <div className="container-page relative py-12 sm:py-16">
          <nav className="flex items-center gap-1.5 text-xs font-semibold text-muted" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-fg">Home</Link>
            <span>/</span>
            <span className="text-fg">About</span>
          </nav>
          <div className="mt-6 grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
            <div>
              <p className="eyebrow text-plum">Our story · Madurai, Tamil Nadu</p>
              <h1 className="mt-2 font-display text-5xl font-extrabold leading-[0.9] tracking-tight text-fg sm:text-6xl lg:text-7xl">
                Fashion that feels like a<span className="text-plum"> warm hug.</span>
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
                FCOM — Fashion Comfort — began with a simple wish from parents in Madurai: kids’ clothes that are as joyful to wear as they are durable, and gentle on delicate skin. What started as a tiny family-run store on a busy neighbourhood street is now a loved destination for parents across India.
              </p>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
                We work closely with small weaving and stitching units in Tamil Nadu, choose fabrics for our climate, and check every piece by hand before it reaches you. Because when little ones are comfortable, everyone’s day is brighter.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button asChild variant="plum" size="lg"><Link href="/shop">Shop the collection <ArrowRight className="h-4 w-4" /></Link></Button>
                <Button asChild variant="outline" size="lg"><Link href="/contact">Visit our store</Link></Button>
              </div>
            </div>
            <Reveal className="relative">
              <div className="overflow-hidden rounded-[2rem] border border-border bg-card shadow-pop">
                <img src="/api/placeholder?title=FCOM%20Kids&subtitle=Comfort%20first%2C%20always&kind=hero&bg=F7EEDD&seed=about-hero" alt="FCOM Kids — Fashion Comfort" className="aspect-[4/3] w-full object-cover" />
              </div>
              <div className="absolute -bottom-5 -left-4 hidden max-w-56 rounded-2xl border border-border bg-card p-4 shadow-soft sm:block">
                <div className="flex items-center gap-2 text-plum"><Baby className="h-5 w-5" /><span className="font-display text-base font-extrabold text-fg">For ages 0–14</span></div>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">From first soft sets to everyday school-ready styles and festive ethnic wear.</p>
              </div>
              <div className="absolute -right-3 -top-4 hidden items-center gap-2 rounded-full border border-border bg-card px-4 py-2 shadow-soft sm:flex">
                <Sun className="h-4 w-4 text-sunshine" /><span className="text-xs font-bold text-fg">Summer ready</span>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="container-page mt-12 sm:mt-16">
        <div className="grid gap-4 rounded-[2rem] border border-border bg-card p-5 shadow-sm sm:grid-cols-2 sm:p-6 lg:grid-cols-4" style={{ gap: "1rem" }}>
          {STATS.map((stat) => (
            <div key={stat.label} className="rounded-2xl bg-bg p-5 text-center">
              <p className="font-display text-4xl font-extrabold text-plum">{stat.value}</p>
              <p className="mt-1 text-xs font-semibold text-muted">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="container-page mt-12 sm:mt-16">
        <div className="text-center">
          <p className="eyebrow text-plum">What we stand for</p>
          <h2 className="mt-2 font-display text-4xl font-extrabold tracking-tight text-fg sm:text-5xl">Comfort is our craft.</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-muted">Four promises that guide every fabric we pick and every stitch we approve.</p>
        </div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {VALUES.map((value) => (
            <Reveal key={value.title} className="rounded-[1.6rem] border border-border bg-card p-5 transition hover:-translate-y-1 hover:shadow-soft">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-plum/10 text-plum"><value.icon className="h-5 w-5" /></span>
              <h3 className="mt-4 font-display text-xl font-extrabold text-fg">{value.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">{value.body}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="container-page mt-12 sm:mt-16">
        <div className="grid overflow-hidden rounded-[2rem] border border-border bg-card shadow-sm lg:grid-cols-2">
          <div className="order-2 p-6 sm:p-10 lg:order-1">
            <p className="eyebrow text-plum">From our family to yours</p>
            <h2 className="mt-2 font-display text-4xl font-extrabold tracking-tight text-fg">A little store with a big heart.</h2>
            <p className="mt-4 text-sm leading-relaxed text-muted">
              At our store in {config?.address?.split(",").slice(-2).join(",").trim() || "Madurai"}, parents are welcome to feel the fabrics, check the fits and let kids pick their favourites. We remember our regulars by name and their little ones by their favourite colours.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Online, we carry that same warmth with careful size guides, responsive WhatsApp support and easy exchanges. If something isn’t right, we’ll make it right — it’s that simple.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-bg p-4">
                <p className="flex items-center gap-1.5 text-xs font-bold text-fg"><MapPin className="h-3.5 w-3.5 text-plum" /> Visit the store</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">{config?.address || "Madurai, Tamil Nadu"}</p>
              </div>
              <div className="rounded-2xl bg-bg p-4">
                <p className="flex items-center gap-1.5 text-xs font-bold text-fg"><Sparkles className="h-3.5 w-3.5 text-plum" /> Talk to us</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">{config?.contactNumber || "+91 98765 43210"}{config?.email ? ` · ${config.email}` : ""}</p>
              </div>
            </div>
            <Button asChild variant="plum" className="mt-6"><Link href="/contact">Get in touch <ArrowRight className="h-4 w-4" /></Link></Button>
          </div>
          <div className="order-1 min-h-72 bg-bg lg:order-2">
            <img src="/api/placeholder?title=Our%20store&subtitle=Madurai%2C%20Tamil%20Nadu&kind=category&bg=F3B01C&seed=about-store" alt="FCOM Kids store in Madurai" className="h-full w-full object-cover" />
          </div>
        </div>
      </section>

      <section className="container-page mt-12 sm:mt-16">
        <div className="relative overflow-hidden rounded-[2rem] bg-espresso px-6 py-10 text-center text-cream sm:px-10 sm:py-14">
          <div className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-plum/50 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 -right-10 h-64 w-64 rounded-full bg-sunshine/30 blur-3xl" />
          <div className="relative">
            <p className="eyebrow text-sunshine">Ready to get comfy?</p>
            <h2 className="mx-auto mt-2 max-w-2xl font-display text-4xl font-extrabold tracking-tight text-cream sm:text-5xl">Find their next favourite outfit.</h2>
            <p className="mx-auto mt-3 max-w-lg text-sm text-cream/75">Fresh drops, everyday essentials and festive favourites — all picked with comfort first.</p>
            <Button asChild variant="sunshine" size="lg" className="mt-6"><Link href="/shop">Explore all styles <ArrowRight className="h-4 w-4" /></Link></Button>
          </div>
        </div>
      </section>
    </div>
  );
}
