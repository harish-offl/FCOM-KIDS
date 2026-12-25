import type { NextConfig } from "next";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL ?? "http://127.0.0.1:3210";
let convexHost = "127.0.0.1";
let convexPort: string | undefined = "3210";
try {
  const parsed = new URL(convexUrl);
  convexHost = parsed.hostname;
  convexPort = parsed.port || undefined;
} catch {
  // keep local defaults
}

const nextConfig: NextConfig = {
  images: {
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [
      { protocol: "http", hostname: convexHost, port: convexPort },
      { protocol: "http", hostname: "127.0.0.1", port: "3210" },
      { protocol: "http", hostname: "localhost", port: "3210" },
      { protocol: "https", hostname: "**.convex.cloud" },
      { protocol: "https", hostname: "**.convex.site" },
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
    ],
  },
};

export default nextConfig;
