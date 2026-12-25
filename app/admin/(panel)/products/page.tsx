"use client";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAdmin } from "@/components/admin/admin-provider";
import { AdminPageHeader, AdminImage, Badge, Button, Field, ImageField, Input, LoadingBlock, Modal, Panel, SearchInput, Textarea, cn, getErrorMessage, imagePreview, toImagePayload } from "@/components/admin/kit";
import { Select } from "@/components/ui";
import { formatINR, titleCase } from "@/lib/utils";
import { useConvex, useMutation, useQuery } from "convex/react";
import { ArrowUpRight, Boxes, Edit3, ImagePlus, Layers, Package, Plus, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";

type ProductRow = {
  _id: string;
  name: string;
  slug: string;
  sku: string;
  image?: string;
  categoryId: string;
  categoryName: string;
  basePrice: number;
  discountPrice?: number;
  price: number;
  totalStock: number;
  variantCount: number;
  status: "draft" | "published" | "archived";
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  soldCount: number;
  createdAt: number;
  updatedAt: number;
};

type VariantRow = {
  _id?: string;
  size: string;
  colour: string;
  sku: string;
  price: string;
  stock: string;
  lowStockThreshold: string;
  active: boolean;
};

type ProductForm = {
  name: string;
  slug: string;
  description: string;
  shortDescription: string;
  categoryId: string;
  images: AdminImage[];
  basePrice: string;
  discountPrice: string;
  sku: string;
  status: "draft" | "published" | "archived";
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  deliveryInfo: string;
  fabricCare: string;
  variants: VariantRow[];
};

type CategoryRow = {
  _id: string;
  name: string;
  slug: string;
  description: string;
  image?: string;
  accent?: string;
  sortOrder: number;
  active: boolean;
  productCount?: number;
};

const EMPTY_PRODUCT: ProductForm = {
  name: "",
  slug: "",
  description: "",
  shortDescription: "",
  categoryId: "",
  images: [],
  basePrice: "",
  discountPrice: "",
  sku: "",
  status: "draft",
  isFeatured: false,
  isNewArrival: true,
  isBestSeller: false,
  deliveryInfo: "",
  fabricCare: "",
  variants: [{ size: "", colour: "", sku: "", price: "", stock: "0", lowStockThreshold: "5", active: true }],
};

const STATUS_VARIANT: Record<string, "success" | "sunshine" | "outline"> = { published: "success", draft: "sunshine", archived: "outline" };

export default function AdminProductsPage() {
  const { token } = useAdmin();
  const convex = useConvex();
  const products = useQuery(api.adminProducts.list, { token }) as ProductRow[] | undefined;
  const categories = useQuery(api.adminProducts.listCategories, { token }) as CategoryRow[] | undefined;
  const saveProduct = useMutation(api.adminProducts.save);
  const removeProduct = useMutation(api.adminProducts.remove);
  const saveCategory = useMutation(api.adminProducts.saveCategory);
  const removeCategory = useMutation(api.adminProducts.removeCategory);

  const [tab, setTab] = useState<"products" | "categories">("products");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const [productOpen, setProductOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductForm>(EMPTY_PRODUCT);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [saving, setSaving] = useState(false);

  const [categoryOpen, setCategoryOpen] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [categoryForm, setCategoryForm] = useState({ name: "", slug: "", description: "", image: "", accent: "#F3B01C", sortOrder: "0", active: true });
  const [savingCategory, setSavingCategory] = useState(false);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (products ?? []).filter((product) => {
      if (statusFilter !== "all" && product.status !== statusFilter) return false;
      if (categoryFilter !== "all" && product.categoryId !== categoryFilter) return false;
      if (!term) return true;
      return `${product.name} ${product.sku} ${product.categoryName} ${product.slug}`.toLowerCase().includes(term);
    });
  }, [products, search, statusFilter, categoryFilter]);

  const updateForm = <K extends keyof ProductForm>(key: K, value: ProductForm[K]) => setForm((prev) => ({ ...prev, [key]: value }));

  const updateVariant = (index: number, patch: Partial<VariantRow>) => {
    setForm((prev) => ({ ...prev, variants: prev.variants.map((variant, i) => (i === index ? { ...variant, ...patch } : variant)) }));
  };

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_PRODUCT, categoryId: categories?.find((c) => c.active)?._id ?? "", variants: [{ size: "", colour: "", sku: "", price: "", stock: "0", lowStockThreshold: "5", active: true }] });
    setProductOpen(true);
  };

  const openEdit = async (productId: string) => {
    setEditingId(productId);
    setProductOpen(true);
    setLoadingEdit(true);
    try {
      const data = (await convex.query(api.adminProducts.get, { token, productId: productId as Id<"products"> })) as {
        product: {
          name: string;
          slug: string;
          description: string;
          shortDescription?: string;
          categoryId: string;
          images: (AdminImage & { resolvedUrl?: string })[];
          basePrice: number;
          discountPrice?: number;
          sku: string;
          status: ProductForm["status"];
          isFeatured: boolean;
          isNewArrival: boolean;
          isBestSeller: boolean;
          deliveryInfo?: string;
          fabricCare?: string;
        };
        variants: { _id: string; size: string; colour: string; sku: string; price?: number; active: boolean; stock: number; lowStockThreshold: number }[];
      } | null;
      if (!data) throw new Error("Product not found.");
      const product = data.product;
      setForm({
        name: product.name,
        slug: product.slug,
        description: product.description,
        shortDescription: product.shortDescription ?? "",
        categoryId: product.categoryId,
        images: (product.images ?? []).map((image) => ({ storageId: image.storageId, url: image.url, alt: image.alt, resolvedUrl: image.resolvedUrl })),
        basePrice: String(product.basePrice ?? ""),
        discountPrice: product.discountPrice != null ? String(product.discountPrice) : "",
        sku: product.sku,
        status: product.status,
        isFeatured: product.isFeatured,
        isNewArrival: product.isNewArrival,
        isBestSeller: product.isBestSeller,
        deliveryInfo: product.deliveryInfo ?? "",
        fabricCare: product.fabricCare ?? "",
        variants: data.variants.length > 0
          ? data.variants.map((variant) => ({
              _id: variant._id,
              size: variant.size,
              colour: variant.colour,
              sku: variant.sku,
              price: variant.price != null ? String(variant.price) : "",
              stock: String(variant.stock ?? 0),
              lowStockThreshold: String(variant.lowStockThreshold ?? 5),
              active: variant.active,
            }))
          : [{ size: "", colour: "", sku: "", price: "", stock: "0", lowStockThreshold: "5", active: true }],
      });
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not load product."));
      setProductOpen(false);
    } finally {
      setLoadingEdit(false);
    }
  };

  const submitProduct = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (!form.name.trim()) return toast.error("Product name is required.");
    if (!form.categoryId) return toast.error("Please choose a category.");
    if (!form.basePrice.trim() || Number.isNaN(Number(form.basePrice)) || Number(form.basePrice) <= 0) return toast.error("Enter a valid base price.");
    if (form.variants.length === 0) return toast.error("Add at least one variant.");
    for (const variant of form.variants) {
      if (!variant.size.trim() || !variant.colour.trim() || !variant.sku.trim()) return toast.error("Each variant needs a size, colour and SKU.");
      if (Number.isNaN(Number(variant.stock)) || Number(variant.stock) < 0) return toast.error("Variant stock must be 0 or more.");
    }
    setSaving(true);
    try {
      const basePrice = Number(form.basePrice);
      const discountPrice = form.discountPrice.trim() ? Number(form.discountPrice) : undefined;
      if (discountPrice != null && (Number.isNaN(discountPrice) || discountPrice <= 0 || discountPrice >= basePrice)) {
        throw new Error("Discount price must be less than the base price.");
      }
      await saveProduct({
        token,
        productId: editingId ? (editingId as Id<"products">) : undefined,
        input: {
          name: form.name.trim(),
          slug: form.slug.trim() || undefined,
          description: form.description.trim(),
          shortDescription: form.shortDescription.trim() || undefined,
          categoryId: form.categoryId as Id<"categories">,
          images: form.images.filter((image) => image.storageId || image.url?.trim()).map(toImagePayload),
          basePrice,
          discountPrice,
          sku: form.sku.trim(),
          status: form.status,
          isFeatured: form.isFeatured,
          isNewArrival: form.isNewArrival,
          isBestSeller: form.isBestSeller,
          deliveryInfo: form.deliveryInfo.trim() || undefined,
          fabricCare: form.fabricCare.trim() || undefined,
          variants: form.variants.map((variant) => ({
            _id: variant._id ? (variant._id as Id<"productVariants">) : undefined,
            size: variant.size.trim(),
            colour: variant.colour.trim(),
            sku: variant.sku.trim(),
            price: variant.price.trim() ? Number(variant.price) : undefined,
            stock: Math.floor(Number(variant.stock)),
            lowStockThreshold: variant.lowStockThreshold.trim() ? Math.max(0, Math.floor(Number(variant.lowStockThreshold))) : undefined,
            active: variant.active,
          })),
        },
      });
      toast.success(editingId ? "Product updated" : "Product created");
      setProductOpen(false);
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save product."));
    } finally {
      setSaving(false);
    }
  };

  const deleteProduct = async (product: ProductRow) => {
    if (!window.confirm(`Delete “${product.name}”? This will also remove its variants and inventory records.`)) return;
    try {
      await removeProduct({ token, productId: product._id as Id<"products"> });
      toast.success("Product deleted");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not delete product."));
    }
  };

  const openCreateCategory = () => {
    setEditingCategoryId(null);
    setCategoryForm({ name: "", slug: "", description: "", image: "", accent: "#F3B01C", sortOrder: "0", active: true });
    setCategoryOpen(true);
  };

  const openEditCategory = (category: CategoryRow) => {
    setEditingCategoryId(category._id);
    setCategoryForm({
      name: category.name,
      slug: category.slug,
      description: category.description,
      image: category.image ?? "",
      accent: category.accent ?? "#F3B01C",
      sortOrder: String(category.sortOrder ?? 0),
      active: category.active,
    });
    setCategoryOpen(true);
  };

  const submitCategory = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingCategory) return;
    if (categoryForm.name.trim().length < 2) return toast.error("Category name is required.");
    setSavingCategory(true);
    try {
      await saveCategory({
        token,
        categoryId: editingCategoryId ? (editingCategoryId as Id<"categories">) : undefined,
        input: {
          name: categoryForm.name.trim(),
          slug: categoryForm.slug.trim() || undefined,
          description: categoryForm.description.trim(),
          image: categoryForm.image.trim() || undefined,
          accent: categoryForm.accent.trim() || undefined,
          sortOrder: Number(categoryForm.sortOrder) || 0,
          active: categoryForm.active,
        },
      });
      toast.success(editingCategoryId ? "Category updated" : "Category created");
      setCategoryOpen(false);
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save category."));
    } finally {
      setSavingCategory(false);
    }
  };

  const deleteCategory = async (category: CategoryRow) => {
    if (!window.confirm(`Delete category “${category.name}”? Make sure no products are assigned to it.`)) return;
    try {
      await removeCategory({ token, categoryId: category._id as Id<"categories"> });
      toast.success("Category deleted");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not delete category."));
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Catalogue"
        title="Products & categories"
        description="Add new drops, edit details, manage variants and stock, and organise your storefront categories."
        actions={
          <>
            <Button asChild variant="outline" size="sm"><Link href="/shop" target="_blank"><ArrowUpRight className="h-3.5 w-3.5" /> View shop</Link></Button>
            {tab === "products" ? (
              <Button type="button" variant="plum" size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Add product</Button>
            ) : (
              <Button type="button" variant="plum" size="sm" onClick={openCreateCategory}><Plus className="h-4 w-4" /> Add category</Button>
            )}
          </>
        }
      />

      <div className="inline-flex rounded-full border border-border bg-card p-1">
        <button type="button" onClick={() => setTab("products")} className={cn("inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition", tab === "products" ? "bg-plum text-cream" : "text-muted hover:text-fg")}>
          <Package className="h-3.5 w-3.5" /> Products ({products?.length ?? 0})
        </button>
        <button type="button" onClick={() => setTab("categories")} className={cn("inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition", tab === "categories" ? "bg-plum text-cream" : "text-muted hover:text-fg")}>
          <Layers className="h-3.5 w-3.5" /> Categories ({categories?.length ?? 0})
        </button>
      </div>

      {tab === "products" ? (
        <Panel className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center">
            <SearchInput value={search} onChange={setSearch} placeholder="Search by name, SKU or category…" className="lg:max-w-sm lg:flex-1" />
            <div className="flex flex-wrap gap-2">
              <Select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-10 w-36 text-xs" aria-label="Filter by status">
                <option value="all">All statuses</option>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </Select>
              <Select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className="h-10 w-44 text-xs" aria-label="Filter by category">
                <option value="all">All categories</option>
                {(categories ?? []).map((category) => (
                  <option key={category._id} value={category._id}>{category.name}</option>
                ))}
              </Select>
            </div>
          </div>

          {products === undefined ? (
            <div className="p-5"><LoadingBlock rows={6} /></div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 px-5 py-16 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-fg/5 text-muted"><Package className="h-6 w-6" /></span>
              <div>
                <p className="font-display text-lg font-extrabold text-fg">{products.length === 0 ? "No products yet" : "No products match your filters"}</p>
                <p className="mt-1 text-xs text-muted">{products.length === 0 ? "Create your first product to fill the shelves." : "Try a different search or clear the filters."}</p>
              </div>
              {products.length === 0 ? <Button type="button" variant="plum" size="sm" onClick={openCreate}><Plus className="h-3.5 w-3.5" /> Add product</Button> : null}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="border-b border-border text-[10px] uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-4 py-3 font-bold">Product</th>
                    <th className="px-3 py-3 font-bold">Category</th>
                    <th className="px-3 py-3 font-bold">Price</th>
                    <th className="px-3 py-3 font-bold">Stock</th>
                    <th className="px-3 py-3 font-bold">Status</th>
                    <th className="px-3 py-3 font-bold">Flags</th>
                    <th className="px-4 py-3 text-right font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((product) => (
                    <tr key={product._id} className="align-middle transition hover:bg-bg/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-12 w-10 shrink-0 overflow-hidden rounded-lg bg-fg/5">
                            {product.image ? <img src={product.image} alt={product.name} className="h-full w-full object-cover" /> : null}
                          </div>
                          <div className="min-w-0">
                            <p className="max-w-56 truncate text-xs font-bold text-fg">{product.name}</p>
                            <p className="mt-0.5 text-[10px] text-muted">{product.sku} · {product.variantCount} variant(s) · {product.soldCount} sold</p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-muted">{product.categoryName}</td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <p className="text-xs font-bold text-fg">{formatINR(product.price)}</p>
                        {product.discountPrice != null && product.discountPrice < product.basePrice ? <p className="text-[10px] text-muted line-through">{formatINR(product.basePrice)}</p> : null}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold", product.totalStock <= 0 ? "bg-crimson/15 text-crimson" : product.totalStock <= 10 ? "bg-amber-500/20 text-amber-800" : "bg-fg/5 text-fg")}>
                          <Boxes className="h-3 w-3" /> {product.totalStock}
                        </span>
                      </td>
                      <td className="px-3 py-3"><Badge variant={STATUS_VARIANT[product.status]}>{titleCase(product.status)}</Badge></td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1">
                          {product.isFeatured ? <span className="rounded-full bg-sunshine/25 px-1.5 py-0.5 text-[9px] font-bold text-espresso">Featured</span> : null}
                          {product.isNewArrival ? <span className="rounded-full bg-plum/12 px-1.5 py-0.5 text-[9px] font-bold text-plum">New</span> : null}
                          {product.isBestSeller ? <span className="rounded-full bg-emerald-600/12 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">Best seller</span> : null}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button asChild variant="ghost" size="iconSm" title="View product"><Link href={`/product/${product.slug}`} target="_blank"><ArrowUpRight className="h-3.5 w-3.5" /></Link></Button>
                          <Button type="button" variant="ghost" size="iconSm" title="Edit product" onClick={() => void openEdit(product._id)}><Edit3 className="h-3.5 w-3.5" /></Button>
                          <Button type="button" variant="ghost" size="iconSm" title="Delete product" className="text-crimson hover:bg-crimson/10" onClick={() => void deleteProduct(product)}><Trash2 className="h-3.5 w-3.5" /></Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      ) : (
        <Panel className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-border p-4">
            <div>
              <h2 className="font-display text-xl font-extrabold text-fg">Storefront categories</h2>
              <p className="text-xs text-muted">Order and toggle the categories shown in navigation, homepage and shop filters.</p>
            </div>
          </div>
          {categories === undefined ? (
            <div className="p-5"><LoadingBlock rows={5} /></div>
          ) : categories.length === 0 ? (
            <div className="px-5 py-14 text-center text-sm text-muted">No categories yet. Add your first category to get started.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-border text-[10px] uppercase tracking-wider text-muted">
                  <tr><th className="px-4 py-3 font-bold">Category</th><th className="px-3 py-3 font-bold">Slug</th><th className="px-3 py-3 font-bold">Products</th><th className="px-3 py-3 font-bold">Order</th><th className="px-3 py-3 font-bold">Status</th><th className="px-4 py-3 text-right font-bold">Actions</th></tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(categories ?? []).slice().sort((a, b) => a.sortOrder - b.sortOrder).map((category) => (
                    <tr key={category._id} className="transition hover:bg-bg/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-fg/5">
                            {category.image ? <img src={category.image} alt={category.name} className="h-full w-full object-cover" /> : <span className="flex h-full w-full items-center justify-center text-[10px] font-bold text-muted">{category.name.slice(0, 2)}</span>}
                          </span>
                          <div>
                            <p className="text-xs font-bold text-fg">{category.name}</p>
                            <p className="line-clamp-1 max-w-64 text-[10px] text-muted">{category.description}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-[11px] text-muted">{category.slug}</td>
                      <td className="px-3 py-3 text-xs text-muted">{category.productCount ?? "—"}</td>
                      <td className="px-3 py-3 text-xs text-muted">{category.sortOrder}</td>
                      <td className="px-3 py-3"><Badge variant={category.active ? "success" : "outline"}>{category.active ? "Active" : "Hidden"}</Badge></td>
                      <td className="px-4 py-3 text-right">
                        <Button type="button" variant="ghost" size="iconSm" title="Edit category" onClick={() => openEditCategory(category)}><Edit3 className="h-3.5 w-3.5" /></Button>
                        <Button type="button" variant="ghost" size="iconSm" title="Delete category" className="text-crimson hover:bg-crimson/10" onClick={() => void deleteCategory(category)}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {/* Product modal */}
      <Modal
        open={productOpen}
        onOpenChange={(open) => { if (!saving) setProductOpen(open); }}
        title={editingId ? "Edit product" : "Add a new product"}
        description="Images, pricing, flags and variant-level stock — all in one place."
        size="xl"
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setProductOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" form="product-form" variant="plum" loading={saving} disabled={saving || loadingEdit}>{editingId ? "Save changes" : "Create product"}</Button>
          </div>
        }
      >
        {loadingEdit ? (
          <LoadingBlock rows={8} />
        ) : (
          <form id="product-form" onSubmit={submitProduct} noValidate className="space-y-6">
            <section className="grid gap-4 sm:grid-cols-2">
              <Field label="Product name" required className="sm:col-span-2">
                <Input value={form.name} onChange={(event) => updateForm("name", event.target.value)} placeholder="e.g. Breezy Cotton Co-ord Set" maxLength={100} />
              </Field>
              <Field label="URL slug" hint="Leave blank to auto-generate from the name.">
                <Input value={form.slug} onChange={(event) => updateForm("slug", event.target.value)} placeholder="breezy-cotton-co-ord-set" />
              </Field>
              <Field label="SKU" required hint="Unique stock keeping unit for the product (variants can have their own).">
                <Input value={form.sku} onChange={(event) => updateForm("sku", event.target.value)} placeholder="FCOM-SS26-001" />
              </Field>
              <Field label="Category" required>
                <Select value={form.categoryId} onChange={(event) => updateForm("categoryId", event.target.value)}>
                  <option value="">Select a category…</option>
                  {(categories ?? []).map((category) => (
                    <option key={category._id} value={category._id}>{category.name}{category.active ? "" : " (hidden)"}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Status" required>
                <Select value={form.status} onChange={(event) => updateForm("status", event.target.value as ProductForm["status"])}>
                  <option value="draft">Draft — hidden from storefront</option>
                  <option value="published">Published — visible to customers</option>
                  <option value="archived">Archived — hidden & kept for records</option>
                </Select>
              </Field>
              <Field label="Short description" className="sm:col-span-2" hint="Shown on quick view and product cards.">
                <Input value={form.shortDescription} onChange={(event) => updateForm("shortDescription", event.target.value)} placeholder="One-line summary for shoppers" maxLength={180} />
              </Field>
              <Field label="Full description" required className="sm:col-span-2">
                <Textarea value={form.description} onChange={(event) => updateForm("description", event.target.value)} rows={4} placeholder="Describe the fabric, fit, occasion and comfort details…" />
              </Field>
              <Field label="Delivery info" hint="Optional. Shown in product accordions.">
                <Input value={form.deliveryInfo} onChange={(event) => updateForm("deliveryInfo", event.target.value)} placeholder="Dispatched in 1–2 business days" />
              </Field>
              <Field label="Fabric & care" hint="Optional. Shown in product accordions.">
                <Input value={form.fabricCare} onChange={(event) => updateForm("fabricCare", event.target.value)} placeholder="100% cotton · Machine wash cold" />
              </Field>
            </section>

            <section className="rounded-2xl border border-border bg-bg/50 p-4">
              <h3 className="font-display text-lg font-extrabold text-fg">Pricing</h3>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <Field label="Base price / MRP (₹)" required>
                  <Input type="number" min={0} step="1" value={form.basePrice} onChange={(event) => updateForm("basePrice", event.target.value)} placeholder="1299" />
                </Field>
                <Field label="Discounted selling price (₹)" hint="Optional. Leave blank to sell at base price.">
                  <Input type="number" min={0} step="1" value={form.discountPrice} onChange={(event) => updateForm("discountPrice", event.target.value)} placeholder="999" />
                </Field>
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-bg/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-extrabold text-fg">Product images</h3>
                  <p className="text-xs text-muted">First image is the primary card image. Upload or paste image URLs.</p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={() => updateForm("images", [...form.images, {}])}>
                  <ImagePlus className="h-3.5 w-3.5" /> Add image
                </Button>
              </div>
              {form.images.length === 0 ? (
                <p className="mt-3 rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted">No images yet — add at least one so customers can see the product.</p>
              ) : (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {form.images.map((image, index) => (
                    <div key={index} className="rounded-xl border border-border bg-card p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Image {index + 1}{index === 0 ? " · Primary" : ""}</span>
                        <button type="button" onClick={() => updateForm("images", form.images.filter((_, i) => i !== index))} className="text-crimson hover:underline" aria-label="Remove image"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                      <ImageField label={`Image ${index + 1}`} value={image} onChange={(next) => updateForm("images", form.images.map((img, i) => (i === index ? next ?? {} : img)))} token={token} />
                      {imagePreview(image) ? <p className="mt-1 truncate text-[10px] text-muted">{imagePreview(image)}</p> : null}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-border bg-bg/50 p-4">
              <h3 className="font-display text-lg font-extrabold text-fg">Merchandising flags</h3>
              <div className="mt-3 flex flex-wrap gap-4">
                {([
                  ["isFeatured", "Featured on homepage"],
                  ["isNewArrival", "New arrival"],
                  ["isBestSeller", "Best seller"],
                ] as const).map(([key, label]) => (
                  <label key={key} className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-fg">
                    <input type="checkbox" checked={form[key]} onChange={(event) => updateForm(key, event.target.checked)} className="h-4 w-4 accent-plum" /> {label}
                  </label>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-bg/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-extrabold text-fg">Variants &amp; stock</h3>
                  <p className="text-xs text-muted">One row per size + colour combination. Stock is the available quantity.</p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={() => updateForm("variants", [...form.variants, { size: "", colour: "", sku: "", price: "", stock: "0", lowStockThreshold: "5", active: true }])}>
                  <Plus className="h-3.5 w-3.5" /> Add variant
                </Button>
              </div>
              <div className="mt-3 space-y-3">
                {form.variants.map((variant, index) => (
                  <div key={index} className="rounded-xl border border-border bg-card p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Variant {index + 1}{variant._id ? " · existing" : " · new"}</span>
                      <button type="button" onClick={() => updateForm("variants", form.variants.filter((_, i) => i !== index))} disabled={form.variants.length <= 1} className="text-crimson disabled:opacity-40" aria-label="Remove variant"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <Field label="Size" required><Input value={variant.size} onChange={(event) => updateVariant(index, { size: event.target.value })} placeholder="e.g. 2-3Y / M" /></Field>
                      <Field label="Colour" required><Input value={variant.colour} onChange={(event) => updateVariant(index, { colour: event.target.value })} placeholder="e.g. Sunshine Yellow" /></Field>
                      <Field label="Variant SKU" required><Input value={variant.sku} onChange={(event) => updateVariant(index, { sku: event.target.value })} placeholder="FCOM-SS26-001-YEL-23" /></Field>
                      <Field label="Price override (₹)" hint="Optional; defaults to product price."><Input type="number" min={0} value={variant.price} onChange={(event) => updateVariant(index, { price: event.target.value })} placeholder="Optional" /></Field>
                      <Field label="Available stock" required><Input type="number" min={0} step="1" value={variant.stock} onChange={(event) => updateVariant(index, { stock: event.target.value })} /></Field>
                      <Field label="Low stock threshold"><Input type="number" min={0} step="1" value={variant.lowStockThreshold} onChange={(event) => updateVariant(index, { lowStockThreshold: event.target.value })} /></Field>
                      <label className="flex cursor-pointer items-center gap-2 self-end pb-2 text-xs font-semibold text-fg">
                        <input type="checkbox" checked={variant.active} onChange={(event) => updateVariant(index, { active: event.target.checked })} className="h-4 w-4 accent-plum" /> Active (sellable)
                      </label>
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[11px] leading-snug text-muted">Changing stock here updates inventory directly. For stock adjustments with audit notes, use <Link href="/admin/inventory" className="font-bold text-plum underline">Inventory</Link>.</p>
            </section>
          </form>
        )}
      </Modal>

      {/* Category modal */}
      <Modal
        open={categoryOpen}
        onOpenChange={(open) => { if (!savingCategory) setCategoryOpen(open); }}
        title={editingCategoryId ? "Edit category" : "Add a category"}
        description="Categories power the homepage grid, navigation and shop filters."
        size="lg"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setCategoryOpen(false)} disabled={savingCategory}>Cancel</Button>
            <Button type="submit" form="category-form" variant="plum" loading={savingCategory} disabled={savingCategory}>{editingCategoryId ? "Save category" : "Create category"}</Button>
          </div>
        }
      >
        <form id="category-form" onSubmit={submitCategory} noValidate className="grid gap-4 sm:grid-cols-2">
          <Field label="Category name" required>
            <Input value={categoryForm.name} onChange={(event) => setCategoryForm((prev) => ({ ...prev, name: event.target.value }))} placeholder="e.g. Girls' Ethnic Wear" maxLength={80} />
          </Field>
          <Field label="Slug" hint="Leave blank to auto-generate.">
            <Input value={categoryForm.slug} onChange={(event) => setCategoryForm((prev) => ({ ...prev, slug: event.target.value }))} placeholder="girls-ethnic-wear" />
          </Field>
          <Field label="Description" required className="sm:col-span-2">
            <Textarea value={categoryForm.description} onChange={(event) => setCategoryForm((prev) => ({ ...prev, description: event.target.value }))} rows={2} placeholder="A short line shown on category cards." />
          </Field>
          <Field label="Image URL" className="sm:col-span-2" hint="Paste an image URL or generate a branded placeholder.">
            <div className="flex gap-2">
              <Input value={categoryForm.image} onChange={(event) => setCategoryForm((prev) => ({ ...prev, image: event.target.value }))} placeholder="/api/placeholder?title=Category&kind=category" />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0"
                onClick={() => {
                  const title = encodeURIComponent(categoryForm.name.trim() || "FCOM Kids");
                  const bg = (categoryForm.accent || "#F3B01C").replace("#", "");
                  setCategoryForm((prev) => ({ ...prev, image: `/api/placeholder?title=${title}&kind=category&bg=${bg}&seed=${encodeURIComponent(prev.slug || prev.name || "category")}` }));
                }}
              >
                Generate
              </Button>
            </div>
          </Field>
          {categoryForm.image ? (
            <div className="sm:col-span-2">
              <div className="h-28 w-full max-w-56 overflow-hidden rounded-xl border border-border bg-bg">
                <img src={categoryForm.image} alt="Category preview" className="h-full w-full object-cover" />
              </div>
            </div>
          ) : null}
          <Field label="Accent colour" hint="Used for placeholder art and badges.">
            <div className="flex gap-2">
              <input type="color" value={categoryForm.accent} onChange={(event) => setCategoryForm((prev) => ({ ...prev, accent: event.target.value }))} className="h-10 w-12 cursor-pointer rounded-lg border border-border bg-transparent p-1" />
              <Input value={categoryForm.accent} onChange={(event) => setCategoryForm((prev) => ({ ...prev, accent: event.target.value }))} placeholder="#F3B01C" />
            </div>
          </Field>
          <Field label="Sort order" hint="Lower appears first.">
            <Input type="number" value={categoryForm.sortOrder} onChange={(event) => setCategoryForm((prev) => ({ ...prev, sortOrder: event.target.value }))} />
          </Field>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-fg">
            <input type="checkbox" checked={categoryForm.active} onChange={(event) => setCategoryForm((prev) => ({ ...prev, active: event.target.checked }))} className="h-4 w-4 accent-plum" /> Active (visible in store)
          </label>
        </form>
      </Modal>
    </div>
  );
}
