import type { Metadata, Viewport } from "next";
import { Manrope, Outfit } from "next/font/google";
import { Providers } from "@/components/providers";
import { Intro } from "@/components/intro/Intro";
import "./globals.css";

const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit", display: "swap" });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "FCOM Kids — Fashion Comfort | Premium Kidswear from Madurai",
    template: "%s · FCOM Kids",
  },
  description:
    "FCOM Kids – Fashion Comfort is a Madurai-born premium children's fashion label. Shop playful denim, shirts, co-ord sets, shorts, sweatshirts and footwear built for all-day comfort.",
  keywords: ["FCOM Kids", "Fashion Comfort", "kids fashion", "children's clothing", "Madurai kidswear", "kids denim", "co-ord sets"],
  applicationName: "FCOM Kids",
  icons: { icon: "/favicon.svg" },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: siteUrl,
    siteName: "FCOM Kids",
    title: "FCOM Kids — Big comfort for little trendsetters",
    description: "Playful, premium kidswear crafted for movement, mischief and every big day out.",
    images: [{ url: "/api/placeholder?title=FCOM%20Kids&subtitle=Fashion%20Comfort&kind=hero&bg=plum&seed=og", width: 1200, height: 1200, alt: "FCOM Kids" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "FCOM Kids — Fashion Comfort",
    description: "Premium, playful kidswear from Madurai.",
    images: ["/api/placeholder?title=FCOM%20Kids&subtitle=Fashion%20Comfort&kind=hero&bg=plum&seed=og"],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#FFFFFF",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${outfit.variable} ${manrope.variable}`}>
      <body>
        <Intro />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}