"use client";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAdmin } from "@/components/admin/admin-provider";
import { AdminPageHeader, Badge, Button, Field, LoadingBlock, Modal, Panel, SearchInput, StatCard, Textarea, cn, getErrorMessage } from "@/components/admin/kit";
import { Select } from "@/components/ui";
import { formatDate, formatINR, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS, statusBadgeClass, titleCase } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import { AlertTriangle, CheckCircle2, ExternalLink, ReceiptText, ShieldCheck, Smartphone, XCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

type TxRow = {
  _id: string;
  orderId: string;
  orderNumber: string;
  amount: number;
  method: string;
  status: "pending" | "awaiting_verification" | "verified" | "failed" | "refunded";
  provider: string;
  upiReference?: string;
  proofStorageId?: string;
  proofUrl: string | null;
  providerOrderId?: string;
  providerPaymentId?: string;
  adminNote?: string;
  createdAt: number;
  updatedAt: number;
  verifiedAt?: number;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  orderStatus: string;
  orderPaymentStatus: string;
  orderTotal: number;
};

export default function AdminPaymentVerificationPage() {
  const { token, admin } = useAdmin();
  const [status, setStatus] = useState("awaiting_verification");
  const [search, setSearch] = useState("");
  const data = useQuery(api.adminPayments.list, {
    token,
    status: status as "all",
    search: search.trim() || undefined,
  }) as { rows: TxRow[]; summary: Record<string, number> } | undefined;
  const verifyUpi = useMutation(api.adminPayments.verifyUpi);

  const [selected, setSelected] = useState<TxRow | null>(null);
  const [decision, setDecision] = useState<"approve" | "reject">("approve");
  const [note, setNote] = useState("");
  const [cancelOrder, setCancelOrder] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const canVerify = admin.role !== "staff";
  const rows = data?.rows ?? [];

  const openReview = (tx: TxRow) => {
    setSelected(tx);
    setDecision("approve");
    setNote("");
    setCancelOrder(false);
    setError("");
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected || submitting) return;
    if (decision === "approve" && selected.orderStatus === "cancelled") {
      setError("This order is cancelled. Do not approve payment — reject it or contact the customer.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      await verifyUpi({
        token,
        transactionId: selected._id as Id<"paymentTransactions">,
        decision,
        note: note.trim() || undefined,
        cancelOrder: decision === "reject" ? cancelOrder : undefined,
      });
      toast.success(decision === "approve" ? "UPI payment verified — order marked paid." : "Payment rejected.");
      setSelected(null);
    } catch (err) {
      setError(getErrorMessage(err, "Could not complete verification."));
    } finally {
      setSubmitting(false);
    }
  };

  const awaitingCount = data?.summary.awaiting_verification ?? 0;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Manual payments"
        title="Payment verification"
        description="Review UPI payments submitted by customers, check the reference and proof, then approve or reject them. Razorpay payments are verified automatically."
        actions={<Button asChild variant="outline" size="sm"><Link href="/admin/payment-settings"><Smartphone className="h-3.5 w-3.5" /> Payment settings</Link></Button>}
      />

      {data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard label="Awaiting verification" value={awaitingCount} hint="Needs action from your team" icon={<ShieldCheck className="h-5 w-5" />} tone={awaitingCount > 0 ? "crimson" : "success"} />
          <StatCard label="Verified" value={data.summary.verified ?? 0} hint="Confirmed payments" icon={<CheckCircle2 className="h-5 w-5" />} tone="success" />
          <StatCard label="Pending" value={data.summary.pending ?? 0} hint="Razorpay / COD before confirmation" icon={<ReceiptText className="h-5 w-5" />} />
          <StatCard label="Failed / rejected" value={data.summary.failed ?? 0} hint="Could not be verified" icon={<XCircle className="h-5 w-5" />} tone={data.summary.failed ? "crimson" : "default"} />
          <StatCard label="All transactions" value={data.summary.total ?? 0} hint="Across all payment methods" icon={<ReceiptText className="h-5 w-5" />} tone="plum" />
        </div>
      ) : null}

      {awaitingCount > 0 && canVerify ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-sunshine/50 bg-sunshine/12 p-4">
          <AlertTriangle className="h-5 w-5 shrink-0 text-espresso" />
          <p className="flex-1 text-xs font-semibold text-fg">{awaitingCount} UPI payment{awaitingCount === 1 ? "" : "s"} waiting for verification. Review the reference and proof carefully before approving.</p>
          <Button type="button" variant="sunshine" size="sm" onClick={() => setStatus("awaiting_verification")}>Review now</Button>
        </div>
      ) : null}

      {!canVerify ? (
        <div className="rounded-2xl border border-border bg-card p-4 text-xs text-muted">Staff accounts can view payment records but only owners and admins can approve or reject UPI payments.</div>
      ) : null}

      <Panel className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center">
          <SearchInput value={search} onChange={setSearch} placeholder="Search order, UPI ref, Razorpay ID, customer…" className="sm:max-w-md sm:flex-1" />
          <Select value={status} onChange={(event) => setStatus(event.target.value)} className="h-10 w-52 text-xs" aria-label="Filter transactions">
            <option value="awaiting_verification">Awaiting verification</option>
            <option value="all">All transactions</option>
            <option value="pending">Pending</option>
            <option value="verified">Verified</option>
            <option value="failed">Failed / rejected</option>
            <option value="refunded">Refunded</option>
          </Select>
        </div>

        {!data ? (
          <div className="p-5"><LoadingBlock rows={6} /></div>
        ) : rows.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600/10 text-emerald-700"><ShieldCheck className="h-6 w-6" /></span>
            <p className="mt-3 font-display text-lg font-extrabold text-fg">{status === "awaiting_verification" ? "Nothing to verify right now" : "No transactions found"}</p>
            <p className="mt-1 text-xs text-muted">{status === "awaiting_verification" ? "All UPI payments have been reviewed. Nice work!" : "Try another filter or clear the search."}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left text-sm">
              <thead className="border-b border-border text-[10px] uppercase tracking-wider text-muted">
                <tr><th className="px-4 py-3 font-bold">Order</th><th className="px-3 py-3 font-bold">Customer</th><th className="px-3 py-3 font-bold">Method</th><th className="px-3 py-3 font-bold">Amount</th><th className="px-3 py-3 font-bold">Reference / Proof</th><th className="px-3 py-3 font-bold">Status</th><th className="px-3 py-3 font-bold">Submitted</th><th className="px-4 py-3 text-right font-bold">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((tx) => (
                  <tr key={tx._id} className="align-top transition hover:bg-bg/60">
                    <td className="whitespace-nowrap px-4 py-3">
                      <p className="font-mono text-xs font-bold text-fg">{tx.orderNumber}</p>
                      <span className={cn("mt-1 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold", statusBadgeClass(tx.orderStatus))}>{titleCase(tx.orderStatus)}</span>
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-xs font-bold text-fg">{tx.customerName}</p>
                      <p className="mt-0.5 text-[10px] text-muted">+91 {tx.customerPhone}</p>
                      <p className="text-[10px] text-muted">{tx.customerEmail}</p>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-xs font-semibold text-fg">{PAYMENT_METHOD_LABELS[tx.method] ?? titleCase(tx.method)}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-xs font-extrabold text-fg">{formatINR(tx.amount)}</td>
                    <td className="px-3 py-3">
                      {tx.upiReference ? <p className="font-mono text-[11px] font-semibold text-fg">{tx.upiReference}</p> : null}
                      {tx.providerPaymentId ? <p className="font-mono text-[10px] text-muted">pay: {tx.providerPaymentId}</p> : null}
                      {tx.providerOrderId ? <p className="font-mono text-[10px] text-muted">ord: {tx.providerOrderId}</p> : null}
                      {!tx.upiReference && !tx.providerPaymentId && !tx.providerOrderId ? <span className="text-xs text-muted">—</span> : null}
                      {tx.proofUrl ? (
                        <div className="mt-2 space-y-1">
                          <a href={tx.proofUrl} target="_blank" rel="noreferrer" title="Open full-size payment proof" className="block w-28 overflow-hidden rounded-lg border border-border bg-white">
                            <img src={tx.proofUrl} alt="Customer payment proof" loading="lazy" className="h-20 w-full object-contain" />
                          </a>
                          <a href={tx.proofUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[10px] font-bold text-plum underline">
                            View full proof <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        </div>
                      ) : <p className="mt-1 text-[10px] text-muted">No proof attached</p>}
                    </td>
                    <td className="px-3 py-3">
                      <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold", statusBadgeClass(tx.status))}>{PAYMENT_STATUS_LABELS[tx.status] ?? titleCase(tx.status)}</span>
                      {tx.adminNote ? <p className="mt-1 max-w-40 text-[10px] leading-snug text-muted">{tx.adminNote}</p> : null}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-[11px] text-muted">{formatDate(tx.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      {tx.status === "awaiting_verification" && canVerify ? (
                        <Button type="button" variant="plum" size="sm" onClick={() => openReview(tx)}>Review payment</Button>
                      ) : (
                        <span className="text-[11px] text-muted">{tx.verifiedAt ? formatDate(tx.verifiedAt, false) : "—"}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Modal
        open={Boolean(selected)}
        onOpenChange={(open) => { if (!open && !submitting) setSelected(null); }}
        title={selected ? `Review payment · ${selected.orderNumber}` : "Review payment"}
        description={selected ? `${selected.customerName} · ${formatINR(selected.amount)} · ${PAYMENT_METHOD_LABELS[selected.method] ?? titleCase(selected.method)}` : undefined}
        size="lg"
        footer={
          selected ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setSelected(null)} disabled={submitting}>Close</Button>
              <Button type="submit" form="verify-form" variant={decision === "approve" ? "plum" : "crimson"} loading={submitting} disabled={submitting}>
                {decision === "approve" ? "Approve & mark paid" : "Reject payment"}
              </Button>
            </div>
          ) : null
        }
      >
        {selected ? (
          <form id="verify-form" onSubmit={submit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-bg p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Amount to verify</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-fg">{formatINR(selected.amount)}</p>
                <p className="mt-0.5 text-[11px] text-muted">Order total {formatINR(selected.orderTotal)}</p>
              </div>
              <div className="rounded-xl bg-bg p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted">UPI reference (UTR)</p>
                <p className="mt-1 break-all font-mono text-sm font-bold text-fg">{selected.upiReference || "—"}</p>
                <p className="mt-0.5 text-[11px] text-muted">Submitted {formatDate(selected.createdAt)}</p>
              </div>
            </div>
            <div className="rounded-xl border border-border p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Customer</p>
              <p className="mt-1 text-sm font-bold text-fg">{selected.customerName}</p>
              <p className="text-xs text-muted">+91 {selected.customerPhone} · {selected.customerEmail}</p>
              <p className="mt-1 text-[11px] text-muted">Order status: <span className="font-semibold text-fg">{titleCase(selected.orderStatus)}</span> · Payment: <span className="font-semibold text-fg">{PAYMENT_STATUS_LABELS[selected.orderPaymentStatus] ?? titleCase(selected.orderPaymentStatus)}</span></p>
            </div>
            {selected.proofUrl ? (
              <div className="rounded-xl border border-border p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Payment proof</p>
                <a href={selected.proofUrl} target="_blank" rel="noreferrer" className="mt-2 block overflow-hidden rounded-lg border border-border bg-bg">
                  <img src={selected.proofUrl} alt="Customer payment proof" className="max-h-72 w-full object-contain" />
                </a>
                <a href={selected.proofUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-plum underline">Open in new tab <ExternalLink className="h-3 w-3" /></a>
              </div>
            ) : (
              <p className="rounded-xl bg-bg p-3 text-xs text-muted">Customer did not attach a payment screenshot. Verify the UTR in your store UPI app before approving.</p>
            )}
            {selected.orderStatus === "cancelled" && decision === "approve" ? (
              <p className="rounded-xl bg-crimson/10 p-3 text-xs font-semibold text-crimson">This order was already cancelled. You cannot approve payment on a cancelled order — reject it or contact the customer about a refund.</p>
            ) : null}
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Decision</p>
              <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                <button type="button" onClick={() => { setDecision("approve"); setError(""); }} className={cn("flex items-center gap-3 rounded-xl border p-3 text-left transition", decision === "approve" ? "border-plum bg-plum/8" : "border-border hover:border-plum/50")}>
                  <CheckCircle2 className={cn("h-5 w-5 shrink-0", decision === "approve" ? "text-plum" : "text-muted")} />
                  <span><span className="block text-xs font-bold text-fg">Approve payment</span><span className="block text-[10px] text-muted">Marks transaction verified &amp; order paid</span></span>
                </button>
                <button type="button" onClick={() => { setDecision("reject"); setError(""); }} className={cn("flex items-center gap-3 rounded-xl border p-3 text-left transition", decision === "reject" ? "border-crimson bg-crimson/8" : "border-border hover:border-crimson/50")}>
                  <XCircle className={cn("h-5 w-5 shrink-0", decision === "reject" ? "text-crimson" : "text-muted")} />
                  <span><span className="block text-xs font-bold text-fg">Reject payment</span><span className="block text-[10px] text-muted">Marks transaction failed</span></span>
                </button>
              </div>
            </div>
            {decision === "reject" ? (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-bg p-3 text-xs text-fg">
                <input type="checkbox" checked={cancelOrder} onChange={(event) => setCancelOrder(event.target.checked)} className="mt-0.5 h-4 w-4 accent-crimson" />
                <span><span className="font-bold">Also cancel this order</span><span className="mt-0.5 block text-[11px] leading-snug text-muted">Restores reserved stock. Not allowed for shipped or delivered orders.</span></span>
              </label>
            ) : null}
            <Field label={decision === "approve" ? "Verification note (optional)" : "Rejection reason (optional)"} hint="Stored on the transaction and customer-visible order timeline.">
              <Textarea value={note} onChange={(event) => setNote(event.target.value)} rows={2} maxLength={500} placeholder={decision === "approve" ? "e.g. UTR matched in store UPI statement" : "e.g. UTR not found in UPI statement"} />
            </Field>
            {error ? <p className="rounded-xl bg-crimson/10 px-3 py-2 text-xs font-semibold text-crimson">{error}</p> : null}
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
