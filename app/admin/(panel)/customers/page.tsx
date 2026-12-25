"use client";

import { api } from "@/convex/_generated/api";
import { useAdmin } from "@/components/admin/admin-provider";
import { AdminPageHeader, Badge, Button, ErrorBlock, LoadingBlock, Modal, Panel, SearchInput, StatCard, getErrorMessage } from "@/components/admin/kit";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS, formatDate, formatINR, titleCase } from "@/lib/utils";
import { useQuery } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import { CalendarClock, ChevronRight, Mail, MapPin, Phone, ShoppingBag, UserRound, Users } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

type CustomerRow = {
  _id: Id<"customers">;
  name: string;
  email: string;
  phone: string;
  city?: string;
  state?: string;
  totalOrders: number;
  totalSpent: number;
  lastOrderAt: number;
  createdAt: number;
};

type CustomerDetail = {
  customer: {
    _id: Id<"customers">;
    name: string;
    email: string;
    phone: string;
    address?: { line1?: string; line2?: string; city?: string; state?: string; pincode?: string; country?: string };
    totalOrders: number;
    totalSpent: number;
    lastOrderAt: number;
    createdAt: number;
  };
  orders: {
    order: {
      _id: Id<"orders">;
      orderNumber: string;
      orderStatus: string;
      paymentStatus: string;
      paymentMethod: string;
      total: number;
      createdAt: number;
    };
    items: { _id: string; name: string; size: string; colour: string; quantity: number; lineTotal: number }[];
  }[];
};

