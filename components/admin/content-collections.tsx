"use client";

import { api } from "@/convex/_generated/api";
import { Badge, Button, Field, Input, LoadingBlock, Modal, Panel, SearchInput, Textarea, getErrorMessage } from "@/components/admin/kit";
import { useMutation, useQuery } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import { EyeOff, FolderOpen, Layers, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

type Collection = {
  _id: Id<"collections">;
  title: string;
  slug: string;
  description: string;
  image?: string;
  badge?: string;
  productIds: Id<"products">[];
  active: boolean;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
};

type ProductOption = { _id: string; name: string; slug: string; status: string };

type Response = {
  collections: Collection[];
  products: ProductOption[];
};

type CollectionForm = {
  title: string;
  slug: string;
  description: string;
  image: string;
  badge: string;
  productIds: string[];
  active: boolean;
  sortOrder: string;
};

const EMPTY: CollectionForm = { title: "", slug: "", description: "", image: "", badge: "", productIds: [], active: true, sortOrder: "0" };

function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export function CollectionsEditor({ token }: { token: string }) {
  const data = useQuery(api.adminContent.getHomepage, { token }) as Response | undefined;
  const save = useMutation(api.adminContent.saveCollection);
  const remove = useMutation(api.adminContent.removeCollection);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Collection | null>(null);
  const [form, setForm] = useState<CollectionForm>(EMPTY);
  const [slugTouched, setSlugTouched] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<Id<"collections"> | null>(null);
  const [deleting, setDeleting] = useState(false);

  const set = <K extends keyof CollectionForm>(key: K, value: CollectionForm[K]) => setForm((prev) => ({ ...prev, [key]: value }));

  const productMap = useMemo(() => {
    const map = new Map<string, ProductOption>();
    for (const product of data?.products ?? []) map.set(product._id, product);
    return map;
  }, [data]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    const list = data?.products ?? [];
    if (!q) return list;
    return list.filter((product) => product.name.toLowerCase().includes(q) || product.slug.toLowerCase().includes(q));
  }, [data, productSearch]);

  const openCreate = () => {
    setEditing(null);
    setSlugTouched(false);
    setProductSearch("");
    const nextOrder = data?.collections.length ? Math.max(...data.collections.map((c) => c.sortOrder)) + 1 : 0;
    setForm({ ...EMPTY, sortOrder: String(nextOrder) });
    setOpen(true);
  };

  const openEdit = (collection: Collection) => {
    setEditing(collection);
    setSlugTouched(true);
    setProductSearch("");
    setForm({
      title: collection.title,
      slug: collection.slug,
      description: collection.description,
      image: collection.image ?? "",
      badge: collection.badge ?? "",
      productIds: [...collection.productIds],
      active: collection.active,
      sortOrder: String(collection.sortOrder),
    });
    setOpen(true);
  };

  const toggleProduct = (id: string) => {
    setForm((prev) => {
      if (prev.productIds.includes(id)) return { ...prev, productIds: prev.productIds.filter((item) => item !== id) };
      if (prev.productIds.length >= 40) {
        toast.error("A collection can include at most 40 products.");
        return prev;
      }
      return { ...prev, productIds: [...prev.productIds, id] };
    });
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (form.title.trim().length < 2) return toast.error("Enter a collection title (2+ characters).");
    const slug = slugify(form.slug.trim() || form.title.trim());
    if (!slug) return toast.error("Enter a valid collection slug.");
    setSaving(true);
    try {
      await save({
        token,
        collectionId: editing?._id,
        input: {
          title: form.title.trim(),
          slug,
          description: form.description.trim(),
          image: form.image.trim() || undefined,
          badge: form.badge.trim() || undefined,
          productIds: form.productIds as Id<"products">[],
          active: form.active,
          sortOrder: Number.isFinite(Number(form.sortOrder)) ? Number(form.sortOrder) : 0,
        },
      });
      toast.success(editing ? "Collection updated" : "Collection created");
      setOpen(false);
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save collection."));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteId || deleting) return;
    setDeleting(true);
    try {
      await remove({ token, collectionId: deleteId });
      toast.success("Collection deleted");
      setDeleteId(null);
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not delete collection."));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-fg">Curated collections</h2>
          <p className="text-xs text-muted">Hand-picked edits that appear on the homepage and at <span className="font-mono">/collections/[slug]</span>.</p>
        </div>
        <Button type="button" variant="plum" onClick={openCreate}><Plus className="h-4 w-4" /> New collection</Button>
      </div>

      {data === undefined ? (
        <Panel className="p-5"><LoadingBlock rows={5} /></Panel>
      ) : data.collections.length === 0 ? (
        <Panel className="flex flex-col items-center gap-3 p-10 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-plum/10 text-plum"><Layers className="h-6 w-6" /></span>
          <div>
            <p className="font-display text-lg font-extrabold text-fg">No collections yet</p>
            <p className="mt-1 max-w-sm text-xs text-muted">Group products into themed edits like “Festive Edit” or “Everyday Cotton” for shoppers to browse.</p>
          </div>
          <Button type="button" variant="plum" onClick={openCreate}><Plus className="h-4 w-4" /> Create your first collection</Button>
        </Panel>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.collections.map((collection) => (
            <Panel key={collection._id} className="flex flex-col overflow-hidden p-0">
              <div className="relative h-32 bg-bg">
                {collection.image ? (
                  <img src={collection.image} alt={collection.title} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center"><FolderOpen className="h-8 w-8 text-muted/50" /></div>
                )}
                <div className="absolute left-3 top-3 flex items-center gap-1.5">
                  {collection.active ? <Badge className="border-emerald-600/30 bg-emerald-600/15 text-emerald-700 backdrop-blur">Active</Badge> : <Badge className="border-border bg-card/90 text-muted backdrop-blur"><EyeOff className="h-3 w-3" /> Hidden</Badge>}
                  {collection.badge ? <Badge className="border-transparent bg-sunshine text-espresso">{collection.badge}</Badge> : null}
                </div>
                <span className="absolute right-3 top-3 rounded-full bg-card/90 px-2 py-1 text-[10px] font-bold text-muted backdrop-blur">#{collection.sortOrder}</span>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <h3 className="font-display text-lg font-extrabold text-fg">{collection.title}</h3>
                <p className="text-[11px] font-semibold text-plum">/collections/{collection.slug}</p>
                <p className="mt-1.5 line-clamp-2 flex-1 text-xs leading-relaxed text-muted">{collection.description || "No description."}</p>
                <div className="mt-3 flex items-center justify-between text-[11px] text-muted">
                  <span className="font-bold text-fg">{collection.productIds.length} product{collection.productIds.length === 1 ? "" : "s"}</span>
                  <span>Updated {new Date(collection.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
                </div>
                <div className="mt-4 flex items-center gap-2 border-t border-border/70 pt-3">
                  <Button type="button" size="sm" variant="outline" onClick={() => openEdit(collection)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
                  <Button type="button" size="sm" variant="ghost" className="ml-auto text-crimson hover:bg-crimson/10 hover:text-crimson" onClick={() => setDeleteId(collection._id)}><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
                </div>
              </div>
            </Panel>
          ))}
        </div>
      )}

      <Modal open={open} onOpenChange={() => (!saving ? setOpen(false) : undefined)} title={editing ? "Edit collection" : "New collection"} description="Collections appear on the homepage and have their own shareable page." size="lg">
        <form onSubmit={submit} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" required>
              <Input
                value={form.title}
                onChange={(event) => {
                  const title = event.target.value;
                  setForm((prev) => ({ ...prev, title, slug: slugTouched ? prev.slug : slugify(title) }));
                }}
                placeholder="Festive Edit"
                maxLength={80}
              />
            </Field>
            <Field label="Slug" hint="URL: /collections/your-slug. Letters, numbers and dashes.">
              <Input
                value={form.slug}
                onChange={(event) => {
                  setSlugTouched(true);
                  set("slug", event.target.value);
                }}
                placeholder="festive-edit"
                maxLength={80}
              />
            </Field>
            <Field label="Description" className="sm:col-span-2">
              <Textarea value={form.description} onChange={(event) => set("description", event.target.value)} rows={3} placeholder="A short, evocative description of this edit." maxLength={500} />
            </Field>
            <Field label="Cover image URL (optional)" hint="Paste an image URL, or upload via the homepage media? A direct https:// image link works best." className="sm:col-span-2">
              <Input value={form.image} onChange={(event) => set("image", event.target.value)} placeholder="https://… or /images/collection.jpg" maxLength={500} />
            </Field>
            {form.image.trim() ? (
              <div className="sm:col-span-2">
                <div className="h-28 w-full overflow-hidden rounded-2xl border border-border bg-bg">
                  <img src={form.image} alt="Collection cover preview" className="h-full w-full object-cover" onError={(event) => { (event.target as HTMLImageElement).style.display = "none"; }} />
                </div>
              </div>
            ) : null}
            <Field label="Badge (optional)" hint="e.g. Limited, Bestsellers, New"><Input value={form.badge} onChange={(event) => set("badge", event.target.value)} placeholder="Limited edit" maxLength={30} /></Field>
            <Field label="Sort order" hint="Lower numbers appear first."><Input type="number" value={form.sortOrder} onChange={(event) => set("sortOrder", event.target.value)} /></Field>
          </div>

          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Products in this collection ({form.productIds.length}/40)</p>
              {form.productIds.length > 0 ? (
                <button type="button" className="text-[11px] font-bold text-crimson hover:underline" onClick={() => set("productIds", [])}>Clear all</button>
              ) : null}
            </div>
            {form.productIds.length > 0 ? (
              <div className="mb-3 flex flex-wrap gap-1.5">
                {form.productIds.map((id) => (
                  <button key={id} type="button" onClick={() => toggleProduct(id)} className="inline-flex items-center gap-1 rounded-full border border-plum/30 bg-plum/10 px-2.5 py-1 text-[11px] font-bold text-plum transition hover:bg-plum hover:text-cream">
                    {productMap.get(id)?.name ?? "Product"} <span aria-hidden>×</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="mb-3 rounded-xl bg-bg p-3 text-[11px] text-muted">No products selected yet. Pick from below — up to 40.</p>
            )}
            <SearchInput value={productSearch} onChange={setProductSearch} placeholder="Search products to add…" className="mb-2" />
            <div className="max-h-64 space-y-1 overflow-y-auto rounded-2xl border border-border p-2">
              {filteredProducts.length === 0 ? (
                <p className="p-3 text-center text-xs text-muted">No products match that search.</p>
              ) : (
                filteredProducts.slice(0, 140).map((product) => {
                  const active = form.productIds.includes(product._id);
                  return (
                    <label key={product._id} className={`flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs transition ${active ? "bg-plum/10" : "hover:bg-bg"}`}>
                      <input type="checkbox" checked={active} onChange={() => toggleProduct(product._id)} className="h-4 w-4 accent-plum" />
                      <span className="min-w-0 flex-1 truncate font-bold text-fg">{product.name}</span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${product.status === "published" ? "bg-emerald-600/10 text-emerald-700" : "bg-bg text-muted"}`}>{product.status}</span>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-border bg-bg/40 p-3 text-xs font-bold text-fg">
            <input type="checkbox" checked={form.active} onChange={(event) => set("active", event.target.checked)} className="h-4 w-4 accent-plum" />
            Active — visible on the storefront
          </label>

          <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" variant="plum" loading={saving} disabled={saving}><Save className="h-4 w-4" /> {saving ? "Saving…" : editing ? "Save changes" : "Create collection"}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={deleteId != null} onOpenChange={() => (!deleting ? setDeleteId(null) : undefined)} title="Delete this collection?" description="Products stay in your catalogue; only the collection is removed." size="sm">
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => setDeleteId(null)} disabled={deleting}>Keep collection</Button>
          <Button type="button" variant="plum" className="bg-crimson hover:bg-crimson/90" loading={deleting} disabled={deleting} onClick={confirmDelete}><Trash2 className="h-4 w-4" /> Delete</Button>
        </div>
      </Modal>
    </div>
  );
}
