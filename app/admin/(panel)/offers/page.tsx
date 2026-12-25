"use client";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAdmin } from "@/components/admin/admin-provider";
import { AdminPageHeader, Badge, Button, Field, Input, LoadingBlock, Modal, Panel, Textarea, cn, getErrorMessage } from "@/components/admin/kit";
import { Select } from "@/components/ui";
import { formatDate, formatINR } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import { CalendarClock, Check, Edit3, Plus, Sparkles, Tag, TicketPercent, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

type CouponRow = {
  _id: string;
  code: string;
  title?: string;
  type: "percentage" | "fixed";
  value: number;
  minPurchase: number;
  maxDiscount?: number;
  startsAt?: number;
  expiresAt?: number;
  usageLimit?: number;
  usageCount: number;
  active: boolean;
  createdAt: number;
};

type OfferRow = {
  _id: string;
  title: string;
  subtitle?: string;
  description?: string;
  badge?: string;
  ctaLabel?: string;
  ctaHref?: string;
  active: boolean;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
};

function toDateTimeLocal(ms?: number) {
  if (!ms) return "";
  const date = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fromDateTimeLocal(value: string): number | undefined {
  if (!value.trim()) return undefined;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? undefined : ms;
}

function couponLive(coupon: CouponRow) {
  const now = Date.now();
  if (!coupon.active) return "inactive";
  if (coupon.startsAt && coupon.startsAt > now) return "scheduled";
  if (coupon.expiresAt && coupon.expiresAt < now) return "expired";
  if (coupon.usageLimit != null && coupon.usageCount >= coupon.usageLimit) return "exhausted";
  return "live";
}

const LIVE_VARIANT: Record<string, "success" | "outline" | "sunshine" | "crimson"> = { live: "success", inactive: "outline", scheduled: "sunshine", expired: "crimson", exhausted: "crimson" };

const EMPTY_COUPON = { code: "", title: "", type: "percentage" as "percentage" | "fixed", value: "", minPurchase: "0", maxDiscount: "", startsAt: "", expiresAt: "", usageLimit: "", active: true };
const EMPTY_OFFER = { title: "", subtitle: "", description: "", badge: "", ctaLabel: "", ctaHref: "", sortOrder: "0", active: true };

export default function AdminOffersPage() {
  const { token } = useAdmin();
  const coupons = useQuery(api.adminOffers.listCoupons, { token }) as CouponRow[] | undefined;
  const offers = useQuery(api.adminOffers.listOffers, { token }) as OfferRow[] | undefined;
  const saveCoupon = useMutation(api.adminOffers.saveCoupon);
  const removeCoupon = useMutation(api.adminOffers.removeCoupon);
  const saveOffer = useMutation(api.adminOffers.saveOffer);
  const removeOffer = useMutation(api.adminOffers.removeOffer);

  const [tab, setTab] = useState<"coupons" | "offers">("coupons");

  const [couponOpen, setCouponOpen] = useState(false);
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);
  const [couponForm, setCouponForm] = useState(EMPTY_COUPON);
  const [savingCoupon, setSavingCoupon] = useState(false);

  const [offerOpen, setOfferOpen] = useState(false);
  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);
  const [offerForm, setOfferForm] = useState(EMPTY_OFFER);
  const [savingOffer, setSavingOffer] = useState(false);

  const openCouponCreate = () => {
    setEditingCouponId(null);
    setCouponForm(EMPTY_COUPON);
    setCouponOpen(true);
  };

  const openCouponEdit = (coupon: CouponRow) => {
    setEditingCouponId(coupon._id);
    setCouponForm({
      code: coupon.code,
      title: coupon.title ?? "",
      type: coupon.type,
      value: String(coupon.value),
      minPurchase: String(coupon.minPurchase),
      maxDiscount: coupon.maxDiscount != null ? String(coupon.maxDiscount) : "",
      startsAt: toDateTimeLocal(coupon.startsAt),
      expiresAt: toDateTimeLocal(coupon.expiresAt),
      usageLimit: coupon.usageLimit != null ? String(coupon.usageLimit) : "",
      active: coupon.active,
    });
    setCouponOpen(true);
  };

  const submitCoupon = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingCoupon) return;
    if (!/^[A-Z0-9][A-Z0-9_-]{2,23}$/.test(couponForm.code.trim().toUpperCase())) return toast.error("Code must be 3–24 characters (letters, numbers, - or _).");
    if (!couponForm.value.trim() || Number(couponForm.value) <= 0) return toast.error("Enter a valid discount value.");
    setSavingCoupon(true);
    try {
      await saveCoupon({
        token,
        couponId: editingCouponId ? (editingCouponId as Id<"coupons">) : undefined,
        input: {
          code: couponForm.code.trim().toUpperCase(),
          title: couponForm.title.trim() || undefined,
          type: couponForm.type,
          value: Number(couponForm.value),
          minPurchase: Number(couponForm.minPurchase) || 0,
          maxDiscount: couponForm.maxDiscount.trim() ? Number(couponForm.maxDiscount) : undefined,
          startsAt: fromDateTimeLocal(couponForm.startsAt),
          expiresAt: fromDateTimeLocal(couponForm.expiresAt),
          usageLimit: couponForm.usageLimit.trim() ? Number(couponForm.usageLimit) : undefined,
          active: couponForm.active,
        },
      });
      toast.success(editingCouponId ? "Coupon updated" : "Coupon created");
      setCouponOpen(false);
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save coupon."));
    } finally {
      setSavingCoupon(false);
    }
  };

  const deleteCoupon = async (coupon: CouponRow) => {
    if (!window.confirm(`Delete coupon ${coupon.code}? Customers won’t be able to use it anymore.`)) return;
    try {
      await removeCoupon({ token, couponId: coupon._id as Id<"coupons"> });
      toast.success("Coupon deleted");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not delete coupon."));
    }
  };

  const openOfferCreate = () => {
    setEditingOfferId(null);
    setOfferForm(EMPTY_OFFER);
    setOfferOpen(true);
  };

  const openOfferEdit = (offer: OfferRow) => {
    setEditingOfferId(offer._id);
    setOfferForm({
      title: offer.title,
      subtitle: offer.subtitle ?? "",
      description: offer.description ?? "",
      badge: offer.badge ?? "",
      ctaLabel: offer.ctaLabel ?? "",
      ctaHref: offer.ctaHref ?? "",
      sortOrder: String(offer.sortOrder ?? 0),
      active: offer.active,
    });
    setOfferOpen(true);
  };

  const submitOffer = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingOffer) return;
    if (offerForm.title.trim().length < 2) return toast.error("Offer title is required.");
    setSavingOffer(true);
    try {
      await saveOffer({
        token,
        offerId: editingOfferId ? (editingOfferId as Id<"offers">) : undefined,
        input: {
          title: offerForm.title.trim(),
          subtitle: offerForm.subtitle.trim() || undefined,
          description: offerForm.description.trim() || undefined,
          badge: offerForm.badge.trim() || undefined,
          ctaLabel: offerForm.ctaLabel.trim() || undefined,
          ctaHref: offerForm.ctaHref.trim() || undefined,
          active: offerForm.active,
          sortOrder: Number(offerForm.sortOrder) || 0,
        },
      });
      toast.success(editingOfferId ? "Offer updated" : "Offer created");
      setOfferOpen(false);
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save offer."));
    } finally {
      setSavingOffer(false);
    }
  };

  const deleteOffer = async (offer: OfferRow) => {
    if (!window.confirm(`Delete offer “${offer.title}”?`)) return;
    try {
      await removeOffer({ token, offerId: offer._id as Id<"offers"> });
      toast.success("Offer deleted");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not delete offer."));
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Marketing"
        title="Offers & coupons"
        description="Create discount codes and promotional offer cards that appear across the storefront."
        actions={
          tab === "coupons" ? (
            <Button type="button" variant="plum" size="sm" onClick={openCouponCreate}><Plus className="h-4 w-4" /> New coupon</Button>
          ) : (
            <Button type="button" variant="plum" size="sm" onClick={openOfferCreate}><Plus className="h-4 w-4" /> New offer</Button>
          )
        }
      />

      <div className="inline-flex rounded-full border border-border bg-card p-1">
        <button type="button" onClick={() => setTab("coupons")} className={cn("inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition", tab === "coupons" ? "bg-plum text-cream" : "text-muted hover:text-fg")}>
          <TicketPercent className="h-3.5 w-3.5" /> Coupons ({coupons?.length ?? 0})
        </button>
        <button type="button" onClick={() => setTab("offers")} className={cn("inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition", tab === "offers" ? "bg-plum text-cream" : "text-muted hover:text-fg")}>
          <Sparkles className="h-3.5 w-3.5" /> Offers ({offers?.length ?? 0})
        </button>
      </div>

      {tab === "coupons" ? (
        <Panel className="overflow-hidden">
          <div className="border-b border-border p-5">
            <h2 className="font-display text-xl font-extrabold text-fg">Discount coupons</h2>
            <p className="text-xs text-muted">Customers apply these at checkout on the cart page. Percentage or flat ₹ off with limits and schedules.</p>
          </div>
          {coupons === undefined ? (
            <div className="p-5"><LoadingBlock rows={4} /></div>
          ) : coupons.length === 0 ? (
            <div className="px-5 py-14 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-fg/5 text-muted"><TicketPercent className="h-6 w-6" /></span>
              <p className="mt-3 font-display text-lg font-extrabold text-fg">No coupons yet</p>
              <p className="mt-1 text-xs text-muted">Create a welcome code or festive discount to get started.</p>
              <Button type="button" variant="plum" size="sm" className="mt-4" onClick={openCouponCreate}><Plus className="h-3.5 w-3.5" /> New coupon</Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="border-b border-border text-[10px] uppercase tracking-wider text-muted">
                  <tr><th className="px-4 py-3 font-bold">Code</th><th className="px-3 py-3 font-bold">Discount</th><th className="px-3 py-3 font-bold">Min. order</th><th className="px-3 py-3 font-bold">Usage</th><th className="px-3 py-3 font-bold">Schedule</th><th className="px-3 py-3 font-bold">Status</th><th className="px-4 py-3 text-right font-bold">Actions</th></tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {coupons.map((coupon) => {
                    const state = couponLive(coupon);
                    return (
                      <tr key={coupon._id} className="transition hover:bg-bg/60">
                        <td className="px-4 py-3">
                          <p className="font-mono text-xs font-extrabold text-fg">{coupon.code}</p>
                          {coupon.title ? <p className="mt-0.5 text-[10px] text-muted">{coupon.title}</p> : null}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-xs font-bold text-fg">
                          {coupon.type === "percentage" ? `${coupon.value}% off` : `${formatINR(coupon.value)} off`}
                          {coupon.maxDiscount != null ? <p className="text-[10px] font-normal text-muted">Max {formatINR(coupon.maxDiscount)}</p> : null}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-xs text-muted">{coupon.minPurchase > 0 ? formatINR(coupon.minPurchase) : "None"}</td>
                        <td className="px-3 py-3 text-xs text-muted">{coupon.usageCount}{coupon.usageLimit != null ? ` / ${coupon.usageLimit}` : ""}</td>
                        <td className="px-3 py-3 text-[10px] text-muted">
                          {coupon.startsAt || coupon.expiresAt ? (
                            <>
                              {coupon.startsAt ? <p>From {formatDate(coupon.startsAt, false)}</p> : null}
                              {coupon.expiresAt ? <p>Until {formatDate(coupon.expiresAt, false)}</p> : null}
                            </>
                          ) : "Always"}
                        </td>
                        <td className="px-3 py-3"><Badge variant={LIVE_VARIANT[state]}>{state === "live" ? "Live" : state === "inactive" ? "Inactive" : state === "scheduled" ? "Scheduled" : state === "expired" ? "Expired" : "Exhausted"}</Badge></td>
                        <td className="px-4 py-3 text-right">
                          <Button type="button" variant="ghost" size="iconSm" title="Edit coupon" onClick={() => openCouponEdit(coupon)}><Edit3 className="h-3.5 w-3.5" /></Button>
                          <Button type="button" variant="ghost" size="iconSm" title="Delete coupon" className="text-crimson hover:bg-crimson/10" onClick={() => void deleteCoupon(coupon)}><Trash2 className="h-3.5 w-3.5" /></Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      ) : (
        <Panel className="overflow-hidden">
          <div className="border-b border-border p-5">
            <h2 className="font-display text-xl font-extrabold text-fg">Promotional offer cards</h2>
            <p className="text-xs text-muted">Shown on the homepage offers strip. Use links like <span className="font-mono">/shop</span> or <span className="font-mono">/collections/festive</span>.</p>
          </div>
          {offers === undefined ? (
            <div className="p-5"><LoadingBlock rows={4} /></div>
          ) : offers.length === 0 ? (
            <div className="px-5 py-14 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-fg/5 text-muted"><Sparkles className="h-6 w-6" /></span>
              <p className="mt-3 font-display text-lg font-extrabold text-fg">No offer cards yet</p>
              <p className="mt-1 text-xs text-muted">Add a promotion like “Flat ₹100 off” or “Festive combos”.</p>
              <Button type="button" variant="plum" size="sm" className="mt-4" onClick={openOfferCreate}><Plus className="h-3.5 w-3.5" /> New offer</Button>
            </div>
          ) : (
            <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3">
              {offers.slice().sort((a, b) => a.sortOrder - b.sortOrder).map((offer) => (
                <div key={offer._id} className="flex flex-col rounded-2xl border border-border bg-bg/60 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {offer.badge ? <Badge variant="sunshine">{offer.badge}</Badge> : null}
                      <Badge variant={offer.active ? "success" : "outline"}>{offer.active ? "Active" : "Hidden"}</Badge>
                    </div>
                    <span className="text-[10px] font-bold text-muted">Order {offer.sortOrder}</span>
                  </div>
                  <h3 className="mt-3 font-display text-xl font-extrabold leading-tight text-fg">{offer.title}</h3>
                  {offer.subtitle ? <p className="mt-1 text-xs font-semibold text-plum">{offer.subtitle}</p> : null}
                  {offer.description ? <p className="mt-1.5 line-clamp-3 flex-1 text-xs leading-relaxed text-muted">{offer.description}</p> : null}
                  {offer.ctaLabel ? <p className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-fg">{offer.ctaLabel} → <span className="font-mono font-normal text-muted">{offer.ctaHref || "—"}</span></p> : null}
                  <div className="mt-4 flex justify-end gap-1 border-t border-border pt-3">
                    <Button type="button" variant="ghost" size="sm" onClick={() => openOfferEdit(offer)}><Edit3 className="h-3.5 w-3.5" /> Edit</Button>
                    <Button type="button" variant="ghost" size="sm" className="text-crimson hover:bg-crimson/10" onClick={() => void deleteOffer(offer)}><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      <Modal
        open={couponOpen}
        onOpenChange={(open) => { if (!savingCoupon) setCouponOpen(open); }}
        title={editingCouponId ? "Edit coupon" : "Create coupon"}
        description="Set the code, discount and rules. Leave schedule fields blank for an always-on coupon."
        size="lg"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setCouponOpen(false)} disabled={savingCoupon}>Cancel</Button>
            <Button type="submit" form="coupon-form" variant="plum" loading={savingCoupon} disabled={savingCoupon}>{editingCouponId ? "Save coupon" : "Create coupon"}</Button>
          </div>
        }
      >
        <form id="coupon-form" onSubmit={submitCoupon} noValidate className="grid gap-4 sm:grid-cols-2">
          <Field label="Coupon code" required hint="3–24 uppercase letters, numbers, - or _">
            <Input value={couponForm.code} onChange={(event) => setCouponForm((prev) => ({ ...prev, code: event.target.value.toUpperCase().replace(/\s+/g, "") }))} placeholder="WELCOME10" maxLength={24} className="font-mono uppercase" />
          </Field>
          <Field label="Display title (optional)">
            <Input value={couponForm.title} onChange={(event) => setCouponForm((prev) => ({ ...prev, title: event.target.value }))} placeholder="10% off your first order" maxLength={80} />
          </Field>
          <Field label="Discount type" required>
            <Select value={couponForm.type} onChange={(event) => setCouponForm((prev) => ({ ...prev, type: event.target.value as "percentage" | "fixed" }))}>
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed amount (₹)</option>
            </Select>
          </Field>
          <Field label={couponForm.type === "percentage" ? "Percentage off" : "Flat ₹ off"} required>
            <Input type="number" min={1} max={couponForm.type === "percentage" ? 90 : 100000} value={couponForm.value} onChange={(event) => setCouponForm((prev) => ({ ...prev, value: event.target.value }))} placeholder={couponForm.type === "percentage" ? "10" : "100"} />
          </Field>
          <Field label="Minimum purchase (₹)" required>
            <Input type="number" min={0} value={couponForm.minPurchase} onChange={(event) => setCouponForm((prev) => ({ ...prev, minPurchase: event.target.value }))} />
          </Field>
          <Field label="Max discount (₹)" hint="Optional cap for percentage coupons.">
            <Input type="number" min={1} value={couponForm.maxDiscount} onChange={(event) => setCouponForm((prev) => ({ ...prev, maxDiscount: event.target.value }))} placeholder="e.g. 100" />
          </Field>
          <Field label="Starts at" hint="Optional. Leave blank to start immediately.">
            <Input type="datetime-local" value={couponForm.startsAt} onChange={(event) => setCouponForm((prev) => ({ ...prev, startsAt: event.target.value }))} />
          </Field>
          <Field label="Expires at" hint="Optional. Must be after start.">
            <Input type="datetime-local" value={couponForm.expiresAt} onChange={(event) => setCouponForm((prev) => ({ ...prev, expiresAt: event.target.value }))} />
          </Field>
          <Field label="Total usage limit" hint="Optional. Leave blank for unlimited uses.">
            <Input type="number" min={1} value={couponForm.usageLimit} onChange={(event) => setCouponForm((prev) => ({ ...prev, usageLimit: event.target.value }))} placeholder="Unlimited" />
          </Field>
          <label className="flex cursor-pointer items-center gap-2 self-end pb-2 text-xs font-semibold text-fg">
            <input type="checkbox" checked={couponForm.active} onChange={(event) => setCouponForm((prev) => ({ ...prev, active: event.target.checked }))} className="h-4 w-4 accent-plum" /> Active
          </label>
          <div className="rounded-xl bg-bg p-3 text-[11px] leading-relaxed text-muted sm:col-span-2">
            <CalendarClock className="mr-1 inline h-3.5 w-3.5" /> Customers apply the code in their bag before checkout. Usage count increases when an order with the coupon is placed.
          </div>
        </form>
      </Modal>

      <Modal
        open={offerOpen}
        onOpenChange={(open) => { if (!savingOffer) setOfferOpen(open); }}
        title={editingOfferId ? "Edit offer card" : "Create offer card"}
        description="Offer cards appear in the homepage promotion strip. Keep the copy short and punchy."
        size="lg"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOfferOpen(false)} disabled={savingOffer}>Cancel</Button>
            <Button type="submit" form="offer-form" variant="plum" loading={savingOffer} disabled={savingOffer}>{editingOfferId ? "Save offer" : "Create offer"}</Button>
          </div>
        }
      >
        <form id="offer-form" onSubmit={submitOffer} noValidate className="grid gap-4 sm:grid-cols-2">
          <Field label="Title" required className="sm:col-span-2">
            <Input value={offerForm.title} onChange={(event) => setOfferForm((prev) => ({ ...prev, title: event.target.value }))} placeholder="Flat ₹100 off on first order" maxLength={100} />
          </Field>
          <Field label="Subtitle">
            <Input value={offerForm.subtitle} onChange={(event) => setOfferForm((prev) => ({ ...prev, subtitle: event.target.value }))} placeholder="Use code WELCOME10" maxLength={120} />
          </Field>
          <Field label="Badge">
            <Input value={offerForm.badge} onChange={(event) => setOfferForm((prev) => ({ ...prev, badge: event.target.value }))} placeholder="Limited time" maxLength={40} />
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <Textarea value={offerForm.description} onChange={(event) => setOfferForm((prev) => ({ ...prev, description: event.target.value }))} rows={2} placeholder="A short supporting line…" maxLength={240} />
          </Field>
          <Field label="CTA label">
            <Input value={offerForm.ctaLabel} onChange={(event) => setOfferForm((prev) => ({ ...prev, ctaLabel: event.target.value }))} placeholder="Shop now" maxLength={40} />
          </Field>
          <Field label="CTA link" hint="Relative path like /shop or full https:// link.">
            <Input value={offerForm.ctaHref} onChange={(event) => setOfferForm((prev) => ({ ...prev, ctaHref: event.target.value }))} placeholder="/shop" maxLength={300} />
          </Field>
          <Field label="Sort order" hint="Lower appears first.">
            <Input type="number" value={offerForm.sortOrder} onChange={(event) => setOfferForm((prev) => ({ ...prev, sortOrder: event.target.value }))} />
          </Field>
          <label className="flex cursor-pointer items-center gap-2 self-end pb-2 text-xs font-semibold text-fg">
            <input type="checkbox" checked={offerForm.active} onChange={(event) => setOfferForm((prev) => ({ ...prev, active: event.target.checked }))} className="h-4 w-4 accent-plum" /> Active
          </label>
        </form>
      </Modal>
    </div>
  );
}
