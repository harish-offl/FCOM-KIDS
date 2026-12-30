"use client";

import { useCart } from "@/components/cart-provider";
import { useWishlist } from "@/components/wishlist-provider";
import { cn } from "@/lib/utils";
import { Heart, Home, LayoutGrid, Search, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEM = "relative flex h-14 flex-col items-center justify-center gap-1 text-xs font-semibold";

function Count({ value }: { value: number }) {
  if (value <= 0) return null;
  return (
    <span className="absolute left-1/2 top-1 ml-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-fg px-1 text-xs text-bg">
      {value}
    </span>
  );
}

/** Thumb-reach navigation for phones. Hidden where a page has its own bottom action or needs focus. */
export function MobileNav({ onSearch }: { onSearch: () => void }) {
  const pathname = usePathname();
  const { count, setDrawerOpen } = useCart();
  const { count: wishlistCount } = useWishlist();

  if (["/product/", "/checkout", "/cart"].some((path) => pathname.startsWith(path))) return null;

  const tone = (active: boolean) => (active ? "text-fg" : "text-muted");
  return (
    <nav
      aria-label="Quick navigation"
      className="no-print fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-bg pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <Link href="/" className={cn(ITEM, tone(pathname === "/"))} aria-current={pathname === "/" ? "page" : undefined}>
        <Home className="h-5 w-5" /> Home
      </Link>
      <Link href="/shop" className={cn(ITEM, tone(pathname === "/shop"))} aria-current={pathname === "/shop" ? "page" : undefined}>
        <LayoutGrid className="h-5 w-5" /> Shop
      </Link>
      <button type="button" onClick={onSearch} className={cn(ITEM, tone(false))}>
        <Search className="h-5 w-5" /> Search
      </button>
      <Link href="/wishlist" className={cn(ITEM, tone(pathname === "/wishlist"))} aria-current={pathname === "/wishlist" ? "page" : undefined}>
        <Heart className="h-5 w-5" /> Wishlist
        <Count value={wishlistCount} />
      </Link>
      <button type="button" onClick={() => setDrawerOpen(true)} className={cn(ITEM, tone(false))} aria-label={`Open bag with ${count} items`}>
        <ShoppingBag className="h-5 w-5" /> Bag
        <Count value={count} />
      </button>
    </nav>
  );
}
