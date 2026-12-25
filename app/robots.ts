import type { MetadataRoute } from "next";

const BASE = (process.env.NEXT_PUBLIC_SITE_URL || "https://fcomkids.in").replace(/\/$/, "");

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/admin/", "/order/", "/account", "/cart", "/checkout", "/api/"],
      },
    ],
    sitemap: `${BASE}/sitemap.xml`,
  };
}
