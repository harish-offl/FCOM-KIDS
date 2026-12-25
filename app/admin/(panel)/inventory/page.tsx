"use client";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAdmin } from "@/components/admin/admin-provider";
import { AdminPageHeader, Badge, Button, Field, Input, LoadingBlock, Modal, Panel, SearchInput, StatCard, Textarea, cn, getErrorMessage } from "@/components/admin/kit";
import { Select } from "@/components/ui";
import { formatDate, REASON_LABELS, titleCase } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import { AlertTriangle, Boxes, History, PackageCheck, PackageX, PencilLine, RefreshCw, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

type InventoryRow = {
  _id: string;
  productId: string;
  productName: string;
  productSlug: string;
  variantId: string;
  sku: string;
  size: string;
  colour: string;
  available: number;
  reserved: number;
  lowStockThreshold: number;
  updatedAt: number;
  status: "in" | "low" | "out";
};

type HistoryRow = {
  _id: string;
  productId: string;
  sku: string;
  delta: number;
  previousAvailable: number;
  newAvailable: number;
  reason: string;
  note?: string;
  adminName?: string;
  createdAt: number;
  orderId?: string;
};

const REASONS = ["restock", "manual_adjustment", "correction", "damage", "return"];

export default function AdminInventoryPage() {
  const { token } = useAdmin();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "in" | "low" | "out">("all");

  const data = useQuery(api.adminInventory.list, { token, search: search || undefined, status }) as
    | { rows: InventoryRow[]; summary: { totalVariants: number; inStock: number; lowStock: number; outOfStock: number; totalUnits: number; reservedUnits: number } }
    | undefined;
  const history = useQuery(api.adminInventory.history, { token, limit: 30 }) as HistoryRow[] | undefined;
  const adjustStock = useMutation(api.adminInventory.adjust);
  const setThreshold = useMutation(api.adminInventory.setThreshold);

  const [adjustRow, setAdjustRow] = useState<InventoryRow | null>(null);
  const [delta, setDelta] = useState("0");
  const [reason, setReason] = useState("restock");
  const [note, setNote] = useState("");
  const [adjusting, setAdjusting] = useState(false);
  const [adjustError, setAdjustError] = useState("");

  const [thresholdRow, setThresholdRow] = useState<InventoryRow | null>(null);
  const [thresholdValue, setThresholdValue] = useState("5");
  const [savingThreshold, setSavingThreshold] = useState(false);

  const openAdjust = (row: InventoryRow) => {
    setAdjustRow(row);
    setDelta("0");
    setReason("restock");
    setNote("");
    setAdjustError("");
  };

  const submitAdjust = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!adjustRow || adjusting) return;
    const value = Number(delta);
    if (!Number.isFinite(value) || Math.round(value) === 0) {
      setAdjustError("Enter a non-zero quantity (positive to add, negative to remove).");
      return;
    }
    const step = Math.round(value);
    if (adjustRow.available + step < 0) {
      setAdjustError(`Cannot reduce below zero. Current available stock is ${adjustRow.available}.`);
      return;
    }
    setAdjustError("");
    setAdjusting(true);
    try {
      await adjustStock({ token, inventoryId: adjustRow._id as Id<"inventory">, delta: step, reason, note: note.trim() || undefined });
      toast.success(`Stock updated · ${adjustRow.productName} (${adjustRow.size}, ${adjustRow.colour}) is now ${adjustRow.available + step}`);
      setAdjustRow(null);
    } catch (error) {
      setAdjustError(getErrorMessage(error, "Could not adjust stock."));
    } finally {
      setAdjusting(false);
    }
  };

  const openThreshold = (row: InventoryRow) => {
    setThresholdRow(row);
    setThresholdValue(String(row.lowStockThreshold));
  };

  const submitThreshold = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!thresholdRow || savingThreshold) return;
    const value = Math.round(Number(thresholdValue));
    if (!Number.isFinite(value) || value < 0) {
      toast.error("Enter a valid threshold (0 or more).");
      return;
    }
    setSavingThreshold(true);
    try {
      await setThreshold({ token, inventoryId: thresholdRow._id as Id<"inventory">, threshold: value });
      toast.success("Low-stock threshold updated");
      setThresholdRow(null);
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not update threshold."));
    } finally {
      setSavingThreshold(false);
    }
  };

  const projected = adjustRow ? adjustRow.available + (Number.isFinite(Number(delta)) ? Math.round(Number(delta)) : 0) : 0;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Stock control"
        title="Inventory"
        description="Monitor available and reserved stock across every variant, record adjustments with an audit trail and control low-stock thresholds."
        actions={<Button asChild variant="outline" size="sm"><Link href="/admin/products"><Boxes className="h-3.5 w-3.5" /> Manage products</Link></Button>}
      />

      {!data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => <div key={index} className="rounded-[1.4rem] border border-border bg-card p-4"><LoadingBlock rows={2} /></div>)}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard label="Total variants" value={data.summary.totalVariants} hint="Tracked inventory rows" icon={<Boxes className="h-5 w-5" />} />
          <StatCard label="In stock" value={data.summary.inStock} hint="Healthy availability" icon={<PackageCheck className="h-5 w-5" />} tone="success" />
          <StatCard label="Low stock" value={data.summary.lowStock} hint="At or below threshold" icon={<AlertTriangle className="h-5 w-5" />} tone={data.summary.lowStock > 0 ? "sunshine" : "default"} />
          <StatCard label="Out of stock" value={data.summary.outOfStock} hint="Needs restocking" icon={<PackageX className="h-5 w-5" />} tone={data.summary.outOfStock > 0 ? "crimson" : "default"} />
          <StatCard label="Available units" value={data.summary.totalUnits} hint={`${data.summary.reservedUnits} reserved in open orders`} icon={<RefreshCw className="h-5 w-5" />} tone="plum" />
        </div>
      )}

      <Panel className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center">
          <SearchInput value={search} onChange={setSearch} placeholder="Search product, SKU, size or colour…" className="sm:max-w-sm sm:flex-1" />
          <div className="flex flex-wrap gap-1.5">
            {([
              ["all", "All"],
              ["in", "In stock"],
              ["low", "Low stock"],
              ["out", "Out of stock"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setStatus(value)}
                className={cn("rounded-full border px-3 py-1.5 text-[11px] font-bold transition", status === value ? "border-plum bg-plum text-cream" : "border-border bg-card text-muted hover:text-fg")}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {!data ? (
          <div className="p-5"><LoadingBlock rows={6} /></div>
        ) : data.rows.length === 0 ? (
          <p className="px-5 py-14 text-center text-sm text-muted">No inventory rows match these filters.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead className="border-b border-border text-[10px] uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-3 font-bold">Product / variant</th>
                  <th className="px-3 py-3 font-bold">SKU</th>
                  <th className="px-3 py-3 font-bold">Available</th>
                  <th className="px-3 py-3 font-bold">Reserved</th>
                  <th className="px-3 py-3 font-bold">Threshold</th>
                  <th className="px-3 py-3 font-bold">Status</th>
                  <th className="px-4 py-3 text-right font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.rows.map((row) => (
                  <tr key={row._id} className="transition hover:bg-bg/60">
                    <td className="px-4 py-3">
                      <p className="max-w-64 truncate text-xs font-bold text-fg">{row.productName}</p>
                      <p className="mt-0.5 text-[10px] text-muted">{row.size} · {row.colour}</p>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 font-mono text-[11px] text-muted">{row.sku}</td>
                    <td className="px-3 py-3 text-sm font-extrabold text-fg">{row.available}</td>
                    <td className="px-3 py-3 text-xs text-muted">{row.reserved}</td>
                    <td className="px-3 py-3 text-xs text-muted">{row.lowStockThreshold}</td>
                    <td className="px-3 py-3">
                      <Badge variant={row.status === "in" ? "success" : row.status === "low" ? "sunshine" : "crimson"}>
                        {row.status === "in" ? "In stock" : row.status === "low" ? "Low stock" : "Out of stock"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button type="button" variant="subtle" size="sm" onClick={() => openAdjust(row)}><PencilLine className="h-3.5 w-3.5" /> Adjust</Button>
                        <Button type="button" variant="ghost" size="iconSm" title="Edit low-stock threshold" onClick={() => openThreshold(row)}><SlidersHorizontal className="h-3.5 w-3.5" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel className="overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-border p-5">
          <div>
            <h2 className="flex items-center gap-2 font-display text-xl font-extrabold text-fg"><History className="h-4 w-4 text-plum" /> Recent stock movements</h2>
            <p className="text-xs text-muted">Every reservation, order cancellation and manual adjustment is logged.</p>
          </div>
        </div>
        {history === undefined ? (
          <div className="p-5"><LoadingBlock rows={5} /></div>
        ) : history.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted">No stock adjustments recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-border text-[10px] uppercase tracking-wider text-muted">
                <tr><th className="px-4 py-3 font-bold">When</th><th className="px-3 py-3 font-bold">SKU</th><th className="px-3 py-3 font-bold">Change</th><th className="px-3 py-3 font-bold">Reason</th><th className="px-3 py-3 font-bold">By / Note</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {history.map((entry) => (
                  <tr key={entry._id}>
                    <td className="whitespace-nowrap px-4 py-3 text-[11px] text-muted">{formatDate(entry.createdAt)}</td>
                    <td className="whitespace-nowrap px-3 py-3 font-mono text-[11px] text-fg">{entry.sku}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-xs font-bold">
                      <span className={entry.delta > 0 ? "text-emerald-700" : "text-crimson"}>{entry.delta > 0 ? `+${entry.delta}` : entry.delta}</span>
                      <span className="ml-1.5 font-normal text-muted">{entry.previousAvailable} → {entry.newAvailable}</span>
                    </td>
                    <td className="px-3 py-3 text-xs text-fg">{REASON_LABELS[entry.reason] ?? titleCase(entry.reason)}</td>
                    <td className="px-3 py-3 text-[11px] text-muted">{entry.adminName ? `${entry.adminName} · ` : ""}{entry.note || (entry.orderId ? "Order reservation" : "—")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Modal
        open={Boolean(adjustRow)}
        onOpenChange={(open) => { if (!open && !adjusting) setAdjustRow(null); }}
        title="Adjust available stock"
        description={adjustRow ? `${adjustRow.productName} · ${adjustRow.size} · ${adjustRow.colour} (${adjustRow.sku})` : undefined}
        size="md"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setAdjustRow(null)} disabled={adjusting}>Cancel</Button>
            <Button type="submit" form="adjust-form" variant="plum" loading={adjusting} disabled={adjusting}>Apply adjustment</Button>
          </div>
        }
      >
        {adjustRow ? (
          <form id="adjust-form" onSubmit={submitAdjust} className="space-y-4" noValidate>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-bg p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Available now</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-fg">{adjustRow.available}</p>
              </div>
              <div className="rounded-xl bg-bg p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Reserved</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-fg">{adjustRow.reserved}</p>
              </div>
              <div className={cn("rounded-xl p-3", projected < 0 ? "bg-crimson/10" : "bg-plum/10")}>
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted">After adjustment</p>
                <p className={cn("mt-1 font-display text-2xl font-extrabold", projected < 0 ? "text-crimson" : "text-plum")}>{projected}</p>
              </div>
            </div>
            <Field label="Adjustment quantity" required hint="Positive number adds stock; negative number removes stock.">
              <Input type="number" step="1" value={delta} onChange={(event) => { setDelta(event.target.value); setAdjustError(""); }} />
            </Field>
            <div className="flex flex-wrap gap-2">
              {[1, 5, 10, -1, -5].map((quick) => (
                <Button key={quick} type="button" variant="outline" size="sm" onClick={() => { setDelta(String((Number(delta) || 0) + quick)); setAdjustError(""); }}>
                  {quick > 0 ? `+${quick}` : quick}
                </Button>
              ))}
            </div>
            <Field label="Reason" required>
              <Select value={reason} onChange={(event) => setReason(event.target.value)}>
                {REASONS.map((item) => <option key={item} value={item}>{REASON_LABELS[item] ?? titleCase(item)}</option>)}
              </Select>
            </Field>
            <Field label="Note (optional)" hint="Shown in the stock movement log for future reference.">
              <Textarea value={note} onChange={(event) => setNote(event.target.value)} rows={2} maxLength={200} placeholder="e.g. New batch received from supplier" />
            </Field>
            {adjustError ? <p className="rounded-xl bg-crimson/10 px-3 py-2 text-xs font-semibold text-crimson">{adjustError}</p> : null}
          </form>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(thresholdRow)}
        onOpenChange={(open) => { if (!open && !savingThreshold) setThresholdRow(null); }}
        title="Low-stock threshold"
        description={thresholdRow ? `${thresholdRow.productName} · ${thresholdRow.size} · ${thresholdRow.colour}` : undefined}
        size="sm"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setThresholdRow(null)} disabled={savingThreshold}>Cancel</Button>
            <Button type="submit" form="threshold-form" variant="plum" loading={savingThreshold} disabled={savingThreshold}>Save threshold</Button>
          </div>
        }
      >
        <form id="threshold-form" onSubmit={submitThreshold} className="space-y-4">
          <Field label="Alert when available stock is at or below" required hint="Set 0 to only alert when fully out of stock.">
            <Input type="number" min={0} step="1" value={thresholdValue} onChange={(event) => setThresholdValue(event.target.value)} />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
