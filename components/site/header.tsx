"use client";

import { api } from "@/convex/_generated/api";
import { useSite } from "@/components/site-provider";
import { useCart } from "@/components/cart-provider";
import { useWishlist } from "@/components/wishlist-provider";
import { Marquee } from "@/components/motion";
import { Badge, Button, Dialog, DialogContent, DialogTitle, Input, SheetContent } from "@/components/ui";
import { cn } from "@/lib/utils";
import { useQuery } from "convex/react";
import {
  ArrowRight,
  Heart,
  Menu,
  Package,
  Search,
  ShoppingBag,
  Sparkles,
  User,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

const NAV_LINKS = [
  { label: "Shop", href: "/shop" },
  { label: "Collections", href: "/collections" },
  { label: "New Arrivals", href: "/shop?new=1" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

type Suggestion = {
  _id: string;
  name: string;
  slug: string;
  image?: string;
  price: number;
  categoryName: string;
};

export function BrandMark({ compact = false }: { compact?: boolean }) {
  const { config } = useSite();
  return (
    <span className="flex items-center gap-2.5">
      <span className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-plum text-cream shadow-soft sm:h-10 sm:w-10">
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <circle cx="29" cy="11" r="6" fill="var(--brand-sunshine)" />
          <path d="M9 26c4-8 9-12 16-12 1 7-2 14-10 17-3 1-6 1-8 0 0-2 1-3 2-5Z" fill="var(--brand-cream)" />
          <circle cx="12" cy="31" r="1.8" fill="var(--brand-crimson)" />
        </svg>
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[1.35rem] font-extrabold tracking-tight text-fg">
            {config?.logoText || "FCOM"}
          </span>
          <span className="mt-0.5 text-[0.58rem] font-bold uppercase tracking-[0.22em] text-muted">
            {config?.tagline || "Fashion Comfort"}
          </span>
        </span>
      )}
    </span>
  );
}

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { config } = useSite();
  const { count, setDrawerOpen } = useCart();
  const { count: wishlistCount } = useWishlist();
  const homepage = useQuery(api.content.getHomepage, {}) as
    | { content?: { announcement?: { text?: string; active?: boolean; linkLabel?: string; linkHref?: string } } }
    | null
    | undefined;

  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [debounced, setDebounced] = useState("");

  const announcement = homepage?.content?.announcement;
  const ticker = config?.customisation?.announcementTicker ?? true;
  const tickerSpeed = config?.customisation?.announcementTickerSpeed ?? "slow";
  const tickerReverse = config?.customisation?.announcementTickerDirection === "right";
  const showAnnouncement = announcement?.active !== false;
  const announcementText = announcement?.text?.trim() || "Free shipping on orders above ₹999 · New season drop is live";

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setSearchOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(term.trim()), 220);
    return () => clearTimeout(timer);
  }, [term]);

  const suggestions = useQuery(
    api.catalog.searchSuggestions,
    debounced.length >= 2 ? { term: debounced } : "skip",
  ) as Suggestion[] | undefined;

  const announcementItems = useMemo(
    () => (
      <span className="mx-5 inline-flex items-center gap-2 text-[0.7rem] font-semibold uppercase tracking-[0.16em] sm:text-xs">
        <Sparkles className="h-3.5 w-3.5 text-sunshine" />
        {announcementText}
        {announcement?.linkLabel ? (
          <Link href={announcement.linkHref || "/shop"} className="underline decoration-sunshine decoration-2 underline-offset-4 hover:text-sunshine">
            {announcement.linkLabel}
          </Link>
        ) : null}
      </span>
    ),
    [announcementText, announcement?.linkLabel, announcement?.linkHref],
  );

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const query = term.trim();
    setSearchOpen(false);
    router.push(query ? `/shop?search=${encodeURIComponent(query)}` : "/shop");
  };

  const isActive = (href: string) => {
    const base = href.split("?")[0];
    if (base === "/") return pathname === "/";
    if (href.includes("new=1")) return false;
    return pathname === base || pathname.startsWith(`${base}/`);
  };

  return (
    <header className="sticky top-0 z-40">
      {showAnnouncement && (
        <div className="relative overflow-hidden bg-espresso text-cream">
          {ticker ? (
            <Marquee className="py-2.5" speed={tickerSpeed} reverse={tickerReverse}>
              {announcementItems}
              {announcementItems}
              {announcementItems}
            </Marquee>
          ) : (
            <div className="container-page flex min-h-10 flex-wrap items-center justify-center gap-x-4 gap-y-1 py-2 text-center">
              {announcementItems}
            </div>
          )}
        </div>
      )}

      <div
        className={cn(
          "border-b transition-all duration-300",
          scrolled
            ? "border-border bg-bg/90 shadow-[0_8px_30px_-18px_rgba(0,0,0,0.35)] backdrop-blur-xl"
            : "border-transparent bg-bg/70 backdrop-blur-md",
        )}
      >
        <div className="container-page flex h-16 items-center justify-between gap-3 sm:h-[4.5rem]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card/70 text-fg lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link href="/" aria-label="FCOM Kids home" className="shrink-0">
              <BrandMark />
            </Link>
          </div>

          <nav className="hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                className={cn(
                  "relative rounded-full px-4 py-2 text-sm font-semibold transition",
                  isActive(link.href) ? "text-fg" : "text-muted hover:text-fg",
                )}
              >
                {link.label}
                {isActive(link.href) && (
                  <span className="absolute inset-x-4 -bottom-0.5 h-[3px] rounded-full bg-plum" />
                )}
              </Link>
            ))}
            <Link href="/track-order" className="rounded-full px-4 py-2 text-sm font-semibold text-muted transition hover:text-fg">
              Track Order
            </Link>
          </nav>

          <div className="flex items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-fg transition hover:bg-fg/5"
              aria-label="Search products"
            >
              <Search className="h-[19px] w-[19px]" />
            </button>
            <Link
              href="/wishlist"
              className="relative hidden h-10 w-10 items-center justify-center rounded-full text-fg transition hover:bg-fg/5 sm:flex"
              aria-label="Wishlist"
            >
              <Heart className="h-[19px] w-[19px]" />
              {wishlistCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-crimson px-1 text-[10px] font-bold text-cream">
                  {wishlistCount}
                </span>
              )}
            </Link>
            <Link
              href="/account"
              className="hidden h-10 w-10 items-center justify-center rounded-full text-fg transition hover:bg-fg/5 sm:flex"
              aria-label="Account and orders"
            >
              <User className="h-[19px] w-[19px]" />
            </Link>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="relative flex h-10 items-center gap-2 rounded-full bg-fg px-3.5 text-bg transition hover:opacity-90 sm:px-4"
              aria-label={`Open cart with ${count} items`}
            >
              <ShoppingBag className="h-[18px] w-[18px]" />
              <span className="text-xs font-bold uppercase tracking-wide">{count > 0 ? count : "Bag"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Search dialog */}
      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent size="lg" hideClose className="top-[12vh] max-h-[76vh] translate-y-0 overflow-hidden p-0">
          <DialogTitle className="sr-only">Search FCOM Kids</DialogTitle>
          <form onSubmit={submitSearch} className="flex items-center gap-2 border-b border-border px-4 py-3 sm:px-5">
            <Search className="h-5 w-5 shrink-0 text-muted" />
            <Input
              autoFocus
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Search denim, shirts, co-ord sets, sweatshirts..."
              className="h-11 border-0 bg-transparent px-1 shadow-none focus-visible:ring-0"
            />
            <Button type="submit" size="sm" variant="plum">
              Search
            </Button>
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              className="rounded-full p-2 text-muted transition hover:bg-fg/5 hover:text-fg"
              aria-label="Close search"
            >
              <X className="h-4 w-4" />
            </button>
          </form>
          <div className="max-h-[58vh] overflow-y-auto px-4 py-4 sm:px-5">
            {debounced.length < 2 ? (
              <div>
                <p className="eyebrow text-muted">Popular right now</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {["Denim", "Shirts", "Co-ord sets", "Sweatshirts", "Shorts", "Shoes"].map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        router.push(`/shop?search=${encodeURIComponent(item)}`);
                      }}
                      className="rounded-full border border-border bg-card px-3.5 py-1.5 text-sm font-medium text-fg transition hover:border-plum hover:text-plum"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            ) : suggestions === undefined ? (
              <div className="space-y-3 py-2">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex animate-pulse items-center gap-3">
                    <div className="h-14 w-14 rounded-xl bg-fg/10" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-2/3 rounded bg-fg/10" />
                      <div className="h-3 w-1/3 rounded bg-fg/10" />
                    </div>
                  </div>
                ))}
              </div>
            ) : suggestions.length === 0 ? (
              <div className="py-8 text-center">
                <p className="font-display text-lg font-bold">No matches for “{debounced}”</p>
                <p className="mt-1 text-sm text-muted">Try another style, fabric or collection.</p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {suggestions.map((item) => (
                  <Link
                    key={item._id}
                    href={`/product/${item.slug}`}
                    onClick={() => setSearchOpen(false)}
                    className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-fg/5"
                  >
                    <div className="h-14 w-14 overflow-hidden rounded-xl bg-fg/5">
                      {item.image ? <img src={item.image} alt={item.name} className="h-full w-full object-cover" /> : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-fg">{item.name}</p>
                      <p className="text-xs text-muted">{item.categoryName}</p>
                    </div>
                    <span className="shrink-0 text-sm font-bold text-fg">₹{item.price.toLocaleString("en-IN")}</span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted" />
                  </Link>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    router.push(`/shop?search=${encodeURIComponent(debounced)}`);
                  }}
                  className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-border py-2.5 text-sm font-semibold text-fg transition hover:border-plum hover:text-plum"
                >
                  See all results for “{debounced}” <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Mobile menu */}
      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-[86vw] max-w-sm p-0">
          <DialogTitle className="sr-only">Menu</DialogTitle>
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <BrandMark />
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="rounded-full bg-fg/5 p-2 text-fg"
              aria-label="Close menu"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-5">
            <nav className="flex flex-col">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  className="flex items-center justify-between border-b border-border/70 py-3.5 font-display text-2xl font-bold text-fg transition hover:text-plum"
                >
                  {link.label}
                  <ArrowRight className="h-5 w-5 text-muted" />
                </Link>
              ))}
            </nav>
            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <Link href="/track-order" className="flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-3 text-sm font-semibold">
                <Package className="h-4 w-4 text-plum" /> Track order
              </Link>
              <Link href="/wishlist" className="flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-3 text-sm font-semibold">
                <Heart className="h-4 w-4 text-crimson" /> Wishlist {wishlistCount > 0 ? `(${wishlistCount})` : ""}
              </Link>
              <Link href="/account" className="flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-3 text-sm font-semibold">
                <User className="h-4 w-4 text-plum" /> My account
              </Link>
              <Link href="/contact" className="flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-3 text-sm font-semibold">
                <Sparkles className="h-4 w-4 text-sunshine" /> Contact us
              </Link>
            </div>
          </div>
          <div className="border-t border-border px-5 py-4">
            <Button asChild variant="plum" className="w-full" onClick={() => setMenuOpen(false)}>
              <Link href="/shop">
                Shop the collection <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </SheetContent>
      </Dialog>
    </header>
  );
}
