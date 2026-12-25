"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

export type CartItem = {
  productId: string;
  variantId: string;
  productName: string;
  slug: string;
  size: string;
  colour: string;
  image?: string;
  unitPrice: number;
  mrp: number;
  quantity: number;
  maxQuantity?: number;
};

type CartContextValue = {
  items: CartItem[];
  count: number;
  subtotal: number;
  ready: boolean;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  addItem: (item: Omit<CartItem, "quantity"> & { quantity?: number }, opts?: { silent?: boolean; openDrawer?: boolean }) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  removeItem: (variantId: string) => void;
  clearCart: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "fcom_cart_v1";

function sanitize(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is CartItem => Boolean(item && typeof item === "object"))
    .filter((item) => typeof item.variantId === "string" && typeof item.productId === "string" && Number.isFinite(item.unitPrice) && Number.isFinite(item.quantity))
    .map((item) => ({
      ...item,
      quantity: Math.max(1, Math.min(10, Math.round(item.quantity))),
    }));
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) setItems(sanitize(JSON.parse(raw)));
    } catch {
      setItems([]);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items, ready]);

  const addItem = useCallback<CartContextValue["addItem"]>((incoming, opts) => {
    const qty = Math.max(1, Math.min(10, Math.round(incoming.quantity ?? 1)));
    let added = false;
    setItems((prev) => {
      const existing = prev.find((i) => i.variantId === incoming.variantId);
      const limit = Math.min(10, incoming.maxQuantity && incoming.maxQuantity > 0 ? incoming.maxQuantity : 10);
      if (existing) {
        const nextQty = Math.min(limit, existing.quantity + qty);
        added = nextQty > existing.quantity;
        return prev.map((i) =>
          i.variantId === incoming.variantId
            ? { ...i, ...incoming, quantity: nextQty, maxQuantity: incoming.maxQuantity ?? i.maxQuantity }
            : i,
        );
      }
      added = true;
      return [...prev, { ...incoming, quantity: Math.min(limit, qty) }];
    });
    if (!opts?.silent) {
      if (added) toast.success(`${incoming.productName} (${incoming.size}) added to bag`);
      else toast.info("Maximum quantity reached for this size");
    }
    if (opts?.openDrawer) setDrawerOpen(true);
  }, []);

  const updateQuantity = useCallback((variantId: string, quantity: number) => {
    setItems((prev) =>
      prev
        .map((item) => {
          if (item.variantId !== variantId) return item;
          const limit = Math.min(10, item.maxQuantity && item.maxQuantity > 0 ? item.maxQuantity : 10);
          return { ...item, quantity: Math.min(limit, Math.max(0, Math.round(quantity))) };
        })
        .filter((item) => item.quantity > 0),
    );
  }, []);

  const removeItem = useCallback((variantId: string) => {
    setItems((prev) => prev.filter((i) => i.variantId !== variantId));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const { count, subtotal } = useMemo(() => {
    return items.reduce(
      (acc, item) => ({ count: acc.count + item.quantity, subtotal: acc.subtotal + item.unitPrice * item.quantity }),
      { count: 0, subtotal: 0 },
    );
  }, [items]);

  const value = useMemo<CartContextValue>(
    () => ({ items, count, subtotal, ready, drawerOpen, setDrawerOpen, addItem, updateQuantity, removeItem, clearCart }),
    [items, count, subtotal, ready, drawerOpen, addItem, updateQuantity, removeItem, clearCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
