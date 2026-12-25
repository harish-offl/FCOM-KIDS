"use client";

import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui";
import { useAction, useConvex } from "convex/react";
import { Loader2 } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type AdminRole = "owner" | "admin" | "staff";

export type AdminInfo = {
  _id: string;
  name: string;
  email: string;
  role: AdminRole;
  createdAt: number;
};

type AdminContextValue = {
  token: string;
  admin: AdminInfo;
  logout: () => Promise<void>;
};

const TOKEN_KEY = "fcom_admin_token";
const COOKIE_NAME = "fcom_admin_session";

const AdminContext = createContext<AdminContextValue | null>(null);

export function clearAdminSession() {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
  document.cookie = `${COOKIE_NAME}=; Max-Age=0; path=/; SameSite=Lax`;
}

export function AdminProvider({ children }: { children: React.ReactNode }) {
  const convex = useConvex();
  const router = useRouter();
  const pathname = usePathname();
  const logoutAction = useAction(api.authNode.logout);
  const [token, setToken] = useState<string | null>(null);
  const [admin, setAdmin] = useState<AdminInfo | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(TOKEN_KEY);
    } catch {
      stored = null;
    }
    if (!stored) {
      clearAdminSession();
      router.replace("/admin/login");
      return;
    }
    setToken(stored);
    convex
      .query(api.adminSettings.me, { token: stored })
      .then((result) => {
        if (cancelled) return;
        setAdmin(result as AdminInfo);
      })
      .catch(() => {
        if (cancelled) return;
        setFailed(true);
        clearAdminSession();
        router.replace("/admin/login");
      });
    return () => {
      cancelled = true;
    };
  }, [convex, router, pathname]);

  const logout = useCallback(async () => {
    try {
      if (token) await logoutAction({ token });
    } catch {
      // session may already be expired — still clear locally
    }
    clearAdminSession();
    router.replace("/admin/login");
  }, [logoutAction, router, token]);

  const value = useMemo<AdminContextValue | null>(
    () => (token && admin ? { token, admin, logout } : null),
    [token, admin, logout],
  );

  if (!value) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-bg px-4 text-center">
        {failed ? (
          <>
            <p className="font-display text-2xl font-extrabold text-fg">Session expired</p>
            <p className="max-w-sm text-sm text-muted">Please sign in again to continue to the dashboard.</p>
            <Button variant="plum" onClick={() => router.replace("/admin/login")}>Go to login</Button>
          </>
        ) : (
          <>
            <Loader2 className="h-8 w-8 animate-spin text-plum" />
            <p className="text-sm font-semibold text-muted">Checking your session…</p>
          </>
        )}
      </div>
    );
  }

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}

export function useAdmin() {
  const context = useContext(AdminContext);
  if (!context) throw new Error("useAdmin must be used inside AdminProvider");
  return context;
}
