"use client";

import { api } from "@/convex/_generated/api";
import { AdminImage, Button, Field, ImageField, Input, LoadingBlock, Panel, Textarea, getErrorMessage, toImagePayload } from "@/components/admin/kit";
import { Select } from "@/components/ui";
import { useMutation, useQuery } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import { ChevronDown, ChevronUp, Eye, ImagePlus, ListChecks, Megaphone, Plus, Quote, Save, Sparkles, Star, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

type Cta = { label: string; href: string };
type Point = { title: string; description: string };
type Testimonial = { name: string; location: string; text: string; rating: number };

type Sections = {
  announcement: boolean;
  categories: boolean;
  newArrivals: boolean;
  bestSellers: boolean;
  promo: boolean;
  featuredCollections: boolean;
  whyChoose: boolean;
  about: boolean;
  reviews: boolean;
  social: boolean;
  newsletter: boolean;
};

type HomeForm = {
  announcement: { text: string; active: boolean; linkLabel: string; linkHref: string };
  hero: {
    eyebrow: string;
    heading: string;
    highlight: string;
    description: string;
    image?: AdminImage;
    secondaryImage?: AdminImage;
    primaryCta: Cta;
    secondaryCta: Cta;
    active: boolean;
  };
  featuredCategoryIds: string[];
  featuredProductIds: string[];
  about: { title: string; description: string; image?: AdminImage; points: Point[] };
  whyChoose: { title: string; description: string; items: Point[] };
  testimonials: { title: string; description: string; items: Testimonial[] };
  social: { title: string; handle: string; instagramUrl: string; images: AdminImage[] };
  newsletter: { title: string; description: string };
  footer: { description: string; copyright: string };
  sections: Sections;
};

type ContentResponse = {
  content: (Record<string, unknown> & { updatedAt?: number }) | null;
  categories: { _id: string; name: string; slug: string; active: boolean }[];
  products: { _id: string; name: string; slug: string; status: string }[];
};

const DEFAULT_SECTIONS: Sections = {
  announcement: true,
  categories: true,
  newArrivals: true,
  bestSellers: true,
  promo: true,
  featuredCollections: true,
  whyChoose: true,
  about: true,
  reviews: true,
  social: true,
  newsletter: true,
};

const DEFAULTS: HomeForm = {
  announcement: { text: "Free shipping on prepaid orders above ₹999 · Easy 7-day returns", active: true, linkLabel: "Shop now", linkHref: "/shop" },
  hero: {
    eyebrow: "Fashion Comfort · Madurai",
    heading: "Comfort for every",
    highlight: "tiny adventure",
    description: "Soft, playful and thoughtfully made clothing for kids — from everyday essentials to festive favourites.",
    image: undefined,
    secondaryImage: undefined,
    primaryCta: { label: "Shop new arrivals", href: "/shop" },
    secondaryCta: { label: "Explore collections", href: "/collections" },
    active: true,
  },
  featuredCategoryIds: [],
  featuredProductIds: [],
  about: {
    title: "Made for little ones, loved by parents",
    description: "FCOM – Fashion Comfort is a family-run children’s fashion store in Madurai, crafting breathable fabrics and joyful designs for every milestone.",
    image: undefined,
    points: [
      { title: "Skin-friendly fabrics", description: "Soft cotton and breathable blends that keep up with playtime." },
      { title: "Thoughtful designs", description: "Easy closures, gentle seams and colours kids love." },
    ],
  },
  whyChoose: {
    title: "Why parents choose FCOM",
    description: "Little details that make a big difference in everyday comfort.",
    items: [
      { title: "Premium quality", description: "Carefully checked fabrics and stitching on every piece." },
      { title: "Easy returns", description: "7-day hassle-free returns and exchanges." },
      { title: "Fast dispatch", description: "Orders packed and shipped within 24–48 hours." },
    ],
  },
  testimonials: {
    title: "Loved by parents",
    description: "Real words from families who dress their little ones in FCOM.",
    items: [
      { name: "Priya R.", location: "Madurai", text: "The cotton dresses are so soft and the colours are even prettier in person!", rating: 5 },
      { name: "Arjun M.", location: "Chennai", text: "Great fit, quick delivery and lovely packaging. Will order again.", rating: 5 },
    ],
  },
  social: { title: "Follow our little world", handle: "@fcomkids", instagramUrl: "https://instagram.com/fcomkids", images: [] },
  newsletter: { title: "Join the FCOM family", description: "Be first to see new arrivals and exclusive offers." },
  footer: { description: "Playful, comfortable and thoughtfully made clothing for kids — from our family in Madurai to yours.", copyright: "© FCOM – Fashion Comfort. All rights reserved." },
  sections: DEFAULT_SECTIONS,
};

function asImage(raw: unknown, resolvedUrl?: string): AdminImage | undefined {
  if (!raw || typeof raw !== "object") return resolvedUrl ? { resolvedUrl } : undefined;
  const image = raw as AdminImage;
  if (!image.storageId && !image.url && !resolvedUrl) return undefined;
  return { ...image, resolvedUrl: image.url ?? resolvedUrl };
}

function imgPayload(image?: AdminImage) {
  if (!image || (!image.storageId && !image.url?.trim())) return undefined;
  return toImagePayload(image);
}

function fromResponse(content: Record<string, unknown>): HomeForm {
  const c = content as unknown as {
    announcement?: HomeForm["announcement"];
    hero?: Partial<HomeForm["hero"]> & { image?: unknown; imageUrl?: string; secondaryImage?: unknown; secondaryImageUrl?: string };
    featuredCategoryIds?: string[];
    featuredProductIds?: string[];
    about?: Partial<HomeForm["about"]> & { image?: unknown; imageUrl?: string };
    whyChoose?: HomeForm["whyChoose"];
    testimonials?: HomeForm["testimonials"];
    social?: Partial<HomeForm["social"]> & { images?: unknown[]; imageUrls?: string[] };
    newsletter?: HomeForm["newsletter"];
    footer?: HomeForm["footer"];
    sections?: Partial<Sections>;
  };
  const hero = c.hero ?? {};
  const about = c.about ?? {};
  const social = c.social ?? {};
  const rawSocialImages = Array.isArray(social.images) ? social.images : [];
  const socialUrls = Array.isArray(social.imageUrls) ? social.imageUrls : [];
  return {
    announcement: { ...DEFAULTS.announcement, ...(c.announcement ?? {}) },
    hero: {
      ...DEFAULTS.hero,
      ...hero,
      image: asImage(hero.image, hero.imageUrl),
      secondaryImage: asImage(hero.secondaryImage, hero.secondaryImageUrl),
      primaryCta: { ...DEFAULTS.hero.primaryCta, ...(hero.primaryCta ?? {}) },
      secondaryCta: { ...DEFAULTS.hero.secondaryCta, ...(hero.secondaryCta ?? {}) },
    },
    featuredCategoryIds: Array.isArray(c.featuredCategoryIds) ? c.featuredCategoryIds : [],
    featuredProductIds: Array.isArray(c.featuredProductIds) ? c.featuredProductIds : [],
    about: {
      ...DEFAULTS.about,
      ...about,
      image: asImage(about.image, about.imageUrl),
      points: Array.isArray(about.points) ? about.points : DEFAULTS.about.points,
    },
    whyChoose: {
      ...DEFAULTS.whyChoose,
      ...(c.whyChoose ?? {}),
      items: Array.isArray(c.whyChoose?.items) ? c.whyChoose.items : DEFAULTS.whyChoose.items,
    },
    testimonials: {
      ...DEFAULTS.testimonials,
      ...(c.testimonials ?? {}),
      items: Array.isArray(c.testimonials?.items) ? c.testimonials.items : DEFAULTS.testimonials.items,
    },
    social: {
      ...DEFAULTS.social,
      ...social,
      images: rawSocialImages.map((raw, index) => asImage(raw, socialUrls[index])).filter((image): image is AdminImage => Boolean(image)),
    },
    newsletter: { ...DEFAULTS.newsletter, ...(c.newsletter ?? {}) },
    footer: { ...DEFAULTS.footer, ...(c.footer ?? {}) },
    sections: { ...DEFAULT_SECTIONS, ...(c.sections ?? {}) },
  };
}

const SECTION_LABELS: { key: keyof Sections; label: string; description: string }[] = [
  { key: "announcement", label: "Announcement bar", description: "Top scrolling offer strip." },
  { key: "categories", label: "Shop by category", description: "Category tiles grid." },
  { key: "newArrivals", label: "New arrivals", description: "Latest products carousel/grid." },
  { key: "bestSellers", label: "Best sellers", description: "Top-selling products." },
  { key: "promo", label: "Promo banner", description: "Active home promo banner from Banners." },
  { key: "featuredCollections", label: "Featured collections", description: "Curated collections from Collections." },
  { key: "whyChoose", label: "Why choose us", description: "Trust-building points." },
  { key: "about", label: "Our story", description: "Brand story with image." },
  { key: "reviews", label: "Testimonials", description: "Parent reviews." },
  { key: "social", label: "Instagram / social", description: "Social gallery and follow link." },
  { key: "newsletter", label: "Newsletter signup", description: "Email capture section." },
];

function SectionShell({ title, description, children, defaultOpen = false, icon }: { title: string; description?: string; children: React.ReactNode; defaultOpen?: boolean; icon?: React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Panel className="overflow-hidden">
      <button type="button" onClick={() => setOpen((prev) => !prev)} className="flex w-full items-center justify-between gap-3 p-4 text-left" aria-expanded={open}>
        <span className="flex items-center gap-2.5">
          {icon ? <span className="flex h-8 w-8 items-center justify-center rounded-full bg-plum/10 text-plum">{icon}</span> : null}
          <span>
            <span className="block text-sm font-extrabold text-fg">{title}</span>
            {description ? <span className="mt-0.5 block text-[11px] text-muted">{description}</span> : null}
          </span>
        </span>
        {open ? <ChevronUp className="h-4 w-4 shrink-0 text-muted" /> : <ChevronDown className="h-4 w-4 shrink-0 text-muted" />}
      </button>
      {open ? <div className="border-t border-border p-4">{children}</div> : null}
    </Panel>
  );
}

function ListRow({ children, onRemove, label }: { children: React.ReactNode; onRemove: () => void; label: string }) {
  return (
    <div className="rounded-2xl border border-border bg-bg/40 p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted">{label}</span>
        <button type="button" onClick={onRemove} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold text-crimson transition hover:bg-crimson/10">
          <Trash2 className="h-3 w-3" /> Remove
        </button>
      </div>
      {children}
    </div>
  );
}

export function HomepageEditor({ token }: { token: string }) {
  const data = useQuery(api.adminContent.getHomepage, { token }) as ContentResponse | undefined;
  const update = useMutation(api.adminContent.updateHomepage);
  const [form, setForm] = useState<HomeForm>(DEFAULTS);
  const [initialized, setInitialized] = useState(false);
  const [saving, setSaving] = useState(false);
  const [productSearch, setProductSearch] = useState("");

  useEffect(() => {
    if (data && !initialized) {
      setForm(data.content ? fromResponse(data.content) : DEFAULTS);
      setInitialized(true);
    }
  }, [data, initialized]);

  const set = <K extends keyof HomeForm>(key: K, value: HomeForm[K]) => setForm((prev) => ({ ...prev, [key]: value }));

  const toggleId = (key: "featuredCategoryIds" | "featuredProductIds", id: string, limit: number) => {
    setForm((prev) => {
      const current = prev[key];
      if (current.includes(id)) return { ...prev, [key]: current.filter((item) => item !== id) };
      if (current.length >= limit) {
        toast.error(`You can select up to ${limit}.`);
        return prev;
      }
      return { ...prev, [key]: [...current, id] };
    });
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await update({
        token,
        input: {
          announcement: {
            text: form.announcement.text,
            active: form.announcement.active,
            linkLabel: form.announcement.linkLabel.trim() || undefined,
            linkHref: form.announcement.linkHref.trim() || undefined,
          },
          hero: {
            eyebrow: form.hero.eyebrow,
            heading: form.hero.heading,
            highlight: form.hero.highlight,
            description: form.hero.description,
            image: imgPayload(form.hero.image),
            secondaryImage: imgPayload(form.hero.secondaryImage),
            primaryCta: { label: form.hero.primaryCta.label, href: form.hero.primaryCta.href },
            secondaryCta: { label: form.hero.secondaryCta.label, href: form.hero.secondaryCta.href },
            active: form.hero.active,
          },
          featuredCategoryIds: form.featuredCategoryIds as Id<"categories">[],
          featuredProductIds: form.featuredProductIds as Id<"products">[],
          about: {
            title: form.about.title,
            description: form.about.description,
            image: imgPayload(form.about.image),
            points: form.about.points,
          },
          whyChoose: form.whyChoose,
          testimonials: form.testimonials,
          social: {
            title: form.social.title,
            handle: form.social.handle,
            instagramUrl: form.social.instagramUrl,
            images: form.social.images.filter((image) => Boolean(image.storageId || image.url?.trim())).map((image) => toImagePayload(image)),
          },
          newsletter: form.newsletter,
          footer: form.footer,
          sections: form.sections,
        },
      });
      toast.success("Homepage content saved");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save homepage content."));
    } finally {
      setSaving(false);
    }
  };

  if (!data || !initialized) return <Panel className="p-5"><LoadingBlock rows={8} /></Panel>;

  const filteredProducts = data.products.filter((product) => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return true;
    return product.name.toLowerCase().includes(q) || product.slug.toLowerCase().includes(q);
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
        <div className="flex items-center gap-2 text-xs text-muted">
          <Sparkles className="h-4 w-4 text-plum" />
          {data.content ? `Last updated ${new Date(Number(data.content.updatedAt ?? Date.now())).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}` : "Showing starter content — save to publish your homepage."}
        </div>
        <Button type="submit" variant="plum" loading={saving} disabled={saving}><Save className="h-4 w-4" /> {saving ? "Saving…" : "Save homepage"}</Button>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <div className="space-y-4">
          <SectionShell title="Announcement bar" description="Scrolling offer at the very top of the store." defaultOpen icon={<Megaphone className="h-4 w-4" />}>
            <div className="space-y-4">
              <Field label="Announcement text" required><Input value={form.announcement.text} onChange={(event) => set("announcement", { ...form.announcement, text: event.target.value })} maxLength={160} /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Link label (optional)"><Input value={form.announcement.linkLabel} onChange={(event) => set("announcement", { ...form.announcement, linkLabel: event.target.value })} placeholder="Shop now" maxLength={30} /></Field>
                <Field label="Link URL (optional)" hint="/shop, #new or https://…"><Input value={form.announcement.linkHref} onChange={(event) => set("announcement", { ...form.announcement, linkHref: event.target.value })} placeholder="/shop" maxLength={300} /></Field>
              </div>
              <label className="flex items-center gap-2 text-xs font-bold text-fg">
                <input type="checkbox" checked={form.announcement.active} onChange={(event) => set("announcement", { ...form.announcement, active: event.target.checked })} className="h-4 w-4 accent-[var(--color-plum,#8E2676)]" />
                Show announcement bar
              </label>
            </div>
          </SectionShell>

          <SectionShell title="Hero section" description="The first thing shoppers see." defaultOpen icon={<Star className="h-4 w-4" />}>
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Eyebrow text"><Input value={form.hero.eyebrow} onChange={(event) => set("hero", { ...form.hero, eyebrow: event.target.value })} maxLength={60} /></Field>
                <Field label="Heading" required hint="Main headline (max 100 characters)."><Input value={form.hero.heading} onChange={(event) => set("hero", { ...form.hero, heading: event.target.value })} maxLength={100} /></Field>
                <Field label="Highlight word(s)" hint="Accent-coloured part of the heading."><Input value={form.hero.highlight} onChange={(event) => set("hero", { ...form.hero, highlight: event.target.value })} maxLength={60} /></Field>
                <Field label="Description" className="sm:col-span-2"><Textarea value={form.hero.description} onChange={(event) => set("hero", { ...form.hero, description: event.target.value })} rows={3} maxLength={500} /></Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <ImageField label="Hero image" value={form.hero.image} onChange={(image) => set("hero", { ...form.hero, image })} token={token} />
                <ImageField label="Secondary image (optional)" value={form.hero.secondaryImage} onChange={(image) => set("hero", { ...form.hero, secondaryImage: image })} token={token} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-border p-3">
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted">Primary button</p>
                  <div className="space-y-2">
                    <Input value={form.hero.primaryCta.label} onChange={(event) => set("hero", { ...form.hero, primaryCta: { ...form.hero.primaryCta, label: event.target.value } })} placeholder="Shop now" maxLength={30} />
                    <Input value={form.hero.primaryCta.href} onChange={(event) => set("hero", { ...form.hero, primaryCta: { ...form.hero.primaryCta, href: event.target.value } })} placeholder="/shop" maxLength={300} />
                  </div>
                </div>
                <div className="rounded-2xl border border-border p-3">
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted">Secondary button</p>
                  <div className="space-y-2">
                    <Input value={form.hero.secondaryCta.label} onChange={(event) => set("hero", { ...form.hero, secondaryCta: { ...form.hero.secondaryCta, label: event.target.value } })} placeholder="Explore collections" maxLength={30} />
                    <Input value={form.hero.secondaryCta.href} onChange={(event) => set("hero", { ...form.hero, secondaryCta: { ...form.hero.secondaryCta, href: event.target.value } })} placeholder="/collections" maxLength={300} />
                  </div>
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-bold text-fg">
                <input type="checkbox" checked={form.hero.active} onChange={(event) => set("hero", { ...form.hero, active: event.target.checked })} className="h-4 w-4 accent-plum" />
                Hero active
              </label>
            </div>
          </SectionShell>

          <SectionShell title="Shop by category selection" description="Which categories appear in the homepage category grid." icon={<ListChecks className="h-4 w-4" />}>
            <p className="mb-3 text-xs text-muted">Pick up to 16. If none selected the storefront shows the first active categories automatically.</p>
            <div className="flex flex-wrap gap-2">
              {data.categories.map((category) => {
                const active = form.featuredCategoryIds.includes(category._id);
                return (
                  <button key={category._id} type="button" onClick={() => toggleId("featuredCategoryIds", category._id, 16)} aria-pressed={active} className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${active ? "border-plum bg-plum text-cream" : "border-border bg-card text-muted hover:border-plum/50"}`}>
                    {category.name}{!category.active ? " (hidden)" : ""}
                  </button>
                );
              })}
            </div>
          </SectionShell>

          <SectionShell title="Featured products" description="Choose up to 24 products to highlight." icon={<Star className="h-4 w-4" />}>
            <Input value={productSearch} onChange={(event) => setProductSearch(event.target.value)} placeholder="Search products…" className="mb-3" />
            <div className="max-h-72 space-y-1.5 overflow-y-auto rounded-2xl border border-border p-2">
              {filteredProducts.length === 0 ? (
                <p className="p-3 text-center text-xs text-muted">No products match that search.</p>
              ) : (
                filteredProducts.slice(0, 120).map((product) => {
                  const active = form.featuredProductIds.includes(product._id);
                  return (
                    <label key={product._id} className={`flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs transition ${active ? "bg-plum/10" : "hover:bg-bg"}`}>
                      <input type="checkbox" checked={active} onChange={() => toggleId("featuredProductIds", product._id, 24)} className="h-4 w-4 accent-plum" />
                      <span className="min-w-0 flex-1 truncate font-bold text-fg">{product.name}</span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${product.status === "published" ? "bg-emerald-600/10 text-emerald-700" : "bg-bg text-muted"}`}>{product.status}</span>
                    </label>
                  );
                })
              )}
            </div>
            <p className="mt-2 text-[11px] text-muted">{form.featuredProductIds.length} of 24 selected</p>
          </SectionShell>
        </div>

        <div className="space-y-4">
          <SectionShell title="Why choose us" description="Trust points shown on the homepage." icon={<Sparkles className="h-4 w-4" />}>
            <div className="space-y-4">
              <Field label="Section title"><Input value={form.whyChoose.title} onChange={(event) => set("whyChoose", { ...form.whyChoose, title: event.target.value })} maxLength={80} /></Field>
              <Field label="Section description"><Textarea value={form.whyChoose.description} onChange={(event) => set("whyChoose", { ...form.whyChoose, description: event.target.value })} rows={2} maxLength={300} /></Field>
              <div className="space-y-3">
                {form.whyChoose.items.map((item, index) => (
                  <ListRow key={index} label={`Point ${index + 1}`} onRemove={() => set("whyChoose", { ...form.whyChoose, items: form.whyChoose.items.filter((_, i) => i !== index) })}>
                    <div className="space-y-2">
                      <Input value={item.title} onChange={(event) => { const items = [...form.whyChoose.items]; items[index] = { ...item, title: event.target.value }; set("whyChoose", { ...form.whyChoose, items }); }} placeholder="Point title" maxLength={60} />
                      <Textarea value={item.description} onChange={(event) => { const items = [...form.whyChoose.items]; items[index] = { ...item, description: event.target.value }; set("whyChoose", { ...form.whyChoose, items }); }} rows={2} placeholder="Short description" maxLength={300} />
                    </div>
                  </ListRow>
                ))}
              </div>
              {form.whyChoose.items.length < 8 ? (
                <Button type="button" variant="outline" size="sm" onClick={() => set("whyChoose", { ...form.whyChoose, items: [...form.whyChoose.items, { title: "", description: "" }] })}>
                  <Plus className="h-3.5 w-3.5" /> Add point
                </Button>
              ) : null}
            </div>
          </SectionShell>

          <SectionShell title="Our story (About section)" description="Brand story block with image and bullet points." icon={<ImagePlus className="h-4 w-4" />}>
            <div className="space-y-4">
              <Field label="Title"><Input value={form.about.title} onChange={(event) => set("about", { ...form.about, title: event.target.value })} maxLength={100} /></Field>
              <Field label="Description"><Textarea value={form.about.description} onChange={(event) => set("about", { ...form.about, description: event.target.value })} rows={4} maxLength={800} /></Field>
              <ImageField label="Story image" value={form.about.image} onChange={(image) => set("about", { ...form.about, image })} token={token} />
              <div className="space-y-3">
                {form.about.points.map((point, index) => (
                  <ListRow key={index} label={`Point ${index + 1}`} onRemove={() => set("about", { ...form.about, points: form.about.points.filter((_, i) => i !== index) })}>
                    <div className="space-y-2">
                      <Input value={point.title} onChange={(event) => { const points = [...form.about.points]; points[index] = { ...point, title: event.target.value }; set("about", { ...form.about, points }); }} placeholder="Point title" maxLength={60} />
                      <Textarea value={point.description} onChange={(event) => { const points = [...form.about.points]; points[index] = { ...point, description: event.target.value }; set("about", { ...form.about, points }); }} rows={2} placeholder="Short description" maxLength={300} />
                    </div>
                  </ListRow>
                ))}
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => set("about", { ...form.about, points: [...form.about.points, { title: "", description: "" }] })}>
                <Plus className="h-3.5 w-3.5" /> Add point
              </Button>
            </div>
          </SectionShell>

          <SectionShell title="Testimonials" description="Parent quotes shown in the reviews section." icon={<Quote className="h-4 w-4" />}>
            <div className="space-y-4">
              <Field label="Section title"><Input value={form.testimonials.title} onChange={(event) => set("testimonials", { ...form.testimonials, title: event.target.value })} maxLength={80} /></Field>
              <Field label="Section description"><Textarea value={form.testimonials.description} onChange={(event) => set("testimonials", { ...form.testimonials, description: event.target.value })} rows={2} maxLength={300} /></Field>
              <div className="space-y-3">
                {form.testimonials.items.map((item, index) => (
                  <ListRow key={index} label={`Testimonial ${index + 1}`} onRemove={() => set("testimonials", { ...form.testimonials, items: form.testimonials.items.filter((_, i) => i !== index) })}>
                    <div className="space-y-2">
                      <div className="grid gap-2 sm:grid-cols-2">
                        <Input value={item.name} onChange={(event) => { const items = [...form.testimonials.items]; items[index] = { ...item, name: event.target.value }; set("testimonials", { ...form.testimonials, items }); }} placeholder="Name" maxLength={60} />
                        <Input value={item.location} onChange={(event) => { const items = [...form.testimonials.items]; items[index] = { ...item, location: event.target.value }; set("testimonials", { ...form.testimonials, items }); }} placeholder="City" maxLength={60} />
                      </div>
                      <Textarea value={item.text} onChange={(event) => { const items = [...form.testimonials.items]; items[index] = { ...item, text: event.target.value }; set("testimonials", { ...form.testimonials, items }); }} rows={2} placeholder="Review text" maxLength={500} />
                      <Select value={String(item.rating)} onChange={(event) => { const items = [...form.testimonials.items]; items[index] = { ...item, rating: Number(event.target.value) }; set("testimonials", { ...form.testimonials, items }); }} aria-label="Rating">
                        {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} star{rating === 1 ? "" : "s"}</option>)}
                      </Select>
                    </div>
                  </ListRow>
                ))}
              </div>
              {form.testimonials.items.length < 12 ? (
                <Button type="button" variant="outline" size="sm" onClick={() => set("testimonials", { ...form.testimonials, items: [...form.testimonials.items, { name: "", location: "", text: "", rating: 5 }] })}>
                  <Plus className="h-3.5 w-3.5" /> Add testimonial
                </Button>
              ) : null}
            </div>
          </SectionShell>

          <SectionShell title="Social / Instagram" description="Gallery images and follow link." icon={<Eye className="h-4 w-4" />}>
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Title"><Input value={form.social.title} onChange={(event) => set("social", { ...form.social, title: event.target.value })} maxLength={80} /></Field>
                <Field label="Handle"><Input value={form.social.handle} onChange={(event) => set("social", { ...form.social, handle: event.target.value })} placeholder="@fcomkids" maxLength={40} /></Field>
              </div>
              <Field label="Instagram URL" hint="Must start with https://"><Input value={form.social.instagramUrl} onChange={(event) => set("social", { ...form.social, instagramUrl: event.target.value })} placeholder="https://instagram.com/fcomkids" maxLength={300} /></Field>
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted">Gallery images ({form.social.images.length}/12)</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {form.social.images.map((image, index) => (
                    <div key={index} className="relative">
                      <ImageField label={`Image ${index + 1}`} value={image} onChange={(next) => { const images = [...form.social.images]; if (next) images[index] = next; set("social", { ...form.social, images }); }} token={token} />
                      <button type="button" onClick={() => set("social", { ...form.social, images: form.social.images.filter((_, i) => i !== index) })} className="absolute right-0 top-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold text-crimson hover:bg-crimson/10">
                        <Trash2 className="h-3 w-3" /> Remove
                      </button>
                    </div>
                  ))}
                </div>
                {form.social.images.length < 12 ? (
                  <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => set("social", { ...form.social, images: [...form.social.images, {}] })}>
                    <Plus className="h-3.5 w-3.5" /> Add image slot
                  </Button>
                ) : null}
              </div>
            </div>
          </SectionShell>

          <SectionShell title="Newsletter & footer" description="Signup copy and footer description." icon={<Megaphone className="h-4 w-4" />}>
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Newsletter title"><Input value={form.newsletter.title} onChange={(event) => set("newsletter", { ...form.newsletter, title: event.target.value })} maxLength={80} /></Field>
                <Field label="Newsletter description"><Input value={form.newsletter.description} onChange={(event) => set("newsletter", { ...form.newsletter, description: event.target.value })} maxLength={300} /></Field>
              </div>
              <Field label="Footer description"><Textarea value={form.footer.description} onChange={(event) => set("footer", { ...form.footer, description: event.target.value })} rows={2} maxLength={300} /></Field>
              <Field label="Copyright line"><Input value={form.footer.copyright} onChange={(event) => set("footer", { ...form.footer, copyright: event.target.value })} maxLength={160} /></Field>
            </div>
          </SectionShell>
        </div>
      </div>

      <Panel className="p-5">
        <h2 className="font-display text-xl font-extrabold text-fg">Visible homepage sections</h2>
        <p className="text-xs text-muted">Turn sections off to temporarily hide them from the homepage without deleting content.</p>
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {SECTION_LABELS.map(({ key, label, description }) => {
            const checked = form.sections[key];
            return (
              <label key={key} className={`flex cursor-pointer items-start gap-2.5 rounded-2xl border p-3 transition ${checked ? "border-plum/40 bg-plum/5" : "border-border bg-bg/40"}`}>
                <input type="checkbox" checked={checked} onChange={(event) => set("sections", { ...form.sections, [key]: event.target.checked })} className="mt-0.5 h-4 w-4 accent-plum" />
                <span>
                  <span className="block text-xs font-bold text-fg">{label}</span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-muted">{description}</span>
                </span>
              </label>
            );
          })}
        </div>
        <div className="mt-5 flex justify-end">
          <Button type="submit" variant="plum" loading={saving} disabled={saving}><Save className="h-4 w-4" /> {saving ? "Saving…" : "Save homepage"}</Button>
        </div>
      </Panel>
    </form>
  );
}
