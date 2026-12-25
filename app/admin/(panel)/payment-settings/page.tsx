"use client";

import { api } from "@/convex/_generated/api";
import { useAdmin } from "@/components/admin/admin-provider";
import { AdminPageHeader, Button, Field, ImageField, Input, LoadingBlock, Panel, Textarea, cn, getErrorMessage, toImagePayload, type AdminImage } from "@/components/admin/kit";
import { useMutation, useQuery } from "convex/react";
import { AlertTriangle, Banknote, CheckCircle2, CreditCard, KeyRound, Save, ShieldCheck, Smartphone, Webhook } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";

type PaymentSettings = {
  codEnabled: boolean;
  codMaxAmount?: number;
  codInstructions: string;
  upiEnabled: boolean;
  upiId: string;
  upiPayeeName: string;
  upiInstructions: string;
  upiQrImage?: AdminImage | null;
  razorpayEnabled: boolean;
  razorpayKeyId: string;
  razorpayInstructions: string;
};

type Response = {
  settings: PaymentSettings | null;
  flags: { razorpaySecretConfigured: boolean; razorpayEnvKeyIdConfigured: boolean; razorpayWebhookConfigured: boolean };
};

const FALLBACK: PaymentSettings = {
  codEnabled: false,
  codMaxAmount: undefined,
  codInstructions: "",
  upiEnabled: false,
  upiId: "",
  upiPayeeName: "",
  upiInstructions: "",
  upiQrImage: { url: "/upi-payment-qr.jpeg", alt: "FCOM Kids UPI payment QR" },
  razorpayEnabled: false,
  razorpayKeyId: "",
  razorpayInstructions: "",
};

function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (next: boolean) => void; label: string; description: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-border bg-bg/50 p-4">
      <span>
        <span className="block text-sm font-bold text-fg">{label}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-muted">{description}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn("relative mt-1 h-6 w-11 shrink-0 rounded-full transition", checked ? "bg-plum" : "bg-fg/15")}
      >
        <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-card shadow transition-all", checked ? "left-[22px]" : "left-0.5")} />
      </button>
    </label>
  );
}

function FlagRow({ ok, label, detail }: { ok: boolean; label: string; detail: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-bg p-3">
      {ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />}
      <div>
        <p className="text-xs font-bold text-fg">{label}</p>
        <p className="mt-0.5 text-[11px] leading-snug text-muted">{detail}</p>
      </div>
    </div>
  );
}

