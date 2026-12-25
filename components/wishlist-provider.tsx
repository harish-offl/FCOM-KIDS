"use client";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useMutation, useQuery } from "convex/react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

type WishlistProduct = {
  _id: Id<"products">;
  name: string;
  slug: string;
  image?: string;
  price: number;
  mrp: number;
  compareAtPrice?: number;
  discountPercent: number;
  sizes: string[];
  sizesInStock: string[];
  categoryName: string;
  addedAt: number;
};

type WishlistContextValue = {
  customerKey: string | null;
  items: WishlistProduct[] | undefined;
  count: number;
  isWishlisted: (productId: string) => boolean;
  toggle: (productId: string, name?: string) => Promise<void>;
};

const WishlistContext = createContext<WishlistContextValue | null>(null);
const KEY_STORAGE = "fcom_customer_key";

function newKey() {
  try {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  } catch {
    // ignore
  }
  return `fcom-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
}

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const [customerKey, setCustomerKey] = useState<string | null>(null);

  useEffect(() => {
    try {
      let key = window.localStorage.getItem(KEY_STORAGE);
      if (!key || key.length < 8) {
        key = newKey();
        window.localStorage.setItem(KEY_STORAGE, key);
      }
      setCustomerKey(key);
    } catch {
      setCustomerKey(newKey());
    }
  }, []);

  const items = useQuery(api.wishlist.list, customerKey ? { customerKey } : "skip") as WishlistProduct[] | undefined;
  const toggleMutation = useMutation(api.wishlist.toggle);

  const isWishlisted = useCallback(
    (productId: string) => Boolean(items?.some((item) => item._id === productId)),
    [items],
  );

  const toggle = useCallback(
    async (productId: string, name?: string) => {
      if (!customerKey) return;
      try {
        const result = await toggleMutation({ customerKey, productId: productId as Id<"products"> });
        if (result.added) toast.success(`${name ?? "Product"} saved to wishlist`);
        else toast.info("Removed from wishlist");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not update wishlist");
      }
    },
    [customerKey, toggleMutation],
  );

  const value = useMemo<WishlistContextValue>(
    () => ({ customerKey, items, count: items?.length ?? 0, isWishlisted, toggle }),
    [customerKey, items, isWishlisted, toggle],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error("useWishlist must be used inside WishlistProvider");
  return ctx;
}
