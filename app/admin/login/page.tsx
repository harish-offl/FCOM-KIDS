"use client";

import { api } from "@/convex/_generated/api";
import { Button, Input } from "@/components/ui";
import { useAction } from "convex/react";
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

const TOKEN_KEY = "fcom_admin_token";
const COOKIE_NAME = "fcom_admin_session";

export default function AdminLoginPage() {
  const router = useRouter();
  const login = useAction(api.authNode.login);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const existing = window.localStorage.getItem(TOKEN_KEY);
      if (existing) router.replace("/admin");
    } catch {
      // ignore
    }
  }, [router]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setLoading(true);
    try {
      const result = await login({ email: email.trim(), password, userAgent: typeof navigator !== "undefined" ? navigator.userAgent : undefined });
      window.localStorage.setItem(TOKEN_KEY, result.token);
      const maxAge = Math.max(60, Math.floor((result.expiresAt - Date.now()) / 1000));
      document.cookie = `${COOKIE_NAME}=${result.token}; Max-Age=${maxAge}; Path=/; SameSite=Lax`;
      toast.success(`Welcome back, ${result.admin.name.split(/\s+/)[0]}!`);
      router.replace("/admin");
    } catch (err) {
      const message = err instanceof Error ? err.message.replace(/^\[CONVEX[^\]]*\]\s*/i, "").replace(/^Uncaught Error:\s*/i, "") : "Could not sign in.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-espresso px-4 py-12 text-cream">
      <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-plum/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-20 h-[28rem] w-[28rem] rounded-full bg-sunshine/25 blur-3xl" />
      <div className="relative grid w-full max-w-4xl overflow-hidden rounded-[2rem] border border-cream/10 bg-cream/5 shadow-pop backdrop-blur lg:grid-cols-[0.9fr_1.1fr]">
        <div className="hidden flex-col justify-between border-r border-cream/10 p-8 lg:flex">
          <div>
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sunshine font-display text-lg font-extrabold text-espresso">F</span>
              <div>
                <p className="font-display text-2xl font-extrabold leading-none tracking-tight text-cream">FCOM Kids</p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.22em] text-cream/50">Fashion Comfort · Madurai</p>
              </div>
            </div>
            <h1 className="mt-10 font-display text-5xl font-extrabold leading-[0.92] tracking-tight text-cream">Run your store with a calm mind.</h1>
            <p className="mt-4 text-sm leading-relaxed text-cream/65">Products, orders, payments, homepage stories and happy customers — all in one secure studio built for the FCOM team.</p>
          </div>
          <div className="space-y-3 text-xs text-cream/60">
            <p className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-sunshine" /> Session-protected admin access</p>
            <p className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-sunshine" /> Live orders &amp; inventory updates</p>
            <Link href="/" className="inline-flex items-center gap-1.5 pt-2 font-bold text-cream/80 hover:text-sunshine"><ArrowLeft className="h-3.5 w-3.5" /> Back to storefront</Link>
          </div>
        </div>

        <div className="bg-card p-6 text-fg sm:p-10">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-plum font-display text-base font-extrabold text-cream">F</span>
            <div>
              <p className="font-display text-xl font-extrabold leading-none text-fg">FCOM Kids</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.2em] text-muted">Admin studio</p>
            </div>
          </div>
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-plum/10 text-plum"><Lock className="h-5 w-5" /></span>
          <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-fg">Welcome back</h2>
          <p className="mt-1.5 text-sm text-muted">Sign in to manage the FCOM Kids store.</p>

          <form onSubmit={submit} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="adminEmail" className="text-xs font-bold uppercase tracking-wider text-muted">Email address</label>
              <Input
                id="adminEmail"
                type="email"
                value={email}
                onChange={(event) => { setEmail(event.target.value); setError(""); }}
                className="mt-1.5"
                placeholder="admin@fcomkids.in"
                autoComplete="username"
                autoFocus
              />
            </div>
            <div>
              <label htmlFor="adminPassword" className="text-xs font-bold uppercase tracking-wider text-muted">Password</label>
              <div className="relative mt-1.5">
                <Input
                  id="adminPassword"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => { setPassword(event.target.value); setError(""); }}
                  className="pr-11"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  maxLength={128}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-fg"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            {error ? <p className="rounded-xl bg-crimson/10 px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-crimson">{error}</p> : null}
            <Button type="submit" variant="plum" size="lg" className="w-full" loading={loading} disabled={loading}>
              {loading ? "Signing in…" : "Sign in to admin"}
            </Button>
          </form>
          <p className="mt-5 text-center text-[11px] leading-relaxed text-muted">
            Protected area for authorised FCOM staff only. Forgot your password? Ask an owner to reset it or contact your developer.
          </p>
          <Link href="/" className="mt-4 flex items-center justify-center gap-1.5 text-xs font-bold text-muted hover:text-fg lg:hidden"><ArrowLeft className="h-3.5 w-3.5" /> Back to storefront</Link>
        </div>
      </div>
    </div>
  );
}
