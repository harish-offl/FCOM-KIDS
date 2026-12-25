"use client";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAdmin } from "@/components/admin/admin-provider";
import { AdminPageHeader, Badge, Button, Field, Input, LoadingBlock, Modal, Panel, SearchInput, Textarea, cn, getErrorMessage } from "@/components/admin/kit";
import { Select } from "@/components/ui";
import { formatDate, formatINR, ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS, statusBadgeClass, titleCase } from "@/lib/utils";
import { useConvex, useMutation, useQuery } from "convex/react";
import { ArrowRight, Check, CircleDollarSign, ClipboardList, Eye, ExternalLink, MapPin, Package, Phone, RefreshCcw, Save, Truck, UserRound, XCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

type OrderRow = {
  _id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  total: number;
  paymentMethod: "cod" | "upi" | "razorpay";
  paymentStatus: string;
  orderStatus: string;
  createdAt: number;
  shippingCity: string;
  shippingState: string;
};

type OrderDetail = {
  order: {
    _id: string;
    orderNumber: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    shippingAddress: { line1: string; line2?: string; landmark?: string; city: string; state: string; pincode: string };
    subtotal: number;
    discount: number;
    shippingCharge: number;
    total: number;
    couponCode?: string;
    paymentMethod: "cod" | "upi" | "razorpay";
    paymentStatus: string;
    orderStatus: string;
    customerNote?: string;
    adminNote?: string;
    trackingNumber?: string;
    trackingCourier?: string;
    cancelReason?: string;
    stockReserved?: boolean;
    stockRestored?: boolean;
    createdAt: number;
    updatedAt: number;
    confirmedAt?: number;
    packedAt?: number;
    shippedAt?: number;
    deliveredAt?: number;
    cancelledAt?: number;
  };
  items: { _id: string; name: string; sku: string; size: string; colour: string; image?: string; quantity: number; unitPrice: number; lineTotal: number }[];
  paymentTransactions: { _id: string; method: string; status: string; amount: number; provider: string; upiReference?: string; providerOrderId?: string; providerPaymentId?: string; proofUrl: string | null; adminNote?: string; createdAt: number; verifiedAt?: number }[];
  verifications: { _id: string; action: string; note?: string; verifiedByName?: string; createdAt: number }[];
  customer: { _id: string; name: string; email: string; phone: string; totalOrders: number; totalSpent: number; lastOrderAt: number } | null;
};

const TRANSITIONS: Record<string, { next: string; label: string; tone: "plum" | "sunshine" | "success" }[]> = {
  pending: [
    { next: "confirmed", label: "Confirm order", tone: "plum" },
    { next: "cancelled", label: "Cancel order", tone: "sunshine" },
  ],
  confirmed: [
    { next: "processing", label: "Start processing", tone: "plum" },
    { next: "cancelled", label: "Cancel order", tone: "sunshine" },
  ],
  processing: [
    { next: "shipped", label: "Mark as shipped", tone: "plum" },
    { next: "cancelled", label: "Cancel order", tone: "sunshine" },
  ],
  shipped: [{ next: "delivered", label: "Mark as delivered", tone: "success" }],
  delivered: [],
  cancelled: [],
};

export default function AdminOrdersPage() {
  const { token, admin } = useAdmin();
  const convex = useConvex();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");

  const data = useQuery(api.adminOrders.list, {
    token,
    search: search.trim() || undefined,
    status: status === "all" ? undefined : (status as "pending"),
    paymentStatus: paymentStatus === "all" ? undefined : (paymentStatus as "pending"),
  }) as { orders: OrderRow[]; summary: Record<string, number> } | undefined;

  const updateStatus = useMutation(api.adminOrders.updateStatus);
  const updateDetails = useMutation(api.adminOrders.updateDetails);
  const refundOrder = useMutation(api.adminOrders.refund);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detail = useQuery(api.adminOrders.get, selectedId ? { token, orderId: selectedId as Id<"orders"> } : "skip") as OrderDetail | null | undefined;

  const [actionTarget, setActionTarget] = useState<{ next: string; label: string } | null>(null);
  const [actionNote, setActionNote] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingCourier, setTrackingCourier] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState("");

  const [editTrackingNumber, setEditTrackingNumber] = useState("");
  const [editTrackingCourier, setEditTrackingCourier] = useState("");
  const [editAdminNote, setEditAdminNote] = useState("");
  const [detailsLoaded, setDetailsLoaded] = useState<string | null>(null);
  const [savingDetails, setSavingDetails] = useState(false);
  const [refunding, setRefunding] = useState(false);

  const openOrder = (orderId: string) => {
    setSelectedId(orderId);
    setDetailsLoaded(null);
  };

  const detailOrder = detail?.order;
  if (detailOrder && detailsLoaded !== detailOrder._id) {
    setEditTrackingNumber(detailOrder.trackingNumber ?? "");
    setEditTrackingCourier(detailOrder.trackingCourier ?? "");
    setEditAdminNote(detailOrder.adminNote ?? "");
    setDetailsLoaded(detailOrder._id);
  }

  const openAction = (next: string, label: string) => {
    setActionTarget({ next, label });
    setActionNote("");
    setActionError("");
    setTrackingNumber(detailOrder?.trackingNumber ?? "");
    setTrackingCourier(detailOrder?.trackingCourier ?? "");
  };

  const submitAction = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!detailOrder || !actionTarget || actionLoading) return;
    if (actionTarget.next === "cancelled" && actionNote.trim().length < 3) {
      setActionError("Please add a short cancellation reason (visible to the team).");
      return;
    }
    setActionError("");
    setActionLoading(true);
    try {
      await updateStatus({
        token,
        orderId: detailOrder._id as Id<"orders">,
        status: actionTarget.next as "pending",
        note: actionNote.trim() || undefined,
        trackingNumber: actionTarget.next === "shipped" || actionTarget.next === "delivered" ? trackingNumber.trim() || undefined : undefined,
        trackingCourier: actionTarget.next === "shipped" || actionTarget.next === "delivered" ? trackingCourier.trim() || undefined : undefined,
      });
      toast.success(`Order marked as ${titleCase(actionTarget.next)}`);
      setActionTarget(null);
    } catch (error) {
      setActionError(getErrorMessage(error, "Could not update order status."));
    } finally {
      setActionLoading(false);
    }
  };

  const saveDetails = async () => {
    if (!detailOrder || savingDetails) return;
    setSavingDetails(true);
    try {
      await updateDetails({
        token,
        orderId: detailOrder._id as Id<"orders">,
        trackingNumber: editTrackingNumber,
        trackingCourier: editTrackingCourier,
        adminNote: editAdminNote,
      });
      toast.success("Order details saved");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save details."));
    } finally {
      setSavingDetails(false);
    }
  };

  const handleRefund = async () => {
    if (!detailOrder || refunding) return;
    const note = window.prompt("Add a refund note (optional):", "Refund recorded by admin");
    if (note === null) return;
    setRefunding(true);
    try {
      await refundOrder({ token, orderId: detailOrder._id as Id<"orders">, note: note.trim() || undefined });
      toast.success("Order marked as refunded");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not record refund."));
    } finally {
      setRefunding(false);
    }
  };

  const orders = data?.orders ?? [];
  const summary = data?.summary;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Fulfilment"
        title="Orders"
        description="Review new orders, verify payments, update fulfilment status, add tracking and keep customers informed."
        actions={<Button asChild variant="outline" size="sm"><Link href="/admin/payment-verification"><CircleDollarSign className="h-3.5 w-3.5" /> Payment verification</Link></Button>}
      />

      {summary ? (
        <div className="flex flex-wrap gap-2">
          {["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"].map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatus((prev) => (prev === key ? "all" : key))}
              className={cn("inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold transition", status === key ? "border-plum bg-plum text-cream" : "border-border bg-card text-fg hover:border-plum/50")}
            >
              {ORDER_STATUS_LABELS[key] ?? titleCase(key)} <span className={cn("rounded-full px-1.5 py-0.5 text-[10px]", status === key ? "bg-cream/20" : "bg-fg/5 text-muted")}>{summary[key] ?? 0}</span>
            </button>
          ))}
        </div>
      ) : null}

      <Panel className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center">
          <SearchInput value={search} onChange={setSearch} placeholder="Search order number, customer, phone, city…" className="lg:max-w-md lg:flex-1" />
          <div className="flex flex-wrap gap-2">
            <Select value={status} onChange={(event) => setStatus(event.target.value)} className="h-10 w-36 text-xs" aria-label="Filter by order status">
              <option value="all">All statuses</option>
              {["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"].map((value) => <option key={value} value={value}>{ORDER_STATUS_LABELS[value] ?? titleCase(value)}</option>)}
            </Select>
            <Select value={paymentStatus} onChange={(event) => setPaymentStatus(event.target.value)} className="h-10 w-44 text-xs" aria-label="Filter by payment status">
              <option value="all">All payment states</option>
              {["pending", "cod_pending", "awaiting_verification", "paid", "failed", "refunded"].map((value) => <option key={value} value={value}>{PAYMENT_STATUS_LABELS[value] ?? titleCase(value)}</option>)}
            </Select>
          </div>
        </div>

        {!data ? (
          <div className="p-5"><LoadingBlock rows={7} /></div>
        ) : orders.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-fg/5 text-muted"><ClipboardList className="h-6 w-6" /></span>
            <p className="mt-3 font-display text-lg font-extrabold text-fg">No orders found</p>
            <p className="mt-1 text-xs text-muted">Try adjusting the search or filters. New orders will appear here automatically.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="border-b border-border text-[10px] uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-3 font-bold">Order</th>
                  <th className="px-3 py-3 font-bold">Customer</th>
                  <th className="px-3 py-3 font-bold">Total</th>
                  <th className="px-3 py-3 font-bold">Payment</th>
                  <th className="px-3 py-3 font-bold">Fulfilment</th>
                  <th className="px-3 py-3 font-bold">Placed</th>
                  <th className="px-4 py-3 text-right font-bold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {orders.map((order) => (
                  <tr key={order._id} className={cn("transition hover:bg-bg/60", selectedId === order._id && "bg-plum/5")}>
                    <td className="whitespace-nowrap px-4 py-3">
                      <p className="font-mono text-xs font-bold text-fg">{order.orderNumber}</p>
                      <p className="mt-0.5 text-[10px] text-muted">{order.shippingCity}, {order.shippingState}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-xs font-bold text-fg">{order.customerName}</p>
                      <p className="mt-0.5 text-[10px] text-muted">+91 {order.customerPhone}</p>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-xs font-extrabold text-fg">{formatINR(order.total)}</td>
                    <td className="px-3 py-3">
                      <p className="text-[11px] font-semibold text-fg">{PAYMENT_METHOD_LABELS[order.paymentMethod] ?? titleCase(order.paymentMethod)}</p>
                      <span className={cn("mt-1 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold", statusBadgeClass(order.paymentStatus))}>{PAYMENT_STATUS_LABELS[order.paymentStatus] ?? titleCase(order.paymentStatus)}</span>
                    </td>
                    <td className="px-3 py-3">
                      <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold", statusBadgeClass(order.orderStatus))}>{ORDER_STATUS_LABELS[order.orderStatus] ?? titleCase(order.orderStatus)}</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-[11px] text-muted">{formatDate(order.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <Button type="button" variant="outline" size="sm" onClick={() => openOrder(order._id)}><Eye className="h-3.5 w-3.5" /> Manage</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* Order detail modal */}
      <Modal
        open={Boolean(selectedId)}
        onOpenChange={(open) => { if (!open) { setSelectedId(null); setActionTarget(null); } }}
        title={detailOrder ? `Order ${detailOrder.orderNumber}` : "Loading order…"}
        description={detailOrder ? `${formatDate(detailOrder.createdAt)} · ${PAYMENT_METHOD_LABELS[detailOrder.paymentMethod] ?? titleCase(detailOrder.paymentMethod)}` : undefined}
        size="xl"
      >
        {!detail ? (
          <LoadingBlock rows={10} />
        ) : detail === null ? (
          <p className="py-8 text-center text-sm text-muted">Order not found. It may have been deleted.</p>
        ) : detailOrder ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn("rounded-full border px-3 py-1 text-[11px] font-bold", statusBadgeClass(detailOrder.orderStatus))}>{ORDER_STATUS_LABELS[detailOrder.orderStatus] ?? titleCase(detailOrder.orderStatus)}</span>
              <span className={cn("rounded-full border px-3 py-1 text-[11px] font-bold", statusBadgeClass(detailOrder.paymentStatus))}>{PAYMENT_STATUS_LABELS[detailOrder.paymentStatus] ?? titleCase(detailOrder.paymentStatus)}</span>
              {detailOrder.stockReserved ? <Badge variant="outline">Stock reserved</Badge> : null}
              {detailOrder.stockRestored ? <Badge variant="outline">Stock restored</Badge> : null}
              <span className="ml-auto flex flex-wrap gap-2">
                {(TRANSITIONS[detailOrder.orderStatus] ?? []).map((action) => (
                  <Button
                    key={action.next}
                    type="button"
                    size="sm"
                    variant={action.tone === "success" ? "default" : action.tone === "sunshine" ? "sunshine" : "plum"}
                    onClick={() => openAction(action.next, action.label)}
                  >
                    {action.next === "cancelled" ? <XCircle className="h-3.5 w-3.5" /> : action.next === "shipped" ? <Truck className="h-3.5 w-3.5" /> : action.next === "delivered" ? <Check className="h-3.5 w-3.5" /> : <ArrowRight className="h-3.5 w-3.5" />}
                    {action.label}
                  </Button>
                ))}
                {detailOrder.paymentStatus === "paid" && admin.role !== "staff" ? (
                  <Button type="button" size="sm" variant="outline" loading={refunding} onClick={() => void handleRefund()}><RefreshCcw className="h-3.5 w-3.5" /> Record refund</Button>
                ) : null}
              </span>
            </div>

            {actionTarget ? (
              <form onSubmit={submitAction} className="rounded-2xl border border-plum/30 bg-plum/5 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-extrabold text-fg">{actionTarget.label}</h3>
                  <button type="button" onClick={() => setActionTarget(null)} className="text-xs font-bold text-muted hover:text-fg">Cancel</button>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {(actionTarget.next === "shipped" || actionTarget.next === "delivered") ? (
                    <>
                      <Field label="Courier partner">
                        <Input value={trackingCourier} onChange={(event) => setTrackingCourier(event.target.value)} placeholder="e.g. Delhivery, India Post" maxLength={80} />
                      </Field>
                      <Field label="Tracking number">
                        <Input value={trackingNumber} onChange={(event) => setTrackingNumber(event.target.value)} placeholder="Tracking / AWB number" maxLength={80} />
                      </Field>
                    </>
                  ) : null}
                  <Field label={actionTarget.next === "cancelled" ? "Cancellation reason" : "Internal note (optional)"} required={actionTarget.next === "cancelled"} className="sm:col-span-2">
                    <Textarea value={actionNote} onChange={(event) => setActionNote(event.target.value)} rows={2} maxLength={500} placeholder={actionTarget.next === "cancelled" ? "Why is this order being cancelled?" : "Any context for the team…"} />
                  </Field>
                </div>
                {actionError ? <p className="mt-2 text-xs font-semibold text-crimson">{actionError}</p> : null}
                <div className="mt-3 flex justify-end">
                  <Button type="submit" variant={actionTarget.next === "cancelled" ? "crimson" : "plum"} size="sm" loading={actionLoading} disabled={actionLoading}>{actionTarget.label}</Button>
                </div>
              </form>
            ) : null}

            <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="space-y-4">
                <div className="rounded-2xl border border-border p-4">
                  <h3 className="flex items-center gap-2 font-display text-lg font-extrabold text-fg"><Package className="h-4 w-4 text-plum" /> Items ({detail.items.length})</h3>
                  <ul className="mt-3 divide-y divide-border">
                    {detail.items.map((item) => (
                      <li key={item._id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                        <div className="h-14 w-11 shrink-0 overflow-hidden rounded-lg bg-fg/5">{item.image ? <img src={item.image} alt={item.name} className="h-full w-full object-cover" /> : null}</div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-fg">{item.name}</p>
                          <p className="mt-0.5 text-[10px] text-muted">{item.sku} · {item.size} · {item.colour} · Qty {item.quantity}</p>
                        </div>
                        <span className="shrink-0 text-xs font-extrabold text-fg">{formatINR(item.lineTotal)}</span>
                      </li>
                    ))}
                  </ul>
                  <dl className="mt-3 space-y-1.5 border-t border-border pt-3 text-xs">
                    <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="font-semibold text-fg">{formatINR(detailOrder.subtotal)}</dd></div>
                    {detailOrder.discount > 0 ? <div className="flex justify-between text-emerald-700"><dt>Discount {detailOrder.couponCode ? `(${detailOrder.couponCode})` : ""}</dt><dd>− {formatINR(detailOrder.discount)}</dd></div> : null}
                    <div className="flex justify-between"><dt className="text-muted">Shipping</dt><dd className="font-semibold text-fg">{detailOrder.shippingCharge === 0 ? "Free" : formatINR(detailOrder.shippingCharge)}</dd></div>
                    <div className="flex justify-between border-t border-border pt-2"><dt className="font-display text-base font-extrabold text-fg">Total</dt><dd className="font-display text-lg font-extrabold text-fg">{formatINR(detailOrder.total)}</dd></div>
                  </dl>
                </div>

                <div className="rounded-2xl border border-border p-4">
                  <h3 className="flex items-center gap-2 font-display text-lg font-extrabold text-fg"><CircleDollarSign className="h-4 w-4 text-plum" /> Payments &amp; activity</h3>
                  <div className="mt-3 space-y-2">
                    {detail.paymentTransactions.map((tx) => (
                      <div key={tx._id} className="rounded-xl bg-bg p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-fg">{PAYMENT_METHOD_LABELS[tx.method] ?? titleCase(tx.method)} · {formatINR(tx.amount)}</span>
                          <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-bold", statusBadgeClass(tx.status))}>{PAYMENT_STATUS_LABELS[tx.status] ?? titleCase(tx.status)}</span>
                        </div>
                        <div className="mt-1 space-y-0.5 text-[10px] text-muted">
                          {tx.upiReference ? <p>UPI ref: <span className="font-mono font-semibold text-fg">{tx.upiReference}</span></p> : null}
                          {tx.providerOrderId ? <p>Razorpay order: <span className="font-mono">{tx.providerOrderId}</span></p> : null}
                          {tx.providerPaymentId ? <p>Razorpay payment: <span className="font-mono">{tx.providerPaymentId}</span></p> : null}
                          {tx.adminNote ? <p>Note: {tx.adminNote}</p> : null}
                          <p>{formatDate(tx.createdAt)}{tx.verifiedAt ? ` · verified ${formatDate(tx.verifiedAt)}` : ""}</p>
                          {tx.proofUrl ? (
                            <>
                              <a href={tx.proofUrl} target="_blank" rel="noreferrer" className="mt-2 block overflow-hidden rounded-lg border border-border bg-white">
                                <img src={tx.proofUrl} alt="Customer payment proof" loading="lazy" className="max-h-72 w-full object-contain" />
                              </a>
                              <a href={tx.proofUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-plum underline">
                                Open full-size proof <ExternalLink className="h-3 w-3" />
                              </a>
                            </>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                  {detail.verifications.length > 0 ? (
                    <ol className="mt-3 space-y-2 border-t border-border pt-3">
                      {detail.verifications.map((entry) => (
                        <li key={entry._id} className="flex items-start gap-2 text-[11px]">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-plum" />
                          <div>
                            <p className="font-bold text-fg">{titleCase(entry.action)}{entry.verifiedByName ? ` · ${entry.verifiedByName}` : ""}</p>
                            {entry.note ? <p className="text-muted">{entry.note}</p> : null}
                            <p className="text-[10px] text-muted">{formatDate(entry.createdAt)}</p>
                          </div>
                        </li>
                      ))}
                    </ol>
                  ) : null}
                </div>
              </div>

              <div className="space-y-4">
                <div className="rounded-2xl border border-border p-4">
                  <h3 className="flex items-center gap-2 font-display text-lg font-extrabold text-fg"><UserRound className="h-4 w-4 text-plum" /> Customer</h3>
                  <p className="mt-3 text-sm font-bold text-fg">{detailOrder.customerName}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted"><Phone className="h-3 w-3" /> +91 {detailOrder.customerPhone}</p>
                  <p className="mt-0.5 text-xs text-muted">{detailOrder.customerEmail}</p>
                  {detail.customer ? (
                    <p className="mt-2 rounded-lg bg-bg px-2.5 py-2 text-[11px] text-muted">{detail.customer.totalOrders} orders · {formatINR(detail.customer.totalSpent)} lifetime</p>
                  ) : null}
                  <div className="mt-3 border-t border-border pt-3 text-xs">
                    <p className="flex items-center gap-1.5 font-bold text-fg"><MapPin className="h-3.5 w-3.5 text-plum" /> Shipping address</p>
                    <p className="mt-1 leading-relaxed text-muted">
                      {detailOrder.shippingAddress.line1}
                      {detailOrder.shippingAddress.line2 ? <><br />{detailOrder.shippingAddress.line2}</> : null}
                      {detailOrder.shippingAddress.landmark ? <><br />Landmark: {detailOrder.shippingAddress.landmark}</> : null}
                      <br />{detailOrder.shippingAddress.city}, {detailOrder.shippingAddress.state} — {detailOrder.shippingAddress.pincode}
                    </p>
                  </div>
                  {detailOrder.customerNote ? <p className="mt-3 rounded-lg bg-sunshine/15 p-2.5 text-[11px] text-fg"><span className="font-bold">Customer note: </span>{detailOrder.customerNote}</p> : null}
                  {detailOrder.cancelReason ? <p className="mt-3 rounded-lg bg-crimson/10 p-2.5 text-[11px] text-crimson"><span className="font-bold">Cancellation: </span>{detailOrder.cancelReason}</p> : null}
                </div>

                <div className="rounded-2xl border border-border p-4">
                  <h3 className="font-display text-lg font-extrabold text-fg">Tracking &amp; internal notes</h3>
                  <div className="mt-3 space-y-3">
                    <Field label="Courier partner"><Input value={editTrackingCourier} onChange={(event) => setEditTrackingCourier(event.target.value)} placeholder="e.g. Delhivery" maxLength={80} /></Field>
                    <Field label="Tracking number"><Input value={editTrackingNumber} onChange={(event) => setEditTrackingNumber(event.target.value)} placeholder="AWB / tracking ID" maxLength={80} /></Field>
                    <Field label="Internal admin note"><Textarea value={editAdminNote} onChange={(event) => setEditAdminNote(event.target.value)} rows={3} maxLength={1500} placeholder="Only visible to the team…" /></Field>
                    <Button type="button" variant="plum" size="sm" className="w-full" loading={savingDetails} disabled={savingDetails} onClick={() => void saveDetails()}><Save className="h-3.5 w-3.5" /> Save details</Button>
                  </div>
                </div>

                <div className="rounded-2xl bg-bg p-4 text-[11px] text-muted">
                  <p className="font-bold uppercase tracking-wider text-muted">Timeline</p>
                  <div className="mt-2 space-y-1">
                    <p>Placed: {formatDate(detailOrder.createdAt)}</p>
                    {detailOrder.confirmedAt ? <p>Confirmed: {formatDate(detailOrder.confirmedAt)}</p> : null}
                    {detailOrder.packedAt ? <p>Packed: {formatDate(detailOrder.packedAt)}</p> : null}
                    {detailOrder.shippedAt ? <p>Shipped: {formatDate(detailOrder.shippedAt)}</p> : null}
                    {detailOrder.deliveredAt ? <p>Delivered: {formatDate(detailOrder.deliveredAt)}</p> : null}
                    {detailOrder.cancelledAt ? <p>Cancelled: {formatDate(detailOrder.cancelledAt)}</p> : null}
                    <p>Last updated: {formatDate(detailOrder.updatedAt)}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
