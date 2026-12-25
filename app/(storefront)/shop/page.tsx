"use client";

import { api } from "@/convex/_generated/api";
import { ProductGrid, type ProductCardData } from "@/components/site/product-card";
import { Badge, Button, EmptyState, Input, Select, SheetContent, Dialog, DialogTitle, Skeleton } from "@/components/ui";
import { cn, formatINR } from "@/lib/utils";
import { useQuery } from "convex/react";
import { ArrowRight, Check, Filter, PackageSearch, Search, SlidersHorizontal, Sparkles, Star, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";

type Facets = {
  categories: { _id: string; name: string; slug: string }[];
  sizes: string[];
  priceRange: { min: number; max: number };
  totalProducts: number;
};

type ShopBanner = { _id: string; title: string; subtitle?: string; description?: string; badge?: string; image?: string; ctaLabel?: string; ctaHref?: string; theme?: string };

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "featured", label: "Featured" },
  { value: "best_selling", label: "Best selling" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
];

function FilterPanel({
  facets,
  categories,
  selectedCategory,
  toggleCategory,
  selectedSizes,
  toggleSize,
  availability,
  setAvailability,
  priceInputs,
  setPriceInputs,
  applyPrice,
  onClear,
  activeCount,
}: {
  facets: Facets | undefined;
  categories: { _id: string; name: string; slug: string }[];
  selectedCategory: string;
  toggleCategory: (slug: string) => void;
  selectedSizes: string[];
  toggleSize: (size: string) => void;
  availability: string;
  setAvailability: (value: string) => void;
  priceInputs: { min: string; max: string };
  setPriceInputs: (value: { min: string; max: string }) => void;
  applyPrice: () => void;
  onClear: () => void;
  activeCount: number;
}) {
  return (
    <div className="space-y-7">
      <div className="flex items-center justify-between">
        <p className="font-display text-lg font-extrabold text-fg">Filters</p>
        {activeCount > 0 ? (
          <button type="button" onClick={onClear} className="text-xs font-bold text-plum hover:underline">
            Clear all ({activeCount})
          </button>
        ) : null}
      </div>

      <div>
        <p className="eyebrow text-muted">Category</p>
        <div className="mt-3 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => toggleCategory("")}
            className={cn(
              "flex items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-semibold transition",
              !selectedCategory ? "bg-fg text-bg" : "text-fg hover:bg-fg/5",
            )}
          >
            All styles
            {!selectedCategory ? <Check className="h-3.5 w-3.5" /> : <span className="text-xs text-muted">{facets?.totalProducts ?? ""}</span>}
          </button>
          {categories.map((cat) => (
            <button
              key={cat._id}
              type="button"
              onClick={() => toggleCategory(cat.slug)}
              className={cn(
                "flex items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-semibold transition",
                selectedCategory === cat.slug ? "bg-fg text-bg" : "text-fg hover:bg-fg/5",
              )}
            >
              {cat.name}
              {selectedCategory === cat.slug ? <Check className="h-3.5 w-3.5" /> : null}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="eyebrow text-muted">Size</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {(facets?.sizes ?? []).map((size) => {
            const active = selectedSizes.includes(size);
            return (
              <button
                key={size}
                type="button"
                onClick={() => toggleSize(size)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-bold transition",
                  active ? "border-plum bg-plum text-cream" : "border-border bg-card text-fg hover:border-plum/60",
                )}
                aria-pressed={active}
              >
                {size}
              </button>
            );
          })}
          {!facets && <Skeleton className="h-8 w-24 rounded-full" />}
        </div>
      </div>

      <div>
        <p className="eyebrow text-muted">Price range</p>
        <div className="mt-3 flex items-center gap-2">
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            placeholder={`${facets?.priceRange.min ?? 0}`}
            value={priceInputs.min}
            onChange={(event) => setPriceInputs({ ...priceInputs, min: event.target.value })}
            aria-label="Minimum price"
            className="h-10"
          />
          <span className="text-muted">–</span>
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            placeholder={`${facets?.priceRange.max ?? 5000}`}
            value={priceInputs.max}
            onChange={(event) => setPriceInputs({ ...priceInputs, max: event.target.value })}
            aria-label="Maximum price"
            className="h-10"
          />
        </div>
        <Button type="button" variant="subtle" size="sm" className="mt-2 w-full" onClick={applyPrice}>
          Apply price
        </Button>
      </div>

      <div>
        <p className="eyebrow text-muted">Availability</p>
        <div className="mt-3 flex flex-col gap-1.5">
          {[
            { value: "all", label: "All styles" },
            { value: "in_stock", label: "In stock" },
            { value: "out_of_stock", label: "Out of stock" },
          ].map((option) => (
            <label key={option.value} className="flex cursor-pointer items-center gap-2.5 rounded-xl px-1 py-1 text-sm font-medium text-fg">
              <input
                type="radio"
                name="availability"
                value={option.value}
                checked={availability === option.value}
                onChange={() => setAvailability(option.value)}
                className="h-4 w-4 accent-[var(--brand-plum)]"
              />
              {option.label}
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

function ShopContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const searchParam = searchParams.get("search") ?? "";
  const category = searchParams.get("category") ?? "";
  const sizesParam = searchParams.get("sizes") ?? "";
  const selectedSizes = useMemo(() => sizesParam.split(",").map((s) => s.trim()).filter(Boolean), [sizesParam]);
  const minPriceParam = searchParams.get("minPrice");
  const maxPriceParam = searchParams.get("maxPrice");
  const availability = searchParams.get("availability") ?? "all";
  const sort = searchParams.get("sort") ?? "newest";
  const isNew = searchParams.get("new") === "1";
  const isBest = searchParams.get("best") === "1";

  const [searchInput, setSearchInput] = useState(searchParam);
  const [debouncedSearch, setDebouncedSearch] = useState(searchParam);
  const [priceInputs, setPriceInputs] = useState({ min: minPriceParam ?? "", max: maxPriceParam ?? "" });
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const updateParams = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === "") params.delete(key);
      else params.set(key, value);
    }
    router.replace(`${pathname}${params.toString() ? `?${params.toString()}` : ""}`, { scroll: false });
  };

  useEffect(() => {
    setSearchInput(searchParam);
    setDebouncedSearch(searchParam);
  }, [searchParam]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput.trim() !== searchParam) {
        setDebouncedSearch(searchInput.trim());
        updateParams({ search: searchInput.trim() || null });
      }
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  useEffect(() => {
    setPriceInputs({ min: minPriceParam ?? "", max: maxPriceParam ?? "" });
  }, [minPriceParam, maxPriceParam]);

  const queryArgs = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      category: category || undefined,
      sizes: selectedSizes.length ? selectedSizes : undefined,
      minPrice: minPriceParam ? Number(minPriceParam) : undefined,
      maxPrice: maxPriceParam ? Number(maxPriceParam) : undefined,
      availability: availability === "in_stock" || availability === "out_of_stock" ? (availability as "in_stock" | "out_of_stock") : ("all" as const),
      sort: (SORT_OPTIONS.some((o) => o.value === sort) ? sort : "newest") as "newest" | "featured" | "best_selling" | "price_asc" | "price_desc",
      newArrival: isNew || undefined,
      bestSeller: isBest || undefined,
    }),
    [debouncedSearch, category, selectedSizes, minPriceParam, maxPriceParam, availability, sort, isNew, isBest],
  );

  const result = useQuery(api.catalog.shopProducts, queryArgs) as { products: ProductCardData[]; total: number } | undefined;
  const facets = useQuery(api.catalog.shopFacets, {}) as Facets | undefined;
  const banners = useQuery(api.content.activeBanners, { placement: "shop_top" }) as ShopBanner[] | undefined;

  const toggleCategory = (slug: string) => {
    updateParams({ category: !slug || slug === category ? null : slug });
  };
  const toggleSize = (size: string) => {
    const next = selectedSizes.includes(size) ? selectedSizes.filter((s) => s !== size) : [...selectedSizes, size];
    updateParams({ sizes: next.join(",") || null });
  };
  const applyPrice = () => {
    const min = priceInputs.min.trim() === "" ? null : String(Math.max(0, Math.round(Number(priceInputs.min))));
    const max = priceInputs.max.trim() === "" ? null : String(Math.max(0, Math.round(Number(priceInputs.max))));
    if (min && max && Number(min) > Number(max)) {
      updateParams({ minPrice: max, maxPrice: min });
      return;
    }
    updateParams({ minPrice: min, maxPrice: max });
  };
  const clearAll = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setPriceInputs({ min: "", max: "" });
    updateParams({
      search: null,
      category: null,
      sizes: null,
      minPrice: null,
      maxPrice: null,
      availability: null,
      new: null,
      best: null,
    });
  };

  const activeChips: { label: string; onRemove: () => void }[] = [];
  if (debouncedSearch) activeChips.push({ label: `Search: “${debouncedSearch}”`, onRemove: () => { setSearchInput(""); setDebouncedSearch(""); updateParams({ search: null }); } });
  if (category) {
    const name = facets?.categories.find((c) => c.slug === category)?.name ?? category;
    activeChips.push({ label: name, onRemove: () => updateParams({ category: null }) });
  }
  for (const size of selectedSizes) activeChips.push({ label: `Size ${size}`, onRemove: () => toggleSize(size) });
  if (minPriceParam) activeChips.push({ label: `Min ${formatINR(Number(minPriceParam))}`, onRemove: () => updateParams({ minPrice: null }) });
  if (maxPriceParam) activeChips.push({ label: `Max ${formatINR(Number(maxPriceParam))}`, onRemove: () => updateParams({ maxPrice: null }) });
  if (availability !== "all") activeChips.push({ label: availability === "in_stock" ? "In stock" : "Out of stock", onRemove: () => updateParams({ availability: null }) });
  if (isNew) activeChips.push({ label: "New arrivals", onRemove: () => updateParams({ new: null }) });
  if (isBest) activeChips.push({ label: "Best sellers", onRemove: () => updateParams({ best: null }) });

  const filterProps = {
    facets,
    categories: facets?.categories ?? [],
    selectedCategory: category,
    toggleCategory,
    selectedSizes,
    toggleSize,
    availability,
    setAvailability: (value: string) => updateParams({ availability: value === "all" ? null : value }),
    priceInputs,
    setPriceInputs: setPriceInputs,
    applyPrice,
    onClear: clearAll,
    activeCount: activeChips.length,
  };

  return (
    <div>
      {/* Page header */}
      <section className="relative overflow-hidden border-b border-border bg-card/40">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-sunshine/25 blur-3xl" />
        <div className="pointer-events-none absolute -left-16 bottom-0 h-64 w-64 rounded-full bg-plum/15 blur-3xl" />
        <div className="container-page relative py-10 sm:py-14">
          <nav className="flex items-center gap-1.5 text-xs font-semibold text-muted" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-fg">Home</Link>
            <span>/</span>
            <span className="text-fg">Shop</span>
          </nav>
          <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="eyebrow text-plum">The full collection</p>
              <h1 className="mt-2 font-display text-5xl font-extrabold leading-[0.92] tracking-tight text-fg sm:text-6xl lg:text-7xl">
                {isNew ? "New arrivals" : isBest ? "Best sellers" : category ? (facets?.categories.find((c) => c.slug === category)?.name ?? "Shop") : "Shop all styles"}
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
                Playful, comfy and ready for whatever the day brings. Filter by size, price and category to find their next favourite.
              </p>
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                setDebouncedSearch(searchInput.trim());
                updateParams({ search: searchInput.trim() || null });
              }}
              className="relative w-full max-w-md"
            >
              <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search denim, shirts, co-ords..."
                className="h-12 rounded-full pl-11 pr-4"
                aria-label="Search products"
              />
            </form>
          </div>
        </div>
      </section>

      {/* Shop banner */}
      {banners && banners.length > 0 && (
        <div className="container-page pt-6">
          {banners.slice(0, 1).map((banner) => (
            <div key={banner._id} className="relative overflow-hidden rounded-[1.8rem] bg-plum text-cream">
              {banner.image ? <img src={banner.image} alt={banner.title} className="absolute inset-0 h-full w-full object-cover opacity-60" /> : null}
              <div className="absolute inset-0 bg-gradient-to-r from-espresso/90 via-espresso/55 to-transparent" />
              <div className="relative z-10 flex flex-col gap-3 px-6 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-9">
                <div>
                  {banner.badge ? <Badge variant="sunshine">{banner.badge}</Badge> : null}
                  <h2 className="mt-2 font-display text-2xl font-extrabold sm:text-3xl">{banner.title}</h2>
                  {banner.description ? <p className="mt-1 max-w-xl text-sm text-cream/80">{banner.description}</p> : null}
                </div>
                {banner.ctaLabel ? (
                  <Button asChild variant="sunshine" className="shrink-0 self-start sm:self-auto">
                    <Link href={banner.ctaHref || "/shop"}>{banner.ctaLabel} <ArrowRight className="h-4 w-4" /></Link>
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="container-page py-8 sm:py-10">
        <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
          {/* Desktop filters */}
          <aside className="hidden lg:block">
            <div className="sticky top-28 rounded-[1.6rem] border border-border bg-card p-5 shadow-sm">
              <FilterPanel {...filterProps} />
            </div>
          </aside>

          <div className="min-w-0">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold text-muted">
                {result ? (
                  <>
                    Showing <span className="text-fg">{result.total}</span> {result.total === 1 ? "style" : "styles"}
                  </>
                ) : (
                  "Loading styles…"
                )}
                {debouncedSearch ? <> for “{debouncedSearch}”</> : null}
              </p>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" className="lg:hidden" onClick={() => setMobileFiltersOpen(true)}>
                  <SlidersHorizontal className="h-4 w-4" /> Filters {activeChips.length > 0 ? `(${activeChips.length})` : ""}
                </Button>
                <div className="flex items-center gap-2">
                  <span className="hidden text-xs font-bold uppercase tracking-wider text-muted sm:inline">Sort</span>
                  <Select
                    value={sort}
                    onChange={(event) => updateParams({ sort: event.target.value === "newest" ? null : event.target.value })}
                    className="h-10 w-44 rounded-full text-xs font-semibold"
                    aria-label="Sort products"
                  >
                    {SORT_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            </div>

            {activeChips.length > 0 && (
              <div className="mb-5 flex flex-wrap items-center gap-2">
                {activeChips.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={chip.onRemove}
                    className="inline-flex items-center gap-1.5 rounded-full border border-plum/30 bg-plum/10 px-3 py-1.5 text-xs font-bold text-plum transition hover:bg-plum hover:text-cream"
                  >
                    {chip.label} <X className="h-3 w-3" />
                  </button>
                ))}
                <button type="button" onClick={clearAll} className="text-xs font-bold text-muted underline-offset-2 hover:text-fg hover:underline">
                  Clear all
                </button>
              </div>
            )}

            {result === undefined ? (
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 lg:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, index) => (
                  <div key={index}>
                    <Skeleton className="aspect-[4/5] w-full rounded-[1.4rem]" />
                    <Skeleton className="mt-3 h-3 w-20" />
                    <Skeleton className="mt-2 h-4 w-4/5" />
                    <Skeleton className="mt-2 h-4 w-1/3" />
                  </div>
                ))}
              </div>
            ) : result.products.length === 0 ? (
              <EmptyState
                icon={<PackageSearch className="h-6 w-6" />}
                title="No styles match those filters"
                description="Try removing a filter or searching for something else — there are plenty more comfy picks waiting."
                action={
                  <Button type="button" variant="plum" onClick={clearAll}>
                    Clear all filters
                  </Button>
                }
              />
            ) : (
              <>
                <ProductGrid products={result.products} className="lg:grid-cols-3 xl:grid-cols-4" />
                <div className="mt-12 flex flex-col items-center justify-center gap-3 rounded-[1.6rem] border border-dashed border-border bg-card/50 px-6 py-8 text-center">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sunshine/20 text-sunshine">
                    <Sparkles className="h-5 w-5" />
                  </span>
                  <p className="font-display text-xl font-extrabold text-fg">Can’t decide? Start with a best seller.</p>
                  <p className="max-w-md text-sm text-muted">Parent-loved picks that keep little ones comfy all day long.</p>
                  <Button asChild variant="outline" size="sm" className="mt-1">
                    <Link href="/shop?sort=best_selling">
                      <Star className="h-4 w-4" /> See best sellers
                    </Link>
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Mobile filters sheet */}
      <Dialog open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
        <SheetContent side="left" className="w-[88vw] max-w-sm p-0">
          <DialogTitle className="sr-only">Filter products</DialogTitle>
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <p className="flex items-center gap-2 font-display text-xl font-extrabold text-fg">
              <Filter className="h-5 w-5 text-plum" /> Filter styles
            </p>
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="rounded-full bg-fg/5 p-2 text-fg"
              aria-label="Close filters"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-5">
            <FilterPanel {...filterProps} />
          </div>
          <div className="border-t border-border p-4">
            <Button type="button" variant="plum" className="w-full" onClick={() => setMobileFiltersOpen(false)}>
              Show {result?.total ?? 0} {result?.total === 1 ? "style" : "styles"}
            </Button>
          </div>
        </SheetContent>
      </Dialog>
    </div>
  );
}

export default function ShopPage() {
  return (
    <Suspense
      fallback={
        <div className="container-page py-16">
          <Skeleton className="h-12 w-64" />
          <div className="mt-8 grid grid-cols-2 gap-5 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="aspect-[4/5] w-full rounded-[1.4rem]" />
            ))}
          </div>
        </div>
      }
    >
      <ShopContent />
    </Suspense>
  );
}