export default function AdminPaymentSettingsPage() {
  const { token } = useAdmin();
  const data = useQuery(api.adminSettings.getPaymentSettings, { token }) as Response | undefined;
  const update = useMutation(api.adminSettings.updatePaymentSettings);
  const [form, setForm] = useState<PaymentSettings>(FALLBACK);
  const [initialized, setInitialized] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data && !initialized) {
      setForm({ ...FALLBACK, ...(data.settings ?? {}) });
      setInitialized(true);
    }
  }, [data, initialized]);

  const updateField = <K extends keyof PaymentSettings>(key: K, value: PaymentSettings[K]) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (form.upiEnabled && !/^[A-Za-z0-9._-]{2,}@[A-Za-z0-9.-]{2,}$/.test(form.upiId.trim())) {
      toast.error("Enter a valid UPI ID (e.g. fcomkids@upi) before enabling UPI.");
      return;
    }
    if (form.razorpayEnabled && !form.razorpayKeyId.trim() && !data?.flags.razorpayEnvKeyIdConfigured) {
      toast.error("Add a Razorpay Key ID (or configure RAZORPAY_KEY_ID in Convex env) before enabling Razorpay.");
      return;
    }
    setSaving(true);
    try {
      await update({
        token,
        input: {
          codEnabled: form.codEnabled,
          codMaxAmount: form.codMaxAmount != null && Number.isFinite(Number(form.codMaxAmount)) ? Number(form.codMaxAmount) : undefined,
          codInstructions: form.codInstructions,
          upiEnabled: form.upiEnabled,
          upiId: form.upiId.trim(),
          upiPayeeName: form.upiPayeeName,
          upiInstructions: form.upiInstructions,
          upiQrImage: form.upiQrImage ? toImagePayload(form.upiQrImage) : null,
          razorpayEnabled: form.razorpayEnabled,
          razorpayKeyId: form.razorpayKeyId.trim(),
          razorpayInstructions: form.razorpayInstructions,
        },
      });
      toast.success("Payment settings saved");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save payment settings."));
    } finally {
      setSaving(false);
    }
  };

  if (!data || !initialized) {
    return (
      <div className="space-y-6">
        <AdminPageHeader eyebrow="Payments" title="Payment settings" description="Configure the ways customers can pay at checkout." />
        <Panel className="p-5"><LoadingBlock rows={8} /></Panel>
      </div>
    );
  }

  const flags = data.flags;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Payments"
        title="Payment settings"
        description="Choose which payment methods customers can use at checkout and control the instructions they see."
        actions={<Button asChild variant="outline" size="sm"><Link href="/admin/payment-verification"><ShieldCheck className="h-3.5 w-3.5" /> Verify UPI payments</Link></Button>}
      />

      <form onSubmit={submit} noValidate className="grid gap-5 xl:grid-cols-[1.3fr_0.7fr]">
        <div className="space-y-5">
          {/* COD */}
          <Panel className="p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sunshine/25 text-espresso"><Banknote className="h-5 w-5" /></span>
              <div>
                <h2 className="font-display text-xl font-extrabold text-fg">Cash on Delivery</h2>
                <p className="text-xs text-muted">Customers pay when the order arrives.</p>
              </div>
            </div>
            <div className="mt-4 space-y-4">
              <Toggle checked={form.codEnabled} onChange={(next) => updateField("codEnabled", next)} label="Enable Cash on Delivery" description="Offer COD at checkout. Orders above the limit below won’t see this option." />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Maximum COD order value (₹)" hint="Leave blank for no upper limit.">
                  <Input
                    type="number"
                    min={1}
                    value={form.codMaxAmount != null ? String(form.codMaxAmount) : ""}
                    onChange={(event) => updateField("codMaxAmount", event.target.value.trim() ? Number(event.target.value) : undefined)}
                    placeholder="No limit"
                  />
                </Field>
                <Field label="COD instructions" hint="Shown to customers who choose COD." className="sm:col-span-1">
                  <Textarea value={form.codInstructions} onChange={(event) => updateField("codInstructions", event.target.value)} rows={2} maxLength={1000} placeholder="Pay in cash when your order is delivered." />
                </Field>
              </div>
            </div>
          </Panel>

          {/* UPI */}
          <Panel className="p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-plum/10 text-plum"><Smartphone className="h-5 w-5" /></span>
              <div>
                <h2 className="font-display text-xl font-extrabold text-fg">UPI (manual verification)</h2>
                <p className="text-xs text-muted">Customer pays to your UPI ID and submits a reference for your team to verify.</p>
              </div>
            </div>
            <div className="mt-4 space-y-4">
              <Toggle checked={form.upiEnabled} onChange={(next) => updateField("upiEnabled", next)} label="Enable UPI payments" description="Shows instructions, your UPI ID and a reference/proof form at checkout." />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Store UPI ID" required={form.upiEnabled} hint="Example: fcomkids@upi">
                  <Input value={form.upiId} onChange={(event) => updateField("upiId", event.target.value)} placeholder="yourstore@upi" maxLength={80} autoComplete="off" />
                </Field>
                <Field label="Payee name">
                  <Input value={form.upiPayeeName} onChange={(event) => updateField("upiPayeeName", event.target.value)} placeholder="FCOM – Fashion Comfort" maxLength={120} />
                </Field>
                <Field label="UPI instructions" hint="Tell customers to pay the exact amount and enter the UTR / reference number." className="sm:col-span-2">
                  <Textarea value={form.upiInstructions} onChange={(event) => updateField("upiInstructions", event.target.value)} rows={3} maxLength={1000} placeholder="Pay using any UPI app to the UPI ID shown, then enter the UTR…" />
                </Field>
                <ImageField
                  label="UPI QR code"
                  value={form.upiQrImage ?? undefined}
                  onChange={(next) => updateField("upiQrImage", next)}
                  token={token}
                  hint="Shown at checkout when customers choose manual UPI. Upload a QR or use the included store QR."
                  className="sm:col-span-2"
                />
              </div>
              <div className="rounded-xl bg-sunshine/15 p-3 text-[11px] leading-relaxed text-fg">
                <span className="font-bold">How it works:</span> the order stays in “Awaiting verification” until you approve or reject the payment from <Link href="/admin/payment-verification" className="font-bold text-plum underline">Payment verification</Link>.
              </div>
            </div>
          </Panel>

          {/* Razorpay */}
          <Panel className="p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sky-600/12 text-sky-700"><CreditCard className="h-5 w-5" /></span>
              <div>
                <h2 className="font-display text-xl font-extrabold text-fg">Razorpay</h2>
                <p className="text-xs text-muted">Cards, UPI, netbanking &amp; wallets with automatic server-side verification.</p>
              </div>
            </div>
            <div className="mt-4 space-y-4">
              <Toggle checked={form.razorpayEnabled} onChange={(next) => updateField("razorpayEnabled", next)} label="Enable Razorpay at checkout" description="Requires Razorpay Key ID here (or env) plus RAZORPAY_KEY_SECRET in Convex environment." />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Razorpay Key ID" hint="Starts with rzp_test_ or rzp_live_. Leave blank to use RAZORPAY_KEY_ID env var.">
                  <Input value={form.razorpayKeyId} onChange={(event) => updateField("razorpayKeyId", event.target.value)} placeholder="rzp_test_…" maxLength={64} autoComplete="off" />
                </Field>
                <Field label="Razorpay instructions" hint="Shown to customers choosing Razorpay.">
                  <Textarea value={form.razorpayInstructions} onChange={(event) => updateField("razorpayInstructions", event.target.value)} rows={2} maxLength={1000} placeholder="You’ll be taken to Razorpay’s secure checkout…" />
                </Field>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                <FlagRow ok={flags.razorpayEnvKeyIdConfigured} label="RAZORPAY_KEY_ID" detail={flags.razorpayEnvKeyIdConfigured ? "Key ID is configured in Convex env." : "Not set in env — you must enter a Key ID above."} />
                <FlagRow ok={flags.razorpaySecretConfigured} label="RAZORPAY_KEY_SECRET" detail={flags.razorpaySecretConfigured ? "Secret is configured. Never share it." : "Missing. Add it to Convex env before enabling Razorpay."} />
                <FlagRow ok={flags.razorpayWebhookConfigured} label="RAZORPAY_WEBHOOK_SECRET" detail={flags.razorpayWebhookConfigured ? "Webhook secret configured for /razorpay-webhook." : "Optional but recommended: set webhook secret for payment.captured events."} />
              </div>
              <div className="rounded-xl bg-bg p-3 text-[11px] leading-relaxed text-muted">
                <span className="font-bold text-fg">Webhook URL:</span> <span className="break-all font-mono">{process.env.NEXT_PUBLIC_CONVEX_SITE_URL || "https://<your-deployment>.convex.site"}/razorpay-webhook</span>
                <br />Set the env vars with <span className="font-mono">npx convex env set RAZORPAY_KEY_ID …</span> etc. and restart the dev server if needed.
              </div>
            </div>
          </Panel>
        </div>

        <aside className="space-y-5 xl:sticky xl:top-24 xl:self-start">
          <Panel className="p-5">
            <h2 className="font-display text-xl font-extrabold text-fg">Checkout preview</h2>
            <p className="text-xs text-muted">Methods currently switched on:</p>
            <div className="mt-3 space-y-2">
              <div className={cn("flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-bold", form.codEnabled ? "border-emerald-600/30 bg-emerald-600/8 text-emerald-700" : "border-border bg-bg text-muted")}>
                <span className="flex items-center gap-2"><Banknote className="h-4 w-4" /> Cash on Delivery</span>
                <span>{form.codEnabled ? "Shown" : "Hidden"}</span>
              </div>
              <div className={cn("flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-bold", form.upiEnabled && form.upiId.trim() ? "border-emerald-600/30 bg-emerald-600/8 text-emerald-700" : "border-border bg-bg text-muted")}>
                <span className="flex items-center gap-2"><Smartphone className="h-4 w-4" /> UPI manual</span>
                <span>{form.upiEnabled && form.upiId.trim() ? "Shown" : "Hidden"}</span>
              </div>
              <div className={cn("flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-bold", form.razorpayEnabled && (form.razorpayKeyId.trim() || flags.razorpayEnvKeyIdConfigured) && flags.razorpaySecretConfigured ? "border-emerald-600/30 bg-emerald-600/8 text-emerald-700" : "border-border bg-bg text-muted")}>
                <span className="flex items-center gap-2"><CreditCard className="h-4 w-4" /> Razorpay</span>
                <span>{form.razorpayEnabled ? (flags.razorpaySecretConfigured ? "Shown" : "Blocked: no secret") : "Hidden"}</span>
              </div>
            </div>
            <Button type="submit" variant="plum" size="lg" className="mt-5 w-full" loading={saving} disabled={saving}>
              <Save className="h-4 w-4" /> {saving ? "Saving…" : "Save payment settings"}
            </Button>
            <p className="mt-2 text-center text-[11px] text-muted">Changes apply immediately on the storefront.</p>
          </Panel>

          <Panel className="p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-fg"><KeyRound className="h-4 w-4 text-plum" /> Environment variables</h2>
            <div className="mt-3 space-y-2 text-[11px] leading-relaxed text-muted">
              <p><span className="font-mono font-bold text-fg">RAZORPAY_KEY_ID</span> — public key id (fallback if left blank above).</p>
              <p><span className="font-mono font-bold text-fg">RAZORPAY_KEY_SECRET</span> — private secret, server only.</p>
              <p><span className="font-mono font-bold text-fg">RAZORPAY_WEBHOOK_SECRET</span> — verifies webhook signatures.</p>
              <p className="mt-2">Set these on your Convex deployment using <span className="font-mono">npx convex env set</span>. Secrets are never exposed to the browser.</p>
            </div>
          </Panel>

          <Panel className="p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-fg"><Webhook className="h-4 w-4 text-plum" /> Payment safety</h2>
            <ul className="mt-3 space-y-2 text-[11px] leading-relaxed text-muted">
              <li>• Razorpay payments are verified on the server using the HMAC signature — never on the client.</li>
              <li>• Marking a prepaid order as shipped requires payment to be paid first.</li>
              <li>• Varying stock is reserved on order creation and restored on cancellation.</li>
            </ul>
          </Panel>
        </aside>
      </form>
    </div>
  );
}
