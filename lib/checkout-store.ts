export type CheckoutDetails = {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  line1: string;
  line2: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
  customerNote: string;
};

export type CheckoutPaymentMethod = "cod" | "upi" | "razorpay";

export type CheckoutState = {
  details?: CheckoutDetails;
  couponCode?: string;
  method?: CheckoutPaymentMethod;
  idempotencyKey?: string;
};

export const CHECKOUT_STORE_KEY = "fcom_checkout_v1";
export const ORDER_TOKEN_STORE_KEY = "fcom_order_tokens";

function canUseStorage() {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function loadCheckoutState(): CheckoutState {
  if (!canUseStorage()) return {};
  try {
    const raw = window.localStorage.getItem(CHECKOUT_STORE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as CheckoutState;
    if (!parsed || typeof parsed !== "object") return {};
    return parsed;
  } catch {
    return {};
  }
}

export function saveCheckoutState(patch: Partial<CheckoutState>): CheckoutState {
  const next = { ...loadCheckoutState(), ...patch };
  if (canUseStorage()) {
    try {
      window.localStorage.setItem(CHECKOUT_STORE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors — checkout still works for this page view
    }
  }
  return next;
}

export function clearCheckoutState() {
  if (!canUseStorage()) return;
  try {
    window.localStorage.removeItem(CHECKOUT_STORE_KEY);
  } catch {
    // ignore
  }
}

export function newIdempotencyKey(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `fcom-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

export function saveOrderToken(key: string, token: string) {
  if (!canUseStorage()) return;
  try {
    const raw = window.localStorage.getItem(ORDER_TOKEN_STORE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[key] = token;
    window.localStorage.setItem(ORDER_TOKEN_STORE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function readOrderToken(key: string): string | null {
  if (!canUseStorage()) return null;
  try {
    const raw = window.localStorage.getItem(ORDER_TOKEN_STORE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    return map[key] ?? null;
  } catch {
    return null;
  }
}
