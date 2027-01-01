"use client";

import { api } from "@/convex/_generated/api";
import { useSite } from "@/components/site-provider";
import { useCart } from "@/components/cart-provider";
import { useWishlist } from "@/components/wishlist-provider";
import { Marquee } from "@/components/motion";
import { ScrollThread } from "@/components/scroll";
import { MobileNav } from "@/components/site/mobile-nav";
import { Button, Dialog, DialogContent, DialogTitle, Input, SheetContent } from "@/components/ui";
import { cn } from "@/lib/utils";
import { useQuery } from "convex/react";
import {
  ArrowRight,
  Heart,
  Menu,
  Package,
  Search,
  ShoppingBag,
  MessageCircle,
  User,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

const NAV_LINKS = [
  { label: "New arrivals", href: "/shop?new=1" },
  { label: "Shop all", href: "/shop" },
  { label: "Collections", href: "/collections" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

const ICON_BUTTON = "relative h-11 w-11 items-center justify-center rounded-full text-fg transition hover:bg-card";
const COUNT_BADGE = "absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-fg px-1 text-xs font-semibold text-bg";

type Suggestion = {
  _id: string;
  name: string;
  slug: string;
  image?: string;
  price: number;
  categoryName: string;
};

export function BrandMark() {
  const { config } = useSite();
  return (
    <img
      src="/brand/fcom-logo.webp"
      alt={config?.storeName || "FCOM Mens & Kids"}
      width={1000}
      height={390}
      className="h-14 w-auto max-w-none lg:h-[4.25rem]"
    />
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

  const categories = useQuery(api.catalog.listCategories, {}) as { _id: string; name: string; slug: string }[] | undefined;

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
      <span className="mx-8 inline-flex items-center gap-3 text-[13px] font-medium">
        {announcementText}
        {announcement?.linkLabel ? (
          <Link href={announcement.linkHref || "/shop"} className="font-semibold text-sunshine underline-offset-4 hover:underline">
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

  return (
    <>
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

      <header className="sticky top-0 z-40 border-b border-border bg-bg">
        <div className="container-page flex h-16 items-center gap-3 lg:h-20 lg:gap-10">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full text-fg lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-6 w-6" />
          </button>
          <Link href="/" aria-label="FCOM Mens & Kids home" data-brand-logo className="shrink-0">
            <BrandMark />
          </Link>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="hidden h-11 max-w-xl flex-1 items-center gap-3 rounded-full bg-card px-5 text-left text-sm text-muted transition hover:bg-fg/8 lg:flex"
          >
            <Search className="h-[18px] w-[18px] text-fg" /> Search for shirts, denim, co-ord sets
          </button>

          <div className="ml-auto flex items-center gap-1">
            <button type="button" onClick={() => setSearchOpen(true)} className={cn(ICON_BUTTON, "flex lg:hidden")} aria-label="Search products">
              <Search className="h-5 w-5" />
            </button>
            <Link href="/track-order" className="mr-3 hidden text-sm font-semibold text-fg underline-offset-4 hover:underline lg:block">
              Track order
            </Link>
            <Link href="/account" className={cn(ICON_BUTTON, "hidden sm:flex")} aria-label="Account and orders">
              <User className="h-5 w-5" />
            </Link>
            <Link href="/wishlist" className={cn(ICON_BUTTON, "hidden sm:flex")} aria-label={`Wishlist with ${wishlistCount} items`}>
              <Heart className="h-5 w-5" />
              {wishlistCount > 0 && <span className={COUNT_BADGE}>{wishlistCount}</span>}
            </Link>
            <button type="button" onClick={() => setDrawerOpen(true)} className={cn(ICON_BUTTON, "flex")} aria-label={`Open bag with ${count} items`}>
              <ShoppingBag className="h-5 w-5" />
              {count > 0 && <span className={COUNT_BADGE}>{count}</span>}
            </button>
          </div>
        </div>

        <nav aria-label="Shop categories" className="container-page hidden h-12 items-center gap-7 text-sm font-semibold lg:flex">
          <Link href="/shop?new=1" className="text-link underline-offset-8 hover:underline">New arrivals</Link>
          <Link href="/shop" className="text-fg underline-offset-8 hover:underline">Shop all</Link>
          {(categories ?? []).slice(0, 8).map((category) => (
            <Link key={category._id} href={`/shop?category=${category.slug}`} className="whitespace-nowrap text-fg underline-offset-8 hover:underline">
              {category.name.replace(/ Collection$/, "")}
            </Link>
          ))}
          <Link href="/collections" className="ml-auto whitespace-nowrap text-muted underline-offset-8 hover:text-fg hover:underline">Collections</Link>
        </nav>
        <ScrollThread />
      </header>

      <MobileNav onSearch={() => setSearchOpen(true)} />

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
                      className="rounded-full border border-border bg-card px-3.5 py-1.5 text-sm font-medium text-fg transition hover:border-plum hover:text-link"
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
                <p className="font-display text-lg font-medium">No matches for “{debounced}”</p>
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
                    <span className="shrink-0 text-sm font-semibold text-fg">₹{item.price.toLocaleString("en-IN")}</span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted" />
                  </Link>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    router.push(`/shop?search=${encodeURIComponent(debounced)}`);
                  }}
                  className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-border py-2.5 text-sm font-semibold text-fg transition hover:border-plum hover:text-link"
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
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-between border-b border-border/70 py-3.5 font-display text-xl font-medium text-fg transition hover:text-link"
                >
                  {link.label}
                  <ArrowRight className="h-5 w-5 text-muted" />
                </Link>
              ))}
            </nav>
            <p className="mt-7 text-sm font-semibold text-muted">Categories</p>
            <div className="mt-2 grid grid-cols-2 gap-x-4">
              {(categories ?? []).map((category) => (
                <Link key={category._id} href={`/shop?category=${category.slug}`} onClick={() => setMenuOpen(false)} className="py-2.5 text-[15px] font-medium text-fg">
                  {category.name.replace(/ Collection$/, "")}
                </Link>
              ))}
            </div>
            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <Link href="/track-order" className="flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-3 text-sm font-semibold">
                <Package className="h-4 w-4 text-link" /> Track order
              </Link>
              <Link href="/wishlist" className="flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-3 text-sm font-semibold">
                <Heart className="h-4 w-4 " /> Wishlist {wishlistCount > 0 ? `(${wishlistCount})` : ""}
              </Link>
              <Link href="/account" className="flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-3 text-sm font-semibold">
                <User className="h-4 w-4 text-link" /> My account
              </Link>
              <Link href="/contact" className="flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-3 text-sm font-semibold">
                <MessageCircle className="h-4 w-4" /> Contact us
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
    </>
  );
}
