"use client";

import { useAdmin, type AdminRole } from "@/components/admin/admin-provider";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";
import {
  Boxes,
  CreditCard,
  ExternalLink,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Package,
  Palette,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Star,
  Tag,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const NAV_GROUPS = [
  {
    label: "Overview",
    items: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true }],
  },
  {
    label: "Catalogue",
    items: [
      { href: "/admin/products", label: "Products", icon: Package },
      { href: "/admin/inventory", label: "Inventory", icon: Boxes },
      { href: "/admin/offers", label: "Offers & coupons", icon: Tag },
    ],
  },
  {
    label: "Sales",
    items: [
      { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
      { href: "/admin/payment-verification", label: "Payment verification", icon: ShieldCheck },
      { href: "/admin/customers", label: "Customers", icon: Users },
    ],
  },
  {
    label: "Storefront",
    items: [
      { href: "/admin/content", label: "Homepage content", icon: LayoutTemplate },
      { href: "/admin/reviews", label: "Reviews", icon: Star },
      { href: "/admin/messages", label: "Messages", icon: MessageSquare },
    ],
  },
  {
    label: "Settings",
    items: [
      { href: "/admin/settings", label: "Store settings", icon: Settings },
      { href: "/admin/payment-settings", label: "Payment settings", icon: CreditCard },
      { href: "/admin/customise", label: "Customisation", icon: Palette },
    ],
  },
] as const;

const ROLE_LABEL: Record<AdminRole, string> = { owner: "Owner", admin: "Admin", staff: "Staff" };

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { admin, logout } = useAdmin();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const isActive = (href: string, exact?: boolean) => (exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));

  const sidebar = (collapsed = false) => (
    <div className="flex h-full flex-col bg-espresso text-cream">
      <div className={cn("flex items-center gap-2 py-5", collapsed ? "flex-col px-2" : "justify-between px-5")}>
        <Link href="/admin" className={cn("flex items-center gap-3", collapsed && "lg:justify-center")}>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sunshine font-display text-base font-extrabold text-espresso">F</span>
          <span className={cn(collapsed && "lg:hidden")}>
            <span className="block font-display text-xl font-extrabold leading-none tracking-tight">FCOM Kids</span>
            <span className="mt-1 block text-[10px] font-bold uppercase tracking-[0.2em] text-cream/50">Admin studio</span>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarCollapsed((value) => !value)}
          className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full text-cream/70 hover:bg-cream/10 hover:text-cream lg:flex"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
        </button>
        <button type="button" onClick={() => setMobileOpen(false)} className="flex h-9 w-9 items-center justify-center rounded-full text-cream/70 hover:bg-cream/10 lg:hidden" aria-label="Close menu">
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="hide-scrollbar flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className={cn("px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-cream/40", collapsed && "lg:hidden")}>{group.label}</p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const active = isActive(item.href, "exact" in item ? item.exact : false);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-label={collapsed ? item.label : undefined}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition",
                      collapsed && "lg:justify-center lg:px-0",
                      active ? "bg-cream text-espresso shadow-soft" : "text-cream/75 hover:bg-cream/10 hover:text-cream",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className={cn("truncate", collapsed && "lg:hidden")}>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

    </div>
  );

  return (
    <div className="min-h-screen bg-bg">
      <aside className={cn("fixed inset-y-0 left-0 z-40 hidden transition-[width] duration-200 lg:block", sidebarCollapsed ? "w-20" : "w-64")}>
        {sidebar(sidebarCollapsed)}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close navigation" className="absolute inset-0 bg-espresso/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-pop">{sidebar()}</div>
        </div>
      ) : null}

      <div className={cn("transition-[padding] duration-200", sidebarCollapsed ? "lg:pl-20" : "lg:pl-64")}>
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-bg/85 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setMobileOpen(true)} className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-fg lg:hidden" aria-label="Open navigation">
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:block">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted">FCOM – Fashion Comfort</p>
              <p className="text-xs font-bold text-fg">Store management</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-[11px] font-bold text-muted sm:inline-flex">
              <span className="h-2 w-2 rounded-full bg-emerald-500" /> Live store
            </span>
            <div className="flex min-w-0 items-center gap-2 rounded-xl border border-border bg-card px-2 py-1.5 sm:px-2.5" title={`${admin.name} (${ROLE_LABEL[admin.role]})`}>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-plum font-display text-[10px] font-extrabold text-cream">
                {admin.name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "AD"}
              </span>
              <div className="hidden min-w-0 xl:block">
                <p className="max-w-32 truncate text-xs font-bold text-fg">{admin.name}</p>
                <p className="max-w-32 truncate text-[10px] text-muted">{admin.email}</p>
              </div>
              <span className="hidden rounded-full bg-sunshine/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-sunshine sm:inline-flex">{ROLE_LABEL[admin.role]}</span>
            </div>
            <Button asChild variant="outline" size="sm" aria-label="View store" title="View store">
              <Link href="/" target="_blank"><ExternalLink className="h-3.5 w-3.5" /><span className="hidden md:inline">Store</span></Link>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="px-2.5 text-muted hover:text-fg sm:px-3"
              onClick={() => void logout()}
              aria-label="Log out"
              title="Log out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Log out</span>
            </Button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
