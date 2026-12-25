"use client";

import { api } from "@/convex/_generated/api";
import { AdminImage, Badge, Button, Field, ImageField, Input, LoadingBlock, Modal, Panel, Textarea, getErrorMessage, imagePreview, toImagePayload } from "@/components/admin/kit";
import { Select } from "@/components/ui";
import { useMutation, useQuery } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import { CalendarClock, EyeOff, ImagePlus, Megaphone, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

type Placement = "home_promo" | "shop_top";
type Theme = "sunshine" | "plum" | "crimson" | "espresso";

type Banner = {
  _id: Id<"banners">;
  title: string;
  subtitle?: string;
  description?: string;
  badge?: string;
  image?: { storageId?: string; url?: string; alt?: string };
  imageUrl?: string;
  ctaLabel?: string;
  ctaHref?: string;
  placement: Placement;
  theme: Theme;
  active: boolean;
  sortOrder: number;
  startsAt?: number;
  endsAt?: number;
  createdAt: number;
  updatedAt: number;
};

type BannerForm = {
  title: string;
  subtitle: string;
  description: string;
  badge: string;
  image?: AdminImage;
  ctaLabel: string;
  ctaHref: string;
  placement: Placement;
  theme: Theme;
  active: boolean;
  sortOrder: string;
  startsAt: string;
  endsAt: string;
};

const EMPTY: BannerForm = {
  title: "",
  subtitle: "",
  description: "",
  badge: "",
  image: undefined,
  ctaLabel: "",
  ctaHref: "",
  placement: "home_promo",
  theme: "sunshine",
  active: true,
  sortOrder: "0",
  startsAt: "",
  endsAt: "",
};

const PLACEMENT_LABELS: Record<Placement, string> = {
  home_promo: "Homepage promo",
  shop_top: "Shop page top",
};

const THEME_CLASSES: Record<Theme, string> = {
  sunshine: "bg-sunshine/25 text-espresso",
  plum: "bg-plum/15 text-plum",
  crimson: "bg-crimson/15 text-crimson",
  espresso: "bg-espresso/15 text-espresso",
};

function toLocalInput(ms?: number) {
  if (!ms) return "";
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fromLocalInput(value: string): number | undefined {
  if (!value.trim()) return undefined;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? undefined : ms;
}

function formatWindow(banner: Banner) {
  if (!banner.startsAt && !banner.endsAt) return "Always on";
  const fmt = (ms: number) => new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  if (banner.startsAt && banner.endsAt) return `${fmt(banner.startsAt)} → ${fmt(banner.endsAt)}`;
  if (banner.startsAt) return `From ${fmt(banner.startsAt)}`;
  return `Until ${fmt(banner.endsAt as number)}`;
}

function isLive(banner: Banner) {
  const now = Date.now();
  if (!banner.active) return false;
  if (banner.startsAt && now < banner.startsAt) return false;
  if (banner.endsAt && now > banner.endsAt) return false;
  return true;
}

export function BannersEditor({ token }: { token: string }) {
  const banners = useQuery(api.adminContent.listBanners, { token }) as Banner[] | undefined;
  const save = useMutation(api.adminContent.saveBanner);
  const remove = useMutation(api.adminContent.removeBanner);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Banner | null>(null);
  const [form, setForm] = useState<BannerForm>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<Id<"banners"> | null>(null);
  const [deleting, setDeleting] = useState(false);

  const set = <K extends keyof BannerForm>(key: K, value: BannerForm[K]) => setForm((prev) => ({ ...prev, [key]: value }));

  const openCreate = () => {
    setEditing(null);
    const nextOrder = banners && banners.length > 0 ? Math.max(...banners.map((b) => b.sortOrder)) + 1 : 0;
    setForm({ ...EMPTY, sortOrder: String(nextOrder) });
    setOpen(true);
  };

  const openEdit = (banner: Banner) => {
    setEditing(banner);
    setForm({
      title: banner.title,
      subtitle: banner.subtitle ?? "",
      description: banner.description ?? "",
      badge: banner.badge ?? "",
      image: banner.image
        ? { ...banner.image, resolvedUrl: banner.imageUrl ?? banner.image.url }
        : banner.imageUrl
          ? { resolvedUrl: banner.imageUrl }
          : undefined,
      ctaLabel: banner.ctaLabel ?? "",
      ctaHref: banner.ctaHref ?? "",
      placement: banner.placement,
      theme: banner.theme,
      active: banner.active,
      sortOrder: String(banner.sortOrder),
      startsAt: toLocalInput(banner.startsAt),
      endsAt: toLocalInput(banner.endsAt),
    });
    setOpen(true);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (form.title.trim().length < 2) return toast.error("Enter a banner title (2+ characters).");
    if (form.ctaHref.trim() && !/^(\/|#|https?:\/\/)/.test(form.ctaHref.trim())) return toast.error("CTA link must start with /, # or https://.");
    const startsAt = fromLocalInput(form.startsAt);
    const endsAt = fromLocalInput(form.endsAt);
    if (startsAt && endsAt && endsAt <= startsAt) return toast.error("End date must be after the start date.");
    setSaving(true);
    try {
      await save({
        token,
        bannerId: editing?._id,
        input: {
          title: form.title.trim(),
          subtitle: form.subtitle.trim() || undefined,
          description: form.description.trim() || undefined,
          badge: form.badge.trim() || undefined,
          image: form.image && (form.image.storageId || form.image.url?.trim()) ? toImagePayload(form.image) : undefined,
          ctaLabel: form.ctaLabel.trim() || undefined,
          ctaHref: form.ctaHref.trim() || undefined,
          placement: form.placement,
          theme: form.theme,
          active: form.active,
          sortOrder: Number.isFinite(Number(form.sortOrder)) ? Number(form.sortOrder) : 0,
          startsAt,
          endsAt,
        },
      });
      toast.success(editing ? "Banner updated" : "Banner created");
      setOpen(false);
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save banner."));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteId || deleting) return;
    setDeleting(true);
    try {
      await remove({ token, bannerId: deleteId });
      toast.success("Banner deleted");
      setDeleteId(null);
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not delete banner."));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-fg">Promotional banners</h2>
          <p className="text-xs text-muted">Sale strips and seasonal promos. Use sort order to control which banner appears first; schedule them with start/end dates.</p>
        </div>
        <Button type="button" variant="plum" onClick={openCreate}><Plus className="h-4 w-4" /> New banner</Button>
      </div>

      {banners === undefined ? (
        <Panel className="p-5"><LoadingBlock rows={5} /></Panel>
      ) : banners.length === 0 ? (
        <Panel className="flex flex-col items-center gap-3 p-10 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-sunshine/25 text-espresso"><ImagePlus className="h-6 w-6" /></span>
          <div>
            <p className="font-display text-lg font-extrabold text-fg">No banners yet</p>
            <p className="mt-1 max-w-sm text-xs text-muted">Create a homepage promo or a shop-page header strip with your offer, badge and image.</p>
          </div>
          <Button type="button" variant="plum" onClick={openCreate}><Plus className="h-4 w-4" /> Create your first banner</Button>
        </Panel>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {banners.map((banner) => {
            const live = isLive(banner);
            const preview = imagePreview(banner.image ? { ...banner.image, resolvedUrl: banner.imageUrl ?? banner.image.url } : { resolvedUrl: banner.imageUrl });
            return (
              <Panel key={banner._id} className="overflow-hidden p-0">
                <div className="relative h-32 w-full overflow-hidden bg-bg">
                  {preview ? (
                    <img src={preview} alt={banner.title} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <Megaphone className="h-8 w-8 text-muted/50" />
                    </div>
                  )}
                  <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
                    <Badge className={THEME_CLASSES[banner.theme]}>{banner.theme}</Badge>
                    <Badge className={PLACEMENT_LABELS[banner.placement] === "Homepage promo" ? "border-plum/30 bg-plum/10 text-plum" : "border-sky-600/30 bg-sky-600/10 text-sky-700"}>{PLACEMENT_LABELS[banner.placement]}</Badge>
                  </div>
                  <div className="absolute right-3 top-3">
                    {live ? <Badge className="border-emerald-600/30 bg-emerald-600/15 text-emerald-700 backdrop-blur">Live</Badge> : <Badge className="border-border bg-card/90 text-muted backdrop-blur"><EyeOff className="h-3 w-3" /> {banner.active ? "Scheduled / expired" : "Draft"}</Badge>}
                  </div>
                </div>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-display text-lg font-extrabold text-fg">
                        {banner.badge ? <span className="rounded-full bg-sunshine px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-espresso">{banner.badge}</span> : null}
                        <span className="truncate">{banner.title}</span>
                      </p>
                      {banner.subtitle ? <p className="mt-0.5 text-xs font-semibold text-fg/80">{banner.subtitle}</p> : null}
                      {banner.description ? <p className="mt-1 line-clamp-2 text-xs text-muted">{banner.description}</p> : null}
                    </div>
                    <span className="shrink-0 rounded-full bg-bg px-2 py-1 text-[10px] font-bold text-muted">#{banner.sortOrder}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                    <span className="inline-flex items-center gap-1"><CalendarClock className="h-3.5 w-3.5" /> {formatWindow(banner)}</span>
                    {banner.ctaLabel ? <span>CTA: <span className="font-bold text-fg">{banner.ctaLabel}</span> → <span className="font-mono">{banner.ctaHref || "—"}</span></span> : null}
                  </div>
                  <div className="mt-4 flex items-center gap-2 border-t border-border/70 pt-3">
                    <Button type="button" size="sm" variant="outline" onClick={() => openEdit(banner)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
                    <Button type="button" size="sm" variant="ghost" className="ml-auto text-crimson hover:bg-crimson/10 hover:text-crimson" onClick={() => setDeleteId(banner._id)}><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
                  </div>
                </div>
              </Panel>
            );
          })}
        </div>
      )}

      <Modal open={open} onOpenChange={() => (!saving ? setOpen(false) : undefined)} title={editing ? "Edit banner" : "New banner"} description="Banners appear on the homepage or at the top of the shop page when active and within their schedule." size="lg">
        <form onSubmit={submit} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" required className="sm:col-span-2"><Input value={form.title} onChange={(event) => set("title", event.target.value)} placeholder="Monsoon Mela — flat 20% off" maxLength={100} /></Field>
            <Field label="Badge" hint="Short eyebrow above the title, e.g. SALE or NEW."><Input value={form.badge} onChange={(event) => set("badge", event.target.value)} placeholder="SALE" maxLength={30} /></Field>
            <Field label="CTA label"><Input value={form.ctaLabel} onChange={(event) => set("ctaLabel", event.target.value)} placeholder="Shop the sale" maxLength={30} /></Field>
            <Field label="Subtitle" className="sm:col-span-2"><Input value={form.subtitle} onChange={(event) => set("subtitle", event.target.value)} placeholder="Short supporting line" maxLength={160} /></Field>
            <Field label="Description" className="sm:col-span-2"><Textarea value={form.description} onChange={(event) => set("description", event.target.value)} rows={2} placeholder="Optional longer copy shown on larger banners." maxLength={400} /></Field>
            <ImageField label="Banner image (optional)" value={form.image} onChange={(image) => set("image", image)} token={token} hint="Wide landscape works best (16:7)." className="sm:col-span-2" />
            <Field label="CTA link" hint="Must start with /, # or https://"><Input value={form.ctaHref} onChange={(event) => set("ctaHref", event.target.value)} placeholder="/shop" maxLength={300} /></Field>
            <Field label="Placement">
              <Select value={form.placement} onChange={(event) => set("placement", event.target.value as Placement)}>
                <option value="home_promo">Homepage promo banner</option>
                <option value="shop_top">Shop page top strip</option>
              </Select>
            </Field>
            <Field label="Colour theme">
              <Select value={form.theme} onChange={(event) => set("theme", event.target.value as Theme)}>
                <option value="sunshine">Sunshine (warm yellow)</option>
                <option value="plum">Plum (brand purple)</option>
                <option value="crimson">Crimson (urgent red)</option>
                <option value="espresso">Espresso (dark neutral)</option>
              </Select>
            </Field>
            <Field label="Sort order" hint="Lower numbers appear first."><Input type="number" value={form.sortOrder} onChange={(event) => set("sortOrder", event.target.value)} /></Field>
            <Field label="Starts at (optional)" hint="Leave blank to start immediately."><Input type="datetime-local" value={form.startsAt} onChange={(event) => set("startsAt", event.target.value)} /></Field>
            <Field label="Ends at (optional)" hint="Leave blank to run indefinitely."><Input type="datetime-local" value={form.endsAt} onChange={(event) => set("endsAt", event.target.value)} /></Field>
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-border bg-bg/40 p-3 text-xs font-bold text-fg">
            <input type="checkbox" checked={form.active} onChange={(event) => set("active", event.target.checked)} className="h-4 w-4 accent-plum" />
            Active — show this banner when within its schedule
          </label>
          <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" variant="plum" loading={saving} disabled={saving}><Save className="h-4 w-4" /> {saving ? "Saving…" : editing ? "Save changes" : "Create banner"}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={deleteId != null} onOpenChange={() => (!deleting ? setDeleteId(null) : undefined)} title="Delete this banner?" description="It will be removed from the storefront immediately." size="sm">
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => setDeleteId(null)} disabled={deleting}>Keep banner</Button>
          <Button type="button" variant="plum" className="bg-crimson hover:bg-crimson/90" loading={deleting} disabled={deleting} onClick={confirmDelete}><Trash2 className="h-4 w-4" /> Delete</Button>
        </div>
      </Modal>
    </div>
  );
}
