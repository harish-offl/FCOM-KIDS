"use client";

import { api } from "@/convex/_generated/api";
import { useAdmin } from "@/components/admin/admin-provider";
import { AdminPageHeader, Badge, Button, LoadingBlock, Panel, StatCard, cn } from "@/components/admin/kit";
import { formatDate, formatINR, statusBadgeClass, titleCase } from "@/lib/utils";
import { useQuery } from "convex/react";
import { AlertTriangle, ArrowRight, Boxes, IndianRupee, MessageSquare, Package, ReceiptText, ShoppingBag, Star, TrendingUp, Users } from "lucide-react";
import Link from "next/link";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Overview = {
  kpis: {
    revenue: number;
    paidRevenue: number;
    totalOrders: number;
    pendingOrders: number;
    totalProducts: number;
    publishedProducts: number;
    totalCustomers: number;
    lowStockCount: number;
    outOfStockCount: number;
    unreadMessages: number;
    pendingReviews: number;
    pendingPayments: number;
    awaitingVerification: number;
  };
  statusCounts: Record<string, number>;
  paymentCounts: Record<string, number>;
  revenueSeries: { date: string; label: string; revenue: number; orders: number }[];
  topProducts: { name: string; sku: string; quantity: number; revenue: number }[];
  recentOrders: { _id: string; orderNumber: string; customerName: string; total: number; orderStatus: string; paymentStatus: string; paymentMethod: string; createdAt: number }[];
  recentCustomers: { _id: string; name: string; email: string; phone: string; totalOrders: number; totalSpent: number; lastOrderAt: number }[];
  lowStockAlerts: { _id: string; productId: string; productName: string; sku: string; size: string; colour: string; available: number; lowStockThreshold: number }[];
};

