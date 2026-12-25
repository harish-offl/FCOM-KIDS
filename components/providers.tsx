"use client";

import { ConvexProvider, ConvexReactClient } from "convex/react";
import { useState } from "react";
import { Toaster } from "sonner";
import { CartProvider } from "./cart-provider";
import { CartDrawer } from "./site/cart-drawer";
import { SiteProvider } from "./site-provider";
import { WishlistProvider } from "./wishlist-provider";

function ThemedToaster() {
  return (
    <Toaster
      position="top-center"
      theme="light"
      toastOptions={{
        style: {
          fontFamily: "var(--font-body)",
          borderRadius: "14px",
          border: "1px solid var(--border)",
          background: "var(--card-strong)",
          color: "var(--fg)",
        },
      }}
    />
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () => new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL ?? "http://127.0.0.1:3210"),
  );

  return (
    <ConvexProvider client={client}>
      <SiteProvider>
        <CartProvider>
          <WishlistProvider>
            {children}
            <CartDrawer />
            <ThemedToaster />
          </WishlistProvider>
        </CartProvider>
      </SiteProvider>
    </ConvexProvider>
  );
}
