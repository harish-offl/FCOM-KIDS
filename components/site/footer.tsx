"use client";

import { api } from "@/convex/_generated/api";
import { Marquee, ScallopDivider } from "@/components/motion";
import { useSite } from "@/components/site-provider";
import { Button, Input } from "@/components/ui";
import { cn, formatINR } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import { ArrowRight, Check, Mail, MapPin, Phone, Send } from "lucide-react";
import { FacebookIcon, InstagramIcon, YoutubeIcon } from "@/components/site/social-icons";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

type FooterData = {
  content?: {
    footer?: { description?: string; copyright?: string };
    newsletter?: { title?: string; description?: string };
    social?: { instagramUrl?: string };
  };
  store?: { whatsappNumber?: string; contactNumber?: string; email?: string; address?: string; storeName?: string } | null;
};

export function Footer() {
  const { config } = useSite();
  const homepage = useQuery(api.content.getHomepage, {}) as FooterData | null | undefined;
  const categories = useQuery(api.catalog.listCategories, {}) as { _id: string; name: string; slug: string }[] | undefined;
  const subscribe = useMutation(api.messages.subscribeNewsletter);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const footer = homepage?.content?.footer;
  const newsletter = homepage?.content?.newsletter;
  const socials = config?.social ?? {};
  const instagramUrl = socials.instagram || homepage?.content?.social?.instagramUrl || "https://www.instagram.com/";
  const whatsappDigits = (config?.whatsappNumber || "919000000000").replace(/\D/g, "");
  const storeName = config?.storeName || "FCOM Kids";
  const footerTickerText = `${storeName} · ${config?.tagline || "Fashion Comfort"} · Little looks, big comfort`;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!email.trim() || loading) return;
    setLoading(true);
    try {
      const result = await subscribe({ email: email.trim(), source: "footer" });
      toast.success(result.message);
      setEmail("");
      setDone(true);
      setTimeout(() => setDone(false), 3000);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not subscribe. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const shopLinks = (categories ?? []).slice(0, 6).map((c) => ({ label: c.name, href: `/shop?category=${c.slug}` }));
  const exploreLinks = [
    { label: "Shop all", href: "/shop" },
    { label: "New arrivals", href: "/shop?new=1" },
    { label: "Best sellers", href: "/shop?sort=best_selling" },
    { label: "Collections", href: "/collections" },
    { label: "Wishlist", href: "/wishlist" },
  ];
  const helpLinks = [
    { label: "Track your order", href: "/track-order" },
    { label: "My account", href: "/account" },
    { label: "Contact us", href: "/contact" },
    { label: "Shipping policy", href: "/shipping" },
    { label: "Returns & exchanges", href: "/returns" },
  ];

  return (
    <footer className="relative mt-16">
      <div className="bg-bg">
        <ScallopDivider color="var(--brand-espresso)" />
      </div>
      <div className="grain bg-espresso text-cream">
        <p className="sr-only">{footerTickerText}</p>
        <div className="border-b border-cream/10 py-3" aria-hidden="true">
          <Marquee speed="slow" className="font-display text-xl font-extrabold uppercase tracking-[0.12em] text-cream/45 sm:text-2xl">
            {Array.from({ length: 3 }, (_, index) => (
              <span key={index} className="mx-5 inline-flex items-center gap-5">
                {footerTickerText}
                <span className="text-sunshine">✦</span>
              </span>
            ))}
          </Marquee>
        </div>
        <div className="container-page relative z-10 pb-8 pt-10 sm:pt-14">
          <div className="grid gap-10 lg:grid-cols-[1.25fr_0.7fr_0.7fr_0.9fr]">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="relative flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-cream text-espresso">
                  <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
                    <circle cx="29" cy="11" r="6" fill="var(--brand-sunshine)" />
                    <path d="M9 26c4-8 9-12 16-12 1 7-2 14-10 17-3 1-6 1-8 0 0-2 1-3 2-5Z" fill="var(--brand-plum)" />
                    <circle cx="12" cy="31" r="1.8" fill="var(--brand-crimson)" />
                  </svg>
                </span>
                <div className="leading-none">
                  <p className="font-display text-2xl font-extrabold tracking-tight">{config?.logoText || "FCOM"}</p>
                  <p className="mt-1 text-[0.6rem] font-bold uppercase tracking-[0.22em] text-cream/65">
                    {config?.tagline || "Fashion Comfort"}
                  </p>
                </div>
              </div>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-cream/75">
                {footer?.description ||
                  "FCOM – Fashion Comfort is a Madurai-born kidswear label creating playful, comfortable and affordable fashion for boys and girls."}
              </p>
              <div className="mt-5 flex items-center gap-2">
                <a href={instagramUrl} target="_blank" rel="noreferrer" aria-label="Instagram" className="flex h-9 w-9 items-center justify-center rounded-full border border-cream/20 text-cream transition hover:bg-cream hover:text-espresso">
                  <InstagramIcon className="h-4 w-4" />
                </a>
                {socials.facebook ? (
                  <a href={socials.facebook} target="_blank" rel="noreferrer" aria-label="Facebook" className="flex h-9 w-9 items-center justify-center rounded-full border border-cream/20 text-cream transition hover:bg-cream hover:text-espresso">
                    <FacebookIcon className="h-4 w-4" />
                  </a>
                ) : null}
                {socials.youtube ? (
                  <a href={socials.youtube} target="_blank" rel="noreferrer" aria-label="YouTube" className="flex h-9 w-9 items-center justify-center rounded-full border border-cream/20 text-cream transition hover:bg-cream hover:text-espresso">
                    <YoutubeIcon className="h-4 w-4" />
                  </a>
                ) : null}
                <a href={`https://wa.me/${whatsappDigits}`} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="flex h-9 items-center gap-1.5 rounded-full border border-cream/20 px-3 text-xs font-semibold text-cream transition hover:bg-cream hover:text-espresso">
                  <Send className="h-3.5 w-3.5" /> WhatsApp
                </a>
              </div>
            </div>

            <div>
              <h3 className="font-display text-sm font-bold uppercase tracking-[0.15em] text-sunshine">Shop</h3>
              <ul className="mt-4 space-y-2.5">
                {shopLinks.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-sm text-cream/75 transition hover:text-cream">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-display text-sm font-bold uppercase tracking-[0.15em] text-sunshine">Explore</h3>
              <ul className="mt-4 space-y-2.5">
                {exploreLinks.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-sm text-cream/75 transition hover:text-cream">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
              <h3 className="mt-7 font-display text-sm font-bold uppercase tracking-[0.15em] text-sunshine">Help</h3>
              <ul className="mt-4 space-y-2.5">
                {helpLinks.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-sm text-cream/75 transition hover:text-cream">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-display text-sm font-bold uppercase tracking-[0.15em] text-sunshine">
                {newsletter?.title || "Join the FCOM family"}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-cream/75">
                {newsletter?.description || "Be first to know about new arrivals, festive edits and exclusive offers."}
              </p>
              <form onSubmit={submit} className="mt-4">
                <div className="flex items-center gap-2 rounded-full border border-cream/20 bg-cream/5 p-1.5 pl-4 focus-within:border-sunshine">
                  <Mail className="h-4 w-4 shrink-0 text-cream/60" />
                  <Input
                    type="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="Your email address"
                    className="h-9 border-0 bg-transparent px-1 text-cream placeholder:text-cream/45 focus-visible:ring-0"
                    aria-label="Email address for newsletter"
                  />
                  <Button type="submit" size="sm" variant="sunshine" loading={loading} className="shrink-0 px-4">
                    {done ? <Check className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
                  </Button>
                </div>
              </form>
              <div className="mt-6 space-y-2.5 text-sm text-cream/75">
                {config?.address ? (
                  <p className="flex gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-sunshine" /> {config.address}
                  </p>
                ) : null}
                {config?.contactNumber ? (
                  <a href={`tel:${config.contactNumber.replace(/\s/g, "")}`} className="flex items-center gap-2 transition hover:text-cream">
                    <Phone className="h-4 w-4 shrink-0 text-sunshine" /> {config.contactNumber}
                  </a>
                ) : null}
                {config?.email ? (
                  <a href={`mailto:${config.email}`} className="flex items-center gap-2 transition hover:text-cream">
                    <Mail className="h-4 w-4 shrink-0 text-sunshine" /> {config.email}
                  </a>
                ) : null}
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-4 border-t border-cream/15 pt-6 text-xs text-cream/60 md:flex-row md:items-center md:justify-between">
            <p>{footer?.copyright || `© ${new Date().getFullYear()} ${storeName}. All rights reserved.`}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <Link href="/privacy" className="transition hover:text-cream">Privacy Policy</Link>
              <Link href="/terms" className="transition hover:text-cream">Terms of Service</Link>
              <Link href="/shipping" className="transition hover:text-cream">Shipping</Link>
              <Link href="/returns" className="transition hover:text-cream">Returns</Link>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {["UPI", "Cards", "Netbanking", "COD", "Razorpay"].map((item) => (
                <span key={item} className={cn("rounded-md border border-cream/20 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-cream/70")}>
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