export default function AdminOverviewPage() {
  const { token, admin } = useAdmin();
  const data = useQuery(api.adminDashboard.overview, { token }) as Overview | undefined;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow={`Hello, ${admin.name.split(/\s+/)[0]}`}
        title="Store overview"
        description="A live snapshot of orders, revenue, inventory and customer love — everything you need to start the day."
        actions={
          <>
            <Button asChild variant="outline" size="sm"><Link href="/admin/orders">Manage orders <ArrowRight className="h-3.5 w-3.5" /></Link></Button>
            <Button asChild variant="plum" size="sm"><Link href="/admin/products">Add product</Link></Button>
          </>
        }
      />

      {!data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="rounded-[1.4rem] border border-border bg-card p-4"><LoadingBlock rows={2} /></div>
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total revenue" value={formatINR(data.kpis.revenue)} hint={`${formatINR(data.kpis.paidRevenue)} confirmed as paid`} icon={<IndianRupee className="h-5 w-5" />} tone="success" />
            <StatCard label="Orders" value={data.kpis.totalOrders} hint={`${data.kpis.pendingOrders} waiting to be confirmed`} icon={<ShoppingBag className="h-5 w-5" />} tone="plum" />
            <StatCard label="Customers" value={data.kpis.totalCustomers} hint="Unique shoppers so far" icon={<Users className="h-5 w-5" />} tone="sunshine" />
            <StatCard label="Products live" value={data.kpis.publishedProducts} hint={`${data.kpis.totalProducts} total in catalogue`} icon={<Package className="h-5 w-5" />} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Awaiting verification" value={data.kpis.awaitingVerification} hint="UPI payments to review" icon={<ReceiptText className="h-5 w-5" />} tone={data.kpis.awaitingVerification > 0 ? "crimson" : "default"} />
            <StatCard label="Low stock variants" value={data.kpis.lowStockCount} hint={`${data.kpis.outOfStockCount} out of stock`} icon={<Boxes className="h-5 w-5" />} tone={data.kpis.lowStockCount > 0 ? "crimson" : "default"} />
            <StatCard label="Pending reviews" value={data.kpis.pendingReviews} hint="Waiting for moderation" icon={<Star className="h-5 w-5" />} tone={data.kpis.pendingReviews > 0 ? "sunshine" : "default"} />
            <StatCard label="Unread messages" value={data.kpis.unreadMessages} hint="Customer enquiries" icon={<MessageSquare className="h-5 w-5" />} tone={data.kpis.unreadMessages > 0 ? "plum" : "default"} />
          </div>

          <div className="grid gap-5 xl:grid-cols-[1.5fr_0.5fr]">
            <Panel className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-fg">Revenue · last 14 days</h2>
                  <p className="text-xs text-muted">Order value excluding cancelled orders</p>
                </div>
                <Badge variant="success"><TrendingUp className="h-3 w-3" /> {formatINR(data.kpis.revenue)} total</Badge>
              </div>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.revenueSeries} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="fcomRevenueFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#8E2676" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#8E2676" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(120,100,100,0.18)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                    <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={58} tickFormatter={(value: number) => `₹${Math.round(value / 1000)}k`} />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, border: "1px solid rgba(120,100,100,0.25)", fontSize: 12 }}
                      formatter={(value, name) => [name === "revenue" ? formatINR(Number(value ?? 0)) : Number(value ?? 0), name === "revenue" ? "Revenue" : "Orders"]}
                      labelFormatter={(label) => `Day: ${String(label)}`}
                    />
                    <Area type="monotone" dataKey="revenue" stroke="#8E2676" strokeWidth={2.5} fill="url(#fcomRevenueFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            <Panel className="p-5">
              <h2 className="font-display text-xl font-extrabold text-fg">Order pipeline</h2>
              <p className="text-xs text-muted">Live status counts</p>
              <div className="mt-4 space-y-3">
                {["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"].map((status) => {
                  const count = data.statusCounts[status] ?? 0;
                  const total = Math.max(1, data.kpis.totalOrders);
                  const pct = Math.round((count / total) * 100);
                  return (
                    <div key={status}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-fg">{titleCase(status)}</span>
                        <span className="font-bold text-muted">{count}</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-fg/5">
                        <div className={cn("h-full rounded-full", status === "delivered" ? "bg-emerald-500" : status === "cancelled" ? "bg-crimson" : status === "pending" ? "bg-sunshine" : "bg-plum")} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-5 rounded-xl bg-bg p-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Payment mix</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {Object.entries(data.paymentCounts).map(([key, value]) => (
                    <span key={key} className={cn("rounded-full border px-2 py-0.5 text-[10px] font-bold", statusBadgeClass(key))}>{titleCase(key)}: {value}</span>
                  ))}
                </div>
              </div>
            </Panel>
          </div>

          <div className="grid gap-5 xl:grid-cols-[1.4fr_0.6fr]">
            <Panel className="overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b border-border p-5">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-fg">Recent orders</h2>
                  <p className="text-xs text-muted">Latest activity from your storefront</p>
                </div>
                <Button asChild variant="ghost" size="sm"><Link href="/admin/orders">View all <ArrowRight className="h-3.5 w-3.5" /></Link></Button>
              </div>
              {data.recentOrders.length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-muted">No orders yet. They’ll appear here as soon as customers checkout.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border text-[10px] uppercase tracking-wider text-muted">
                      <tr><th className="px-5 py-3 font-bold">Order</th><th className="px-3 py-3 font-bold">Customer</th><th className="px-3 py-3 font-bold">Total</th><th className="px-3 py-3 font-bold">Status</th><th className="px-5 py-3 text-right font-bold">Placed</th></tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {data.recentOrders.map((order) => (
                        <tr key={order._id} className="transition hover:bg-bg/60">
                          <td className="whitespace-nowrap px-5 py-3 font-mono text-xs font-bold text-fg">{order.orderNumber}</td>
                          <td className="px-3 py-3 text-xs font-semibold text-fg">{order.customerName}</td>
                          <td className="whitespace-nowrap px-3 py-3 text-xs font-bold text-fg">{formatINR(order.total)}</td>
                          <td className="px-3 py-3"><span className={cn("inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold", statusBadgeClass(order.orderStatus))}>{titleCase(order.orderStatus)}</span></td>
                          <td className="whitespace-nowrap px-5 py-3 text-right text-[11px] text-muted">{formatDate(order.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>

            <div className="space-y-5">
              <Panel className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-extrabold text-fg">Low stock alerts</h2>
                  <Button asChild variant="ghost" size="sm"><Link href="/admin/inventory">Inventory <ArrowRight className="h-3.5 w-3.5" /></Link></Button>
                </div>
                {data.lowStockAlerts.length === 0 ? (
                  <p className="mt-4 rounded-xl bg-emerald-600/8 p-3 text-xs font-semibold text-emerald-700">All variants are comfortably stocked.</p>
                ) : (
                  <ul className="mt-3 space-y-2.5">
                    {data.lowStockAlerts.map((item) => (
                      <li key={item._id} className="flex items-center justify-between gap-3 rounded-xl bg-bg p-3">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-fg">{item.productName}</p>
                          <p className="mt-0.5 text-[10px] text-muted">{item.size} · {item.colour} · {item.sku}</p>
                        </div>
                        <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold", item.available <= 0 ? "bg-crimson/15 text-crimson" : "bg-amber-500/20 text-amber-800")}>
                          {item.available <= 0 ? "Out of stock" : `${item.available} left`}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>

              <Panel className="p-5">
                <h2 className="font-display text-xl font-extrabold text-fg">Top products</h2>
                <p className="text-xs text-muted">By revenue from recent orders</p>
                {data.topProducts.length === 0 ? (
                  <p className="mt-4 rounded-xl bg-bg p-3 text-xs text-muted">Top sellers will show up once orders start rolling in.</p>
                ) : (
                  <ul className="mt-3 space-y-2.5">
                    {data.topProducts.map((item, index) => (
                      <li key={item.sku} className="flex items-center gap-3 rounded-xl bg-bg p-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-plum/12 font-display text-xs font-extrabold text-plum">{index + 1}</span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-fg">{item.name}</p>
                          <p className="text-[10px] text-muted">{item.sku} · {item.quantity} sold</p>
                        </div>
                        <span className="shrink-0 text-xs font-extrabold text-fg">{formatINR(item.revenue)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
          </div>

          <div className="grid gap-5 xl:grid-cols-[0.55fr_1.45fr]">
            <Panel className="p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl font-extrabold text-fg">New customers</h2>
                <Button asChild variant="ghost" size="sm"><Link href="/admin/customers">All <ArrowRight className="h-3.5 w-3.5" /></Link></Button>
              </div>
              {data.recentCustomers.length === 0 ? (
                <p className="mt-4 text-xs text-muted">No customers yet.</p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {data.recentCustomers.map((customer) => (
                    <li key={customer._id} className="flex items-center gap-3 rounded-xl bg-bg p-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-plum/12 font-display text-xs font-extrabold text-plum">
                        {customer.name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("")}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-fg">{customer.name}</p>
                        <p className="truncate text-[10px] text-muted">{customer.email} · {customer.totalOrders} orders</p>
                      </div>
                      <span className="shrink-0 text-xs font-extrabold text-fg">{formatINR(customer.totalSpent)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-crimson/10 text-crimson"><AlertTriangle className="h-5 w-5" /></span>
                <div>
                  <h2 className="font-display text-xl font-extrabold text-fg">Keep the storefront fresh</h2>
                  <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted">
                    {data.kpis.pendingReviews > 0 || data.kpis.unreadMessages > 0 || data.kpis.awaitingVerification > 0
                      ? `You have ${data.kpis.pendingReviews} pending review(s), ${data.kpis.unreadMessages} unread message(s) and ${data.kpis.awaitingVerification} UPI payment(s) waiting for review.`
                      : "Everything is up to date. Update your homepage story, add a new drop or check the latest orders."}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm"><Link href="/admin/content">Edit homepage</Link></Button>
                <Button asChild variant="plum" size="sm"><Link href="/admin/products">Manage products</Link></Button>
              </div>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
