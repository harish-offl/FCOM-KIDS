"use client";

import { api } from "@/convex/_generated/api";
import { Button, Skeleton } from "@/components/ui";
import { ArrowRight, Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import { useQuery } from "convex/react";
import Link from "next/link";

const POLICY_LINKS = [
  { slug: "shipping", label: "Shipping Policy" },
  { slug: "returns", label: "Returns & Exchanges" },
  { slug: "privacy", label: "Privacy Policy" },
  { slug: "terms", label: "Terms of Service" },
] as const;

type PolicySlug = (typeof POLICY_LINKS)[number]["slug"];

const POLICY_META: Record<PolicySlug, { eyebrow: string; title: string; intro: string }> = {
  shipping: { eyebrow: "Delivery & dispatch", title: "Shipping policy.", intro: "Everything you need to know about how your FCOM Kids order reaches your doorstep." },
  returns: { eyebrow: "Easy exchanges & returns", title: "Returns & exchanges.", intro: "Not the right fit? Here’s how we’ll help make it right." },
  privacy: { eyebrow: "Your data, safe", title: "Privacy policy.", intro: "How we collect, use and protect the information you share with us." },
  terms: { eyebrow: "The fine print", title: "Terms of service.", intro: "The simple rules for shopping with FCOM – Fashion Comfort." },
};

type PolicyData = {
  title: string;
  content: string;
  storeName: string;
  email: string;
  phone: string;
  address: string;
};

export function PolicyPage({ slug }: { slug: PolicySlug }) {
  const data = useQuery(api.catalog.storePolicy, { slug }) as PolicyData | null | undefined;
  const meta = POLICY_META[slug];
  const paragraphs = (data?.content ?? "").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

  return (
    <div className="pb-16">
      <section className="relative overflow-hidden border-b border-border bg-card/40">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-plum/15 blur-3xl" />
        <div className="pointer-events-none absolute -left-16 bottom-0 h-64 w-64 rounded-full bg-sunshine/25 blur-3xl" />
        <div className="container-page relative py-10 sm:py-14">
          <nav className="flex items-center gap-1.5 text-xs font-semibold text-muted" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-fg">Home</Link>
            <span>/</span>
            <span className="text-fg">{meta.title.replace(/\.$/, "")}</span>
          </nav>
          <p className="eyebrow mt-5 text-plum">{meta.eyebrow}</p>
          <h1 className="mt-1.5 font-display text-5xl font-extrabold leading-[0.92] tracking-tight text-fg sm:text-6xl">{meta.title}</h1>
          <p className="mt-3 max-w-xl text-sm text-muted sm:text-base">{meta.intro}</p>
        </div>
      </section>

      <div className="container-page mt-8 grid gap-8 lg:grid-cols-[0.38fr_0.62fr]">
        <aside className="space-y-4 lg:sticky lg:top-28 lg:self-start">
          <nav aria-label="Policies" className="rounded-[1.6rem] border border-border bg-card p-3 shadow-soft">
            {POLICY_LINKS.map((link) => {
              const active = link.slug === slug;
              return (
                <Link
                  key={link.slug}
                  href={`/${link.slug}`}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center justify-between rounded-xl px-4 py-3 text-sm font-bold transition ${active ? "bg-plum text-cream" : "text-fg hover:bg-fg/5"}`}
                >
                  {link.label}
                  <ArrowRight className="h-4 w-4 opacity-60" />
                </Link>
              );
            })}
          </nav>
          <div className="rounded-[1.6rem] border border-dashed border-plum/35 bg-plum/5 p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-fg"><ShieldCheck className="h-4 w-4 text-plum" /> Still have a question?</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">Our Madurai team is happy to help with anything about your order or this policy.</p>
            <div className="mt-3 space-y-2 text-xs">
              {data?.email ? <a href={`mailto:${data.email}`} className="flex items-center gap-2 font-semibold text-fg hover:text-plum"><Mail className="h-3.5 w-3.5 text-plum" /> {data.email}</a> : null}
              {data?.phone ? <a href={`tel:${data.phone}`} className="flex items-center gap-2 font-semibold text-fg hover:text-plum"><Phone className="h-3.5 w-3.5 text-plum" /> {data.phone}</a> : null}
              {data?.address ? <p className="flex items-start gap-2 text-muted"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-plum" /> {data.address}</p> : null}
            </div>
            <Button asChild variant="plum" size="sm" className="mt-4 w-full"><Link href="/contact">Contact us</Link></Button>
          </div>
        </aside>

        <article className="rounded-[1.8rem] border border-border bg-card p-6 shadow-sm sm:p-8">
          {data === undefined ? (
            <div className="space-y-4">
              <Skeleton className="h-7 w-1/2" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ) : (
            <>
              <p className="text-[11px] font-bold uppercase tracking-widest text-muted">{data?.storeName || "FCOM Kids"} · Last updated by our team</p>
              <h2 className="mt-2 font-display text-3xl font-extrabold text-fg">{meta.title.replace(/\.$/, "")}</h2>
              <div className="mt-5 space-y-4 text-sm leading-relaxed text-muted sm:text-[15px]">
                {paragraphs.length > 0 ? paragraphs.map((paragraph, index) => (
                  <p key={index} className="whitespace-pre-line">{paragraph}</p>
                )) : (
                  <p>Our team is updating this policy. Please contact us for any questions in the meantime.</p>
                )}
              </div>
              <div className="mt-8 rounded-2xl bg-bg p-4 text-xs leading-relaxed text-muted">
                For any clarifications about this policy, write to{" "}
                <a href={`mailto:${data?.email || "hello@fcomkids.in"}`} className="font-bold text-plum underline">{data?.email || "hello@fcomkids.in"}</a>{" "}
                or call <span className="font-semibold text-fg">{data?.phone || "+91 98765 43210"}</span>. We usually reply within one business day.
              </div>
            </>
          )}
        </article>
      </div>
    </div>
  );
}
