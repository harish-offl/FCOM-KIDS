"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { createContext, useContext, useEffect, useMemo } from "react";

export type SiteConfig = {
  storeName: string;
  tagline: string;
  logoText: string;
  logoImage?: string;
  faviconUrl?: string;
  address: string;
  contactNumber: string;
  whatsappNumber?: string;
  email: string;
  social: { instagram?: string; facebook?: string; youtube?: string; whatsapp?: string };
  shippingCharge: number;
  freeShippingThreshold: number;
  customisation: {
    headingFont: string;
    bodyFont: string;
    defaultTheme: "light" | "dark" | "system";
    allowThemeToggle: boolean;
    heroLayout: "editorial" | "centered" | "split";
    radius: "soft" | "sharp" | "pill";
    announcementTicker: boolean;
    announcementTickerSpeed?: "normal" | "slow";
    announcementTickerDirection?: "left" | "right";
    colors: {
      cream: string;
      espresso: string;
      plum: string;
      sunshine: string;
      crimson: string;
    };
  };
};

const SiteContext = createContext<{ config: SiteConfig | null | undefined }>({ config: undefined });

const FONTS: Record<string, string> = {
  bricolage: "var(--font-outfit)",
  inter: "var(--font-manrope)",
  fraunces: "var(--font-outfit)",
  space: "var(--font-outfit)",
  outfit: "var(--font-outfit)",
  manrope: "var(--font-manrope)",
};

const RADII: Record<string, string> = {
  soft: "0.75rem",
  sharp: "0.125rem",
  pill: "1.5rem",
};

export function SiteProvider({ children }: { children: React.ReactNode }) {
  const config = useQuery(api.content.getSiteConfig, {}) as SiteConfig | null | undefined;

  useEffect(() => {
    if (!config) return;
    const root = document.documentElement;
    const custom = config.customisation;
    if (custom?.colors) {
      root.style.setProperty("--brand-cream", custom.colors.cream);
      root.style.setProperty("--brand-espresso", custom.colors.espresso);
      root.style.setProperty("--brand-plum", custom.colors.plum);
      root.style.setProperty("--brand-sunshine", custom.colors.sunshine);
      root.style.setProperty("--brand-crimson", custom.colors.crimson);
    }
    root.style.setProperty("--font-heading", FONTS[custom?.headingFont] ?? "var(--font-outfit)");
    root.style.setProperty("--font-body", FONTS[custom?.bodyFont] ?? "var(--font-manrope)");
    root.style.setProperty("--radius", RADII[custom?.radius] ?? "0.75rem");

    if (config.faviconUrl) {
      const existing = document.querySelector<HTMLLinkElement>("link[rel='icon']");
      if (existing) existing.href = config.faviconUrl;
      else {
        const link = document.createElement("link");
        link.rel = "icon";
        link.href = config.faviconUrl;
        document.head.appendChild(link);
      }
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  const value = useMemo(() => ({ config }), [config]);
  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export function useSite() {
  return useContext(SiteContext);
}
