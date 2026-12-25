import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(value: number | null | undefined) {
  const amount = typeof value === "number" && Number.isFinite(value) ? value : 0;
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function formatDate(value: number | null | undefined, withTime = true) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function formatDay(value: number | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function titleCase(value: string | null | undefined) {
  if (!value) return "—";
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function to12Hour(time: string | null | undefined) {
  if (!time) return "";
  const [h, m] = time.split(":").map((n) => Number(n));
  if (!Number.isFinite(h)) return time;
  const date = new Date();
  date.setHours(h, Number.isFinite(m) ? m : 0, 0, 0);
  return date.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  cod_pending: "Cash on Delivery",
  awaiting_verification: "Awaiting verification",
  paid: "Paid",
  failed: "Failed",
  refunded: "Refunded",
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cod: "Cash on Delivery",
  upi: "UPI (manual verification)",
  razorpay: "Razorpay (cards, UPI, netbanking)",
};

export const REASON_LABELS: Record<string, string> = {
  initial_stock: "Initial stock",
  order_reserved: "Order reserved",
  order_cancelled: "Order cancelled",
  manual_adjustment: "Manual adjustment",
  restock: "Restock",
  correction: "Correction",
  damage: "Damaged / lost",
  return: "Returned item",
};

export function statusBadgeClass(status: string) {
  switch (status) {
    case "delivered":
    case "paid":
    case "approved":
    case "published":
    case "subscribed":
    case "in":
    case "verified":
    case "resolved":
      return "bg-emerald-600/15 text-emerald-700 border-emerald-600/25";
    case "shipped":
    case "confirmed":
    case "processing":
      return "bg-sky-600/15 text-sky-700 border-sky-600/25";
    case "pending":
    case "cod_pending":
    case "new":
    case "low":
    case "open":
      return "bg-amber-500/20 text-amber-800 border-amber-600/30";
    case "awaiting_verification":
    case "draft":
      return "bg-plum/15 text-plum border-plum/30";
    case "cancelled":
    case "failed":
    case "rejected":
    case "out":
    case "archived":
      return "bg-crimson/15 text-crimson border-crimson/30";
    default:
      return "bg-fg/5 text-muted border-border";
  }
}

export function initials(name: string | null | undefined) {
  if (!name) return "FC";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