export default function AdminCustomersPage() {
  const { token } = useAdmin();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<Id<"customers"> | null>(null);
  const customers = useQuery(api.adminCustomers.list, { token, search: search.trim() || undefined }) as CustomerRow[] | undefined;
  const detail = useQuery(api.adminCustomers.get, selectedId ? { token, customerId: selectedId } : "skip") as CustomerDetail | null | undefined;

  const summary = useMemo(() => {
    const rows = customers ?? [];
    const spent = rows.reduce((sum, c) => sum + c.totalSpent, 0);
    const repeat = rows.filter((c) => c.totalOrders > 1).length;
    return { total: rows.length, spent, repeat };
  }, [customers]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="People"
        title="Customers"
        description="Everyone who has placed an order with FCOM. Open a profile to see lifetime value and order history."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Customers" value={String(summary.total)} hint="Matching your current search" icon={<Users className="h-4 w-4" />} />
        <StatCard label="Lifetime value" value={formatINR(summary.spent)} hint="Total spent by matching customers" icon={<ShoppingBag className="h-4 w-4" />} />
        <StatCard label="Repeat buyers" value={String(summary.repeat)} hint="2 or more orders placed" icon={<UserRound className="h-4 w-4" />} />
      </div>

      <Panel className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchInput value={search} onChange={setSearch} placeholder="Search name, email, phone or city…" className="w-full sm:max-w-sm" />
          <p className="text-xs text-muted">{customers ? `${customers.length} customer${customers.length === 1 ? "" : "s"}` : "Loading…"}</p>
        </div>

        <div className="mt-4">
          {customers === undefined ? (
            <LoadingBlock rows={6} />
          ) : customers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted">
              {search.trim() ? "No customers match that search." : "No customers yet. They are created automatically at checkout."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted">
                    <th className="px-3 py-2.5 font-bold">Customer</th>
                    <th className="px-3 py-2.5 font-bold">Contact</th>
                    <th className="px-3 py-2.5 font-bold">City</th>
                    <th className="px-3 py-2.5 text-right font-bold">Orders</th>
                    <th className="px-3 py-2.5 text-right font-bold">Total spent</th>
                    <th className="px-3 py-2.5 font-bold">Last order</th>
                    <th className="px-3 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {customers.map((customer) => (
                    <tr key={customer._id} className="border-b border-border/70 last:border-0 hover:bg-bg/60">
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-plum/12 text-xs font-extrabold text-plum">
                            {customer.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "C"}
                          </span>
                          <div>
                            <p className="font-bold text-fg">{customer.name}</p>
                            <p className="text-[11px] text-muted">Joined {formatDate(customer.createdAt)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <p className="text-xs text-fg">{customer.email}</p>
                        <p className="text-[11px] text-muted">{customer.phone}</p>
                      </td>
                      <td className="px-3 py-3 text-xs text-muted">{[customer.city, customer.state].filter(Boolean).join(", ") || "—"}</td>
                      <td className="px-3 py-3 text-right text-xs font-bold text-fg">{customer.totalOrders}</td>
                      <td className="px-3 py-3 text-right text-xs font-bold text-fg">{formatINR(customer.totalSpent)}</td>
                      <td className="px-3 py-3 text-xs text-muted">{customer.lastOrderAt ? formatDate(customer.lastOrderAt) : "—"}</td>
                      <td className="px-3 py-3 text-right">
                        <Button type="button" variant="outline" size="sm" onClick={() => setSelectedId(customer._id)}>
                          View <ChevronRight className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Panel>

      <Modal
        open={selectedId != null}
        onOpenChange={() => setSelectedId(null)}
        title={detail?.customer.name ?? "Customer profile"}
        description={detail?.customer.email}
        size="lg"
      >
        {detail === undefined ? (
          <LoadingBlock rows={6} />
        ) : detail === null ? (
          <ErrorBlock message="Customer not found." onRetry={() => setSelectedId(null)} />
        ) : (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-border bg-bg/50 p-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Orders</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-fg">{detail.customer.totalOrders}</p>
              </div>
              <div className="rounded-2xl border border-border bg-bg/50 p-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Total spent</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-fg">{formatINR(detail.customer.totalSpent)}</p>
              </div>
              <div className="rounded-2xl border border-border bg-bg/50 p-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Last order</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-fg">{detail.customer.lastOrderAt ? formatDate(detail.customer.lastOrderAt) : "—"}</p>
              </div>
            </div>

            <div className="grid gap-3 rounded-2xl border border-border p-4 text-xs sm:grid-cols-2">
              <p className="flex items-start gap-2 text-muted"><Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-plum" /> <span className="break-all text-fg">{detail.customer.email}</span></p>
              <p className="flex items-start gap-2 text-muted"><Phone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-plum" /> <span className="text-fg">{detail.customer.phone}</span></p>
              <p className="flex items-start gap-2 text-muted sm:col-span-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-plum" />
                <span className="text-fg">
                  {detail.customer.address
                    ? [detail.customer.address.line1, detail.customer.address.line2, detail.customer.address.city, detail.customer.address.state, detail.customer.address.pincode].filter(Boolean).join(", ")
                    : "No address saved"}
                </span>
              </p>
              <p className="flex items-center gap-2 text-muted"><CalendarClock className="h-3.5 w-3.5 shrink-0 text-plum" /> Joined {formatDate(detail.customer.createdAt)}</p>
            </div>

            <div>
              <h3 className="mb-2 text-sm font-extrabold text-fg">Order history ({detail.orders.length})</h3>
              {detail.orders.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-border p-5 text-center text-xs text-muted">No orders recorded for this customer yet.</p>
              ) : (
                <div className="space-y-3">
                  {detail.orders.map(({ order, items }) => (
                    <div key={order._id} className="rounded-2xl border border-border p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <Link href={`/admin/orders?search=${encodeURIComponent(order.orderNumber)}`} className="font-mono text-xs font-extrabold text-plum underline-offset-2 hover:underline">
                            {order.orderNumber}
                          </Link>
                          <p className="text-[11px] text-muted">{formatDate(order.createdAt)} · {titleCase(order.paymentMethod)}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge className="bg-bg text-fg">{ORDER_STATUS_LABELS[order.orderStatus] ?? titleCase(order.orderStatus)}</Badge>
                          <Badge className="bg-bg text-fg">{PAYMENT_STATUS_LABELS[order.paymentStatus] ?? titleCase(order.paymentStatus)}</Badge>
                          <span className="ml-1 text-xs font-extrabold text-fg">{formatINR(order.total)}</span>
                        </div>
                      </div>
                      <ul className="mt-2 space-y-1 text-[11px] text-muted">
                        {items.map((item) => (
                          <li key={item._id}>{item.quantity} × {item.name} <span className="text-muted/80">({item.size} / {item.colour})</span> — {formatINR(item.lineTotal)}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
