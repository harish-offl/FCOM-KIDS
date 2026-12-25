import { mutation } from "./_generated/server";
import type { Id } from "./_generated/dataModel";

const DAY = 24 * 60 * 60 * 1000;

function ph(title: string, kind: string, bg: string, seed: number, subtitle = "FCOM Kids") {
  const params = new URLSearchParams({
    title,
    subtitle,
    kind,
    bg,
    seed: String(seed),
  });
  return `/api/placeholder?${params.toString()}`;
}

function variantSku(base: string, size: string) {
  return `${base}-${size.replace(/[^A-Za-z0-9]/g, "").toUpperCase()}`;
}

export const run = mutation({
  args: {},
  handler: async (ctx) => {
    const existingProducts = await ctx.db.query("products").take(1);
    const existingHomepage = await ctx.db
      .query("homepageContent")
      .withIndex("by_key", (q) => q.eq("key", "main"))
      .unique();
    const existingAdmins = await ctx.db.query("adminUsers").take(1);
    if (existingAdmins.length === 0) {
      const now = Date.now();
      await ctx.db.insert("adminUsers", {
        name: "FCOM Owner",
        email: "admin@fcomkids.in",
        passwordHash:
          "scrypt:83155ce99eaf2e98a0b137d361e3393b:a9012077601b83003622d14b1dc5b6cc960f786f002cc1e688951930a62a4fc83c562f9864bc88d7c6547e812cb1f149b71af2cc36288c7ff5a3dc0646fdfa55",
        role: "owner",
        active: true,
        failedAttempts: 0,
        createdAt: now,
        updatedAt: now,
      });
    }
    if (existingProducts.length > 0 && existingHomepage) {
      return { seeded: false, message: "Store already contains data — seed skipped." };
    }

    const now = Date.now();

    // ── Categories ────────────────────────────────────────────────────────
    const categoryDefs = [
      {
        name: "Boys Collection",
        slug: "boys",
        description: "Playful, durable fits for everyday adventures.",
        accent: "plum",
        kind: "shirt",
        bg: "plum",
      },
      {
        name: "Girls Collection",
        slug: "girls",
        description: "Bright prints and easy-breezy silhouettes.",
        accent: "crimson",
        kind: "set",
        bg: "crimson",
      },
      {
        name: "Shirts",
        slug: "shirts",
        description: "Denim, lycra, viscose and checked shirts.",
        accent: "sunshine",
        kind: "shirt",
        bg: "sunshine",
      },
      {
        name: "Denim Collection",
        slug: "denim",
        description: "Rugged denim that keeps up with every jump.",
        accent: "espresso",
        kind: "denim",
        bg: "espresso",
      },
      {
        name: "Shorts",
        slug: "shorts",
        description: "Cool comfort for sunny days.",
        accent: "sunshine",
        kind: "shorts",
        bg: "sunshine",
      },
      {
        name: "Co-ord Sets",
        slug: "co-ord-sets",
        description: "Matching sets with zero effort.",
        accent: "plum",
        kind: "set",
        bg: "plum",
      },
      {
        name: "Sweatshirts",
        slug: "sweatshirts",
        description: "Cosy layers for chilly evenings.",
        accent: "crimson",
        kind: "sweatshirt",
        bg: "crimson",
      },
      {
        name: "Footwear",
        slug: "footwear",
        description: "Everyday shoes built for play.",
        accent: "sunshine",
        kind: "shoes",
        bg: "espresso",
      },
    ];
    const categoryIds = new Map<string, Id<"categories">>();
    for (let i = 0; i < categoryDefs.length; i += 1) {
      const def = categoryDefs[i];
      const id = await ctx.db.insert("categories", {
        name: def.name,
        slug: def.slug,
        description: def.description,
        image: ph(def.name, def.kind, def.bg, 10 + i, "Shop collection"),
        accent: def.accent,
        sortOrder: i + 1,
        active: true,
        createdAt: now,
        updatedAt: now,
      });
      categoryIds.set(def.slug, id);
    }

    // ── Products (demo catalogue data — edit in Admin → Products) ─────────
    const kidsSizes4 = ["4-5Y", "6-7Y", "8-9Y", "10-11Y"];
    const kidsSizes5 = ["2-3Y", "4-5Y", "6-7Y", "8-9Y", "10-11Y"];
    const productDefs = [
      {
        name: "3 Pieces Multicolor Denim Shirt",
        slug: "3-pieces-multicolor-denim-shirt",
        category: "denim",
        kind: "shirt",
        bg: "plum",
        basePrice: 1199,
        discountPrice: 899,
        sizes: kidsSizes4,
        colours: ["Multicolour"],
        sku: "FCOM-DNM-001",
        isNewArrival: true,
        isBestSeller: false,
        isFeatured: true,
        soldCount: 7,
      },
      {
        name: "Denim Shirt",
        slug: "denim-shirt",
        category: "denim",
        kind: "denim",
        bg: "espresso",
        basePrice: 999,
        sizes: kidsSizes5,
        colours: ["Blue"],
        sku: "FCOM-DNM-002",
        isNewArrival: false,
        isBestSeller: true,
        isFeatured: true,
        soldCount: 14,
      },
      {
        name: "Christmas Design Shirt",
        slug: "christmas-design-shirt",
        category: "shirts",
        kind: "shirt",
        bg: "crimson",
        basePrice: 799,
        discountPrice: 699,
        sizes: kidsSizes4,
        colours: ["Red"],
        sku: "FCOM-SHT-003",
        isNewArrival: true,
        isBestSeller: false,
        isFeatured: true,
        soldCount: 5,
      },
      {
        name: "Lycra Shirt",
        slug: "lycra-shirt",
        category: "shirts",
        kind: "shirt",
        bg: "sunshine",
        basePrice: 599,
        sizes: kidsSizes4,
        colours: ["Navy"],
        sku: "FCOM-SHT-004",
        isNewArrival: false,
        isBestSeller: true,
        isFeatured: false,
        soldCount: 9,
      },
      {
        name: "Viscose Shirt",
        slug: "viscose-shirt",
        category: "shirts",
        kind: "shirt",
        bg: "plum",
        basePrice: 649,
        sizes: kidsSizes4,
        colours: ["White"],
        sku: "FCOM-SHT-005",
        isNewArrival: false,
        isBestSeller: false,
        isFeatured: false,
        soldCount: 4,
      },
      {
        name: "Shorts",
        slug: "shorts",
        category: "shorts",
        kind: "shorts",
        bg: "sunshine",
        basePrice: 499,
        sizes: kidsSizes4,
        colours: ["Olive"],
        sku: "FCOM-SHR-006",
        isNewArrival: false,
        isBestSeller: true,
        isFeatured: false,
        soldCount: 18,
      },
      {
        name: "Jean Pants",
        slug: "jean-pants",
        category: "denim",
        kind: "denim",
        bg: "espresso",
        basePrice: 899,
        sizes: kidsSizes4,
        colours: ["Indigo"],
        sku: "FCOM-DNM-007",
        isNewArrival: false,
        isBestSeller: true,
        isFeatured: false,
        soldCount: 11,
      },
      {
        name: "Airport Cordset",
        slug: "airport-cordset",
        category: "co-ord-sets",
        kind: "set",
        bg: "plum",
        basePrice: 1099,
        discountPrice: 949,
        sizes: kidsSizes4,
        colours: ["Beige"],
        sku: "FCOM-COR-008",
        isNewArrival: true,
        isBestSeller: false,
        isFeatured: true,
        soldCount: 8,
      },
      {
        name: "Naslen Checked Shirt",
        slug: "naslen-checked-shirt",
        category: "shirts",
        kind: "shirt",
        bg: "crimson",
        basePrice: 749,
        sizes: kidsSizes4,
        colours: ["Brown Check"],
        sku: "FCOM-SHT-009",
        isNewArrival: false,
        isBestSeller: true,
        isFeatured: false,
        soldCount: 10,
      },
      {
        name: "Shacket",
        slug: "shacket",
        category: "denim",
        kind: "denim",
        bg: "espresso",
        basePrice: 949,
        sizes: kidsSizes4,
        colours: ["Charcoal"],
        sku: "FCOM-DNM-010",
        isNewArrival: false,
        isBestSeller: false,
        isFeatured: true,
        soldCount: 3,
      },
      {
        name: "3 Pieces Spider-Man Cordset",
        slug: "3-pieces-spider-man-cordset",
        category: "co-ord-sets",
        kind: "set",
        bg: "crimson",
        basePrice: 1199,
        discountPrice: 999,
        sizes: kidsSizes4,
        colours: ["Red/Blue"],
        sku: "FCOM-COR-011",
        isNewArrival: true,
        isBestSeller: false,
        isFeatured: true,
        soldCount: 12,
      },
      {
        name: "Shoes",
        slug: "shoes",
        category: "footwear",
        kind: "shoes",
        bg: "sunshine",
        basePrice: 799,
        sizes: ["UK 8", "UK 9", "UK 10", "UK 11", "UK 12"],
        colours: ["White"],
        sku: "FCOM-FTW-012",
        isNewArrival: false,
        isBestSeller: false,
        isFeatured: false,
        soldCount: 6,
      },
      {
        name: "Korean Sweatshirts – Unisex",
        slug: "korean-sweatshirts-unisex",
        category: "sweatshirts",
        kind: "sweatshirt",
        bg: "plum",
        basePrice: 899,
        discountPrice: 799,
        sizes: kidsSizes5,
        colours: ["Grey"],
        sku: "FCOM-SWT-013",
        isNewArrival: true,
        isBestSeller: true,
        isFeatured: true,
        soldCount: 20,
      },
    ];

    const productIds: Id<"products">[] = [];
    for (let i = 0; i < productDefs.length; i += 1) {
      const def = productDefs[i];
      const categoryId = categoryIds.get(def.category);
      if (!categoryId) continue;
      const createdAt = now - i * 3 * DAY;
      const images = [
        { url: ph(def.name, def.kind, def.bg, i * 2 + 1, "FCOM Kids"), alt: `${def.name} — demo image 1` },
        { url: ph(def.name, def.kind, def.bg, i * 2 + 2, "Fashion Comfort"), alt: `${def.name} — demo image 2` },
      ];
      const productId = await ctx.db.insert("products", {
        name: def.name,
        slug: def.slug,
        description: `Demo catalogue listing for the ${def.name}. Update the description, pricing, images, sizes and stock from the FCOM admin dashboard before going live.`,
        shortDescription: "Demo listing — edit in Admin → Products.",
        categoryId,
        images,
        basePrice: def.basePrice,
        discountPrice: def.discountPrice,
        sku: def.sku,
        sizes: def.sizes,
        colours: def.colours,
        status: "published",
        isFeatured: def.isFeatured,
        isNewArrival: def.isNewArrival,
        isBestSeller: def.isBestSeller,
        deliveryInfo: "Demo delivery info — dispatch within 1–2 business days. Update in the product editor.",
        fabricCare: "Demo care note — gentle machine wash, do not bleach. Update in the product editor.",
        soldCount: def.soldCount,
        createdAt,
        updatedAt: createdAt,
      });
      productIds.push(productId);

      for (let s = 0; s < def.sizes.length; s += 1) {
        const size = def.sizes[s];
        const sku = variantSku(def.sku, size);
        const variantId = await ctx.db.insert("productVariants", {
          productId,
          sku,
          size,
          colour: def.colours[0],
          active: true,
          createdAt,
          updatedAt: createdAt,
        });
        // Demo stock — one low-stock and one out-of-stock variant for testing alerts
        let available = 16 - s * 3;
        if (i === 4 && s === 0) available = 2;
        if (i === 6 && s === def.sizes.length - 1) available = 0;
        await ctx.db.insert("inventory", {
          productId,
          variantId,
          sku,
          size,
          colour: def.colours[0],
          available,
          reserved: 0,
          lowStockThreshold: 5,
          updatedAt: createdAt,
        });
        await ctx.db.insert("stockAdjustments", {
          productId,
          variantId,
          sku,
          delta: available,
          previousAvailable: 0,
          newAvailable: available,
          reason: "initial_stock",
          note: "Seeded demo stock",
          createdAt,
        });
      }
    }

    // ── Collections ───────────────────────────────────────────────────────
    const pick = (slugs: string[]) =>
      productDefs
        .filter((d) => slugs.includes(d.slug))
        .map((d) => productIds[productDefs.indexOf(d)])
        .filter((id): id is Id<"products"> => Boolean(id));

    const collectionDefs = [
      {
        title: "Everyday Comfort",
        slug: "everyday-comfort",
        description: "Soft, easy pieces that go from school runs to playgrounds.",
        badge: "Comfy picks",
        kind: "sweatshirt",
        bg: "plum",
        productIds: pick(["shorts", "korean-sweatshirts-unisex", "lycra-shirt", "shoes"]),
      },
      {
        title: "Denim Days",
        slug: "denim-days",
        description: "Rugged denim shirts, shackets and jeans built for big adventures.",
        badge: "Rugged & ready",
        kind: "denim",
        bg: "espresso",
        productIds: pick(["denim-shirt", "3-pieces-multicolor-denim-shirt", "jean-pants", "shacket"]),
      },
      {
        title: "Party & Festive",
        slug: "party-festive",
        description: "Eye-catching prints and co-ords for celebrations and photos.",
        badge: "Celebration edit",
        kind: "set",
        bg: "crimson",
        productIds: pick(["christmas-design-shirt", "3-pieces-spider-man-cordset", "airport-cordset", "naslen-checked-shirt"]),
      },
      {
        title: "Matching Sets",
        slug: "matching-sets",
        description: "Cord sets that take the guesswork out of getting dressed.",
        badge: "Zero-effort style",
        kind: "set",
        bg: "sunshine",
        productIds: pick(["airport-cordset", "3-pieces-spider-man-cordset"]),
      },
    ];
    for (let i = 0; i < collectionDefs.length; i += 1) {
      const def = collectionDefs[i];
      await ctx.db.insert("collections", {
        title: def.title,
        slug: def.slug,
        description: def.description,
        image: ph(def.title, def.kind, def.bg, 50 + i, "Collection"),
        badge: def.badge,
        productIds: def.productIds,
        active: true,
        sortOrder: i + 1,
        createdAt: now,
        updatedAt: now,
      });
    }

    // ── Offers & coupons (demo) ───────────────────────────────────────────
    await ctx.db.insert("offers", {
      title: "Welcome offer",
      subtitle: "Get 10% off your first order",
      description: "Use coupon WELCOME10 at checkout. Minimum order ₹499. Demo offer — edit in Admin → Offers.",
      badge: "NEW HERE",
      ctaLabel: "Shop now",
      ctaHref: "/shop",
      active: true,
      sortOrder: 1,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("offers", {
      title: "Free shipping",
      subtitle: "On orders above ₹999",
      description: "Complimentary delivery across India on demo orders above ₹999.",
      badge: "SHIPPING",
      ctaLabel: "Explore",
      ctaHref: "/shop",
      active: true,
      sortOrder: 2,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("coupons", {
      code: "WELCOME10",
      title: "Demo welcome offer (10% off)",
      type: "percentage",
      value: 10,
      minPurchase: 499,
      maxDiscount: 100,
      usageLimit: 500,
      usageCount: 0,
      active: true,
      expiresAt: now + 60 * DAY,
      createdAt: now,
      updatedAt: now,
    });

    // ── Banners ───────────────────────────────────────────────────────────
    await ctx.db.insert("banners", {
      title: "The Big Comfort Drop",
      subtitle: "New arrivals for tiny trendsetters",
      description: "Fresh denim, shirts, co-ords and cosy layers — playful fits built for all-day comfort.",
      badge: "NEW SEASON",
      image: { url: ph("The Big Comfort Drop", "hero", "plum", 101, "FCOM Kids") },
      ctaLabel: "Shop the drop",
      ctaHref: "/shop?new=1",
      placement: "home_promo",
      theme: "plum",
      active: true,
      sortOrder: 1,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("banners", {
      title: "Festive shirts & co-ords",
      subtitle: "Ready for every celebration",
      description: "Bright prints and easy co-ords for birthdays, festivals and family photos.",
      badge: "FESTIVE EDIT",
      image: { url: ph("Festive Edit", "set", "crimson", 102, "FCOM Kids") },
      ctaLabel: "View festive picks",
      ctaHref: "/collections/party-festive",
      placement: "shop_top",
      theme: "crimson",
      active: true,
      sortOrder: 1,
      createdAt: now,
      updatedAt: now,
    });

    // ── Approved + pending demo reviews ───────────────────────────────────
    const reviewSeed = [
      {
        productIndex: 12,
        name: "Priya S.",
        email: "priya.demo@example.com",
        rating: 5,
        title: "So soft and cosy!",
        body: "My son refuses to take off his new sweatshirt. The fabric feels premium and the fit is perfect for school days. (Demo review)",
        status: "approved" as const,
      },
      {
        productIndex: 1,
        name: "Karthik R.",
        email: "karthik.demo@example.com",
        rating: 5,
        title: "Great denim quality",
        body: "Sturdy stitching and a comfortable fit. Delivery to Madurai was quick. (Demo review)",
        status: "approved" as const,
      },
      {
        productIndex: 10,
        name: "Divya M.",
        email: "divya.demo@example.com",
        rating: 4,
        title: "Birthday hit!",
        body: "The colours are bright and my nephew loved the Spider-Man set. Ordered one size up and it fits well. (Demo review)",
        status: "approved" as const,
      },
      {
        productIndex: 0,
        name: "Aravind K.",
        email: "aravind.demo@example.com",
        rating: 4,
        title: "Lovely multicolour shirt",
        body: "Waiting to see how it washes, but first impressions are great. (Demo review — pending moderation)",
        status: "pending" as const,
      },
      {
        productIndex: 5,
        name: "Meena T.",
        email: "meena.demo@example.com",
        rating: 5,
        title: "Perfect summer shorts",
        body: "Light, breathable and my daughter loves the pockets. (Demo review — pending moderation)",
        status: "pending" as const,
      },
    ];
    for (const review of reviewSeed) {
      const product = productDefs[review.productIndex];
      const productId = productIds[review.productIndex];
      if (!product || !productId) continue;
      await ctx.db.insert("reviews", {
        productId,
        productName: product.name,
        customerName: review.name,
        customerEmail: review.email,
        rating: review.rating,
        title: review.title,
        body: review.body,
        status: review.status,
        createdAt: now - review.productIndex * DAY,
        updatedAt: now,
        moderatedAt: review.status === "approved" ? now : undefined,
      });
    }

    // ── Homepage content ──────────────────────────────────────────────────
    await ctx.db.insert("homepageContent", {
      key: "main",
      announcement: {
        text: "New season drop is live — free shipping on orders above ₹999",
        active: true,
        linkLabel: "Shop new arrivals",
        linkHref: "/shop?new=1",
      },
      hero: {
        eyebrow: "FCOM Kids · Madurai",
        heading: "Big comfort for little trendsetters.",
        highlight: "little trendsetters.",
        description:
          "Playful, premium kidswear crafted for movement, mischief and every big day out. Denim, shirts, co-ords and more — designed for Fashion Comfort.",
        image: { url: ph("Play All Day", "hero", "plum", 201, "FCOM KIDS") },
        secondaryImage: { url: ph("Fashion Comfort", "hero", "sunshine", 202, "NEW SEASON") },
        primaryCta: { label: "Shop Now", href: "/shop" },
        secondaryCta: { label: "Explore Collections", href: "/collections" },
        active: true,
      },
      featuredCategoryIds: Array.from(categoryIds.values()),
      featuredProductIds: [0, 1, 7, 10, 12, 2]
        .map((i) => productIds[i])
        .filter((id): id is Id<"products"> => Boolean(id)),
      about: {
        title: "A kids' label from Madurai, made for everyday adventures.",
        description:
          "FCOM – Fashion Comfort started with a simple idea: kids' clothes should feel as good as they look. From durable denim and breezy shirts to matching co-ord sets, every piece is chosen for busy days, celebratory moments and everything in between.",
        image: { url: ph("Made in Madurai", "set", "crimson", 203, "FCOM Kids") },
        points: [
          { title: "Thoughtful fabrics", description: "Soft, breathable and easy-to-care materials." },
          { title: "Made to move", description: "Comfortable fits for play, school and travel." },
          { title: "Playful style", description: "Bright colours, fun prints and timeless denim." },
        ],
      },
      whyChoose: {
        title: "Why choose FCOM Kids?",
        description: "Five reasons parents keep coming back to FCOM – Fashion Comfort.",
        items: [
          { title: "Fashion Comfort", description: "Style that never compromises on all-day comfort." },
          { title: "Quality Collections", description: "Carefully selected fabrics and sturdy stitching." },
          { title: "Trendy Designs", description: "Fresh prints and silhouettes kids actually want to wear." },
          { title: "Comfortable Fabrics", description: "Soft, skin-friendly materials for sensitive little ones." },
          { title: "Affordable Fashion", description: "Premium looks at parent-friendly prices." },
        ],
      },
      testimonials: {
        title: "Loved by parents & little ones",
        description: "Sample testimonials — replace with your own in Admin → Homepage Content.",
        items: [
          {
            name: "Priya S.",
            location: "Madurai",
            text: "The sweatshirt is so soft and cosy. My son wants to wear it every day!",
            rating: 5,
          },
          {
            name: "Karthik R.",
            location: "Chennai",
            text: "Great denim quality and quick delivery. Will definitely order again.",
            rating: 5,
          },
          {
            name: "Divya M.",
            location: "Coimbatore",
            text: "Colourful, comfortable and well-priced. The co-ord set was a birthday hit!",
            rating: 4,
          },
        ],
      },
      social: {
        title: "Follow the fun",
        handle: "@fcomkids",
        instagramUrl: "https://www.instagram.com/",
        images: [
          { url: ph("Playtime", "shorts", "sunshine", 301, "@fcomkids") },
          { url: ph("Denim Days", "denim", "espresso", 302, "@fcomkids") },
          { url: ph("Party Ready", "set", "crimson", 303, "@fcomkids") },
          { url: ph("Cosy Layers", "sweatshirt", "plum", 304, "@fcomkids") },
          { url: ph("Little Steps", "shoes", "sunshine", 305, "@fcomkids") },
          { url: ph("Bright Shirts", "shirt", "crimson", 306, "@fcomkids") },
        ],
      },
      newsletter: {
        title: "Join the FCOM family",
        description: "Be first to know about new arrivals, festive edits and exclusive offers.",
      },
      footer: {
        description:
          "FCOM – Fashion Comfort is a Madurai-born kidswear label creating playful, comfortable and affordable fashion for boys and girls.",
        copyright: "© 2026 FCOM – Fashion Comfort. All rights reserved.",
      },
      sections: {
        announcement: true,
        categories: true,
        newArrivals: true,
        bestSellers: true,
        promo: true,
        featuredCollections: true,
        whyChoose: true,
        about: true,
        reviews: true,
        social: true,
        newsletter: true,
      },
      updatedAt: now,
    });

    // ── Store settings ────────────────────────────────────────────────────
    await ctx.db.insert("siteSettings", {
      key: "main",
      storeName: "FCOM Kids",
      tagline: "Fashion Comfort",
      logoText: "FCOM",
      faviconUrl: "/favicon.svg",
      address: "FCOM – Fashion Comfort, Madurai, Tamil Nadu, India",
      contactNumber: "+91 90000 00000",
      whatsappNumber: "919000000000",
      email: "hello@fcomkids.in",
      social: {
        instagram: "https://www.instagram.com/",
      },
      shippingCharge: 49,
      freeShippingThreshold: 999,
      policies: {
        shipping:
          "Orders are usually dispatched within 1–2 business days. Demo shipping charge is ₹49 and orders above ₹999 qualify for free shipping. Delivery timelines depend on your PIN code and courier partners. (Sample policy — review and update in Admin → Settings before going live.)",
        returns:
          "We want every FCOM Kids purchase to fit perfectly. If something isn't right, contact us within 7 days of delivery with your order number and we'll help with an exchange or return as per our policy. Items should be unused with original tags. (Sample policy — update in Admin → Settings.)",
        privacy:
          "We collect only the information needed to process and deliver your orders — such as your name, contact details and delivery address. We never sell your personal data. Payment credentials are handled by secure payment partners and are never stored by us. (Sample policy — update in Admin → Settings.)",
        terms:
          "By using this website and placing an order you agree to provide accurate contact and delivery details. Orders are subject to stock availability and payment verification. Prices and offers may change without notice. (Sample terms — update in Admin → Settings.)",
      },
      customisation: {
        headingFont: "bricolage",
        bodyFont: "inter",
        defaultTheme: "light",
        allowThemeToggle: false,
        heroLayout: "editorial",
        radius: "soft",
        announcementTicker: true,
        announcementTickerSpeed: "slow",
        announcementTickerDirection: "left",
        colors: {
          cream: "#F7EEDD",
          espresso: "#291D1D",
          plum: "#8E2676",
          sunshine: "#F3B01C",
          crimson: "#EE342F",
        },
      },
      updatedAt: now,
    });

    // ── Payment settings (demo UPI ID — update before going live) ─────────
    await ctx.db.insert("paymentSettings", {
      key: "main",
      codEnabled: true,
      codMaxAmount: 5000,
      codInstructions: "Pay in cash when your order is delivered. Please keep exact change ready.",
      upiEnabled: true,
      upiId: "fcomkids@upi",
      upiPayeeName: "FCOM – Fashion Comfort",
      upiInstructions:
        "Pay using any UPI app to the UPI ID shown, then enter the UTR / transaction reference number and optionally upload a payment screenshot. Orders are confirmed once payment is verified by our team.",
      razorpayEnabled: false,
      razorpayKeyId: "",
      razorpayInstructions:
        "Pay securely via UPI, cards, netbanking and wallets using Razorpay. Payments are verified automatically on the server.",
      updatedAt: now,
    });

    // ── Demo customer? None — only real orders create customers ───────────
    return { seeded: true, products: productIds.length, categories: categoryIds.size };
  },
});
