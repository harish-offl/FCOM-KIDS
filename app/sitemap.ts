import type { MetadataRoute } from "next";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";

const BASE = (process.env.NEXT_PUBLIC_SITE_URL || "https://fcomkids.in").replace(/\/$/, "");

const STATIC_PATHS = [
  "",
  "/shop",
  "/collections",
  "/wishlist",
  "/about",
  "/contact",
  "/shipping",
  "/returns",
  "/privacy",
  "/terms",
  "/track-order",
  "/account",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = STATIC_PATHS.map((path) => ({
    url: `${BASE}${path}`,
    lastModified: now,
    changeFrequency: path === "" || path === "/shop" ? "daily" : "monthly",
    priority: path === "" ? 1 : path === "/shop" ? 0.9 : 0.5,
  }));

  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!url) return entries;

  try {
    const client = new ConvexHttpClient(url);
    const [products, collections] = await Promise.all([
      client.query(api.catalog.shopProducts, { sort: "newest" }) as Promise<{ products?: { slug: string; addedAt?: number }[] }>,
      client.query(api.catalog.listCollections, {}) as Promise<{ slug: string }[]>,
    ]);
    for (const product of products.products ?? []) {
      entries.push({
        url: `${BASE}/product/${product.slug}`,
        lastModified: product.addedAt ? new Date(product.addedAt) : now,
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }
    for (const collection of collections) {
      entries.push({
        url: `${BASE}/collections/${collection.slug}`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }
  } catch {
    // Keep static routes if the Convex deployment is unreachable during build.
  }

  return entries;
}
