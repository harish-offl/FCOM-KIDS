"use client";

import { api } from "@/convex/_generated/api";
import { useAdmin } from "@/components/admin/admin-provider";
import { AdminImage, AdminPageHeader, Button, Field, ImageField, Input, LoadingBlock, Panel, Textarea, getErrorMessage, toImagePayload } from "@/components/admin/kit";
import { Select } from "@/components/ui";
import { useAction, useMutation, useQuery } from "convex/react";
import { Building2, KeyRound, LockKeyhole, Mail, MapPin, Phone, Save, ShieldCheck, Truck, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

type SiteSettingsForm = {
  storeName: string;
  tagline: string;
  logoText: string;
  logoImage?: AdminImage;
  faviconUrl: string;
  address: string;
  contactNumber: string;
  whatsappNumber: string;
  email: string;
  instagram: string;
  facebook: string;
  youtube: string;
  shippingCharge: string;
  freeShippingThreshold: string;
  policyShipping: string;
  policyReturns: string;
  policyPrivacy: string;
  policyTerms: string;
};

type SettingsResponse = {
  _id: string;
  storeName: string;
  tagline: string;
  logoText: string;
  logoImage?: AdminImage;
  logoImageUrl?: string;
  faviconUrl?: string;
  address: string;
  contactNumber: string;
  whatsappNumber: string;
  email: string;
  social?: { instagram?: string; facebook?: string; youtube?: string };
  shippingCharge: number;
  freeShippingThreshold: number;
  policies: { shipping: string; returns: string; privacy: string; terms: string };
};

const EMPTY: SiteSettingsForm = {
  storeName: "",
  tagline: "",
  logoText: "FCOM",
  logoImage: undefined,
  faviconUrl: "",
  address: "",
  contactNumber: "",
  whatsappNumber: "",
  email: "",
  instagram: "",
  facebook: "",
  youtube: "",
  shippingCharge: "49",
  freeShippingThreshold: "999",
  policyShipping: "",
  policyReturns: "",
  policyPrivacy: "",
  policyTerms: "",
};

export default function AdminSettingsPage() {
  const { token, admin } = useAdmin();
  const data = useQuery(api.adminSettings.getSiteSettings, { token }) as SettingsResponse | null | undefined;
  const updateSite = useMutation(api.adminSettings.updateSiteSettings);
  const createAdmin = useAction(api.authNode.createAdmin);
  const changePassword = useAction(api.authNode.changeOwnPassword);

  const [form, setForm] = useState<SiteSettingsForm>(EMPTY);
  const [initialized, setInitialized] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<"store" | "policies" | "security">("store");

  const [newAdmin, setNewAdmin] = useState({ name: "", email: "", password: "", role: "admin" as "admin" | "staff" | "owner" });
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ current: "", next: "", confirm: "" });
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    if (data && !initialized) {
      setForm({
        storeName: data.storeName ?? "",
        tagline: data.tagline ?? "",
        logoText: data.logoText ?? "FCOM",
        logoImage: data.logoImage ? { ...data.logoImage, resolvedUrl: data.logoImageUrl } : undefined,
        faviconUrl: data.faviconUrl ?? "",
        address: data.address ?? "",
        contactNumber: data.contactNumber ?? "",
        whatsappNumber: data.whatsappNumber ?? "",
        email: data.email ?? "",
        instagram: data.social?.instagram ?? "",
        facebook: data.social?.facebook ?? "",
        youtube: data.social?.youtube ?? "",
        shippingCharge: String(data.shippingCharge ?? 0),
        freeShippingThreshold: String(data.freeShippingThreshold ?? 0),
        policyShipping: data.policies?.shipping ?? "",
        policyReturns: data.policies?.returns ?? "",
        policyPrivacy: data.policies?.privacy ?? "",
        policyTerms: data.policies?.terms ?? "",
      });
      setInitialized(true);
    }
  }, [data, initialized]);

  const updateField = <K extends keyof SiteSettingsForm>(key: K, value: SiteSettingsForm[K]) => setForm((prev) => ({ ...prev, [key]: value }));

  const submitSettings = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await updateSite({
        token,
        input: {
          storeName: form.storeName.trim(),
          tagline: form.tagline.trim(),
          logoText: form.logoText.trim(),
          logoImage: form.logoImage && (form.logoImage.storageId || form.logoImage.url?.trim()) ? toImagePayload(form.logoImage) : undefined,
          faviconUrl: form.faviconUrl.trim() || undefined,
          address: form.address.trim(),
          contactNumber: form.contactNumber.trim(),
          whatsappNumber: form.whatsappNumber.trim(),
          email: form.email.trim(),
          social: {
            instagram: form.instagram.trim() || undefined,
            facebook: form.facebook.trim() || undefined,
            youtube: form.youtube.trim() || undefined,
          },
          shippingCharge: Number(form.shippingCharge),
          freeShippingThreshold: Number(form.freeShippingThreshold),
          policies: {
            shipping: form.policyShipping.trim(),
            returns: form.policyReturns.trim(),
            privacy: form.policyPrivacy.trim(),
            terms: form.policyTerms.trim(),
          },
        },
      });
      toast.success("Store settings saved");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save settings."));
    } finally {
      setSaving(false);
    }
  };

  const submitNewAdmin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (creatingAdmin) return;
    if (newAdmin.name.trim().length < 2) return toast.error("Enter the team member’s full name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(newAdmin.email.trim())) return toast.error("Enter a valid email address.");
    if (newAdmin.password.length < 8) return toast.error("Password must be at least 8 characters.");
    setCreatingAdmin(true);
    try {
      await createAdmin({ token, name: newAdmin.name.trim(), email: newAdmin.email.trim(), password: newAdmin.password, role: newAdmin.role });
      toast.success(`${newAdmin.name.trim()} can now sign in to the admin.`);
      setNewAdmin({ name: "", email: "", password: "", role: "admin" });
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not create team member."));
    } finally {
      setCreatingAdmin(false);
    }
  };

  const submitPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (changingPassword) return;
    if (!passwordForm.current) return toast.error("Enter your current password.");
    if (passwordForm.next.length < 8) return toast.error("New password must be at least 8 characters.");
    if (passwordForm.next !== passwordForm.confirm) return toast.error("New passwords do not match.");
    setChangingPassword(true);
    try {
      await changePassword({ token, currentPassword: passwordForm.current, newPassword: passwordForm.next });
      toast.success("Password updated. Keep it safe!");
      setPasswordForm({ current: "", next: "", confirm: "" });
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not change password."));
    } finally {
      setChangingPassword(false);
    }
  };

  if (data === undefined || !initialized) {
    return (
      <div className="space-y-6">
        <AdminPageHeader eyebrow="Configuration" title="Store settings" description="Store identity, contact details, shipping rules, policies and team access." />
        <Panel className="p-5"><LoadingBlock rows={8} /></Panel>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Configuration"
        title="Store settings"
        description="Store identity, contact details, shipping rules, legal policies and team access — all in one place."
      />

      <div className="inline-flex flex-wrap rounded-full border border-border bg-card p-1">
        {([
          ["store", "Store profile", Building2],
          ["policies", "Shipping & policies", Truck],
          ["security", "Security & team", ShieldCheck],
        ] as const).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${activeTab === key ? "bg-plum text-cream" : "text-muted hover:text-fg"}`}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {activeTab === "store" ? (
        <form onSubmit={submitSettings} noValidate className="grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
          <div className="space-y-5">
            <Panel className="p-5">
              <h2 className="font-display text-xl font-extrabold text-fg">Brand identity</h2>
              <p className="text-xs text-muted">How your store introduces itself across the website.</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Store name" required><Input value={form.storeName} onChange={(event) => updateField("storeName", event.target.value)} maxLength={80} /></Field>
                <Field label="Logo text" required hint="Shown in header/footer next to or instead of the logo image."><Input value={form.logoText} onChange={(event) => updateField("logoText", event.target.value)} maxLength={40} /></Field>
                <Field label="Tagline" className="sm:col-span-2"><Input value={form.tagline} onChange={(event) => updateField("tagline", event.target.value)} maxLength={140} placeholder="Fashion Comfort for little ones" /></Field>
                <ImageField label="Logo image (optional)" value={form.logoImage} onChange={(next) => updateField("logoImage", next)} token={token} hint="Square or wide PNG/SVG works best. Leave empty to use logo text." className="sm:col-span-2" />
                <Field label="Favicon URL (optional)" hint="Path like /favicon.svg or an https:// URL." className="sm:col-span-2">
                  <Input value={form.faviconUrl} onChange={(event) => updateField("faviconUrl", event.target.value)} placeholder="/favicon.svg" />
                </Field>
              </div>
            </Panel>

            <Panel className="p-5">
              <h2 className="font-display text-xl font-extrabold text-fg">Contact details</h2>
              <p className="text-xs text-muted">Shown on the contact page, footer and product support links.</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Store address" required className="sm:col-span-2">
                  <Textarea value={form.address} onChange={(event) => updateField("address", event.target.value)} rows={2} maxLength={300} placeholder="Shop address, street, city, state, PIN" />
                </Field>
                <Field label="Contact phone" required><Input value={form.contactNumber} onChange={(event) => updateField("contactNumber", event.target.value)} placeholder="+91 98765 43210" /></Field>
                <Field label="WhatsApp number" required><Input value={form.whatsappNumber} onChange={(event) => updateField("whatsappNumber", event.target.value)} placeholder="+91 98765 43210" /></Field>
                <Field label="Store email" required><Input type="email" value={form.email} onChange={(event) => updateField("email", event.target.value)} placeholder="hello@fcomkids.in" /></Field>
              </div>
            </Panel>
          </div>

          <aside className="space-y-5 xl:sticky xl:top-24 xl:self-start">
            <Panel className="p-5">
              <h2 className="font-display text-xl font-extrabold text-fg">Shipping rules</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
                <Field label="Standard shipping charge (₹)" required hint="Applied below the free-shipping threshold.">
                  <Input type="number" min={0} value={form.shippingCharge} onChange={(event) => updateField("shippingCharge", event.target.value)} />
                </Field>
                <Field label="Free shipping threshold (₹)" required hint="Orders at or above this subtotal ship free.">
                  <Input type="number" min={0} value={form.freeShippingThreshold} onChange={(event) => updateField("freeShippingThreshold", event.target.value)} />
                </Field>
              </div>
            </Panel>

            <Panel className="p-5">
              <h2 className="font-display text-xl font-extrabold text-fg">Social links</h2>
              <div className="mt-4 space-y-4">
                <Field label="Instagram URL"><Input value={form.instagram} onChange={(event) => updateField("instagram", event.target.value)} placeholder="https://instagram.com/…" /></Field>
                <Field label="Facebook URL"><Input value={form.facebook} onChange={(event) => updateField("facebook", event.target.value)} placeholder="https://facebook.com/…" /></Field>
                <Field label="YouTube URL"><Input value={form.youtube} onChange={(event) => updateField("youtube", event.target.value)} placeholder="https://youtube.com/…" /></Field>
              </div>
            </Panel>

            <div className="rounded-2xl border border-border bg-card p-4 text-[11px] leading-relaxed text-muted">
              <Mail className="mb-1.5 inline h-3.5 w-3.5 text-plum" /> The store email and phone are used in policy pages, order support prompts and the contact page.
            </div>
          </aside>

          <div className="xl:col-span-2">
            <Button type="submit" variant="plum" size="lg" loading={saving} disabled={saving}><Save className="h-4 w-4" /> {saving ? "Saving…" : "Save store settings"}</Button>
          </div>
        </form>
      ) : null}

      {activeTab === "policies" ? (
        <form onSubmit={submitSettings} noValidate className="space-y-5">
          <Panel className="p-5">
            <h2 className="font-display text-xl font-extrabold text-fg">Store policies</h2>
            <p className="text-xs text-muted">These paragraphs power the public policy pages. Use blank lines to separate paragraphs.</p>
            <div className="mt-4 grid gap-5 lg:grid-cols-2">
              <Field label="Shipping policy" required hint="Shown at /shipping">
                <Textarea value={form.policyShipping} onChange={(event) => updateField("policyShipping", event.target.value)} rows={7} maxLength={8000} />
              </Field>
              <Field label="Returns & exchanges policy" required hint="Shown at /returns">
                <Textarea value={form.policyReturns} onChange={(event) => updateField("policyReturns", event.target.value)} rows={7} maxLength={8000} />
              </Field>
              <Field label="Privacy policy" required hint="Shown at /privacy">
                <Textarea value={form.policyPrivacy} onChange={(event) => updateField("policyPrivacy", event.target.value)} rows={7} maxLength={8000} />
              </Field>
              <Field label="Terms of service" required hint="Shown at /terms">
                <Textarea value={form.policyTerms} onChange={(event) => updateField("policyTerms", event.target.value)} rows={7} maxLength={8000} />
              </Field>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Button type="submit" variant="plum" size="lg" loading={saving} disabled={saving}><Save className="h-4 w-4" /> Save store settings</Button>
              <p className="text-[11px] text-muted">Saving here also saves any unsaved changes in the Store profile tab.</p>
            </div>
          </Panel>
        </form>
      ) : null}

      {activeTab === "security" ? (
        <div className="grid gap-5 xl:grid-cols-2">
          <Panel className="p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-plum/10 text-plum"><LockKeyhole className="h-5 w-5" /></span>
              <div>
                <h2 className="font-display text-xl font-extrabold text-fg">Change your password</h2>
                <p className="text-xs text-muted">Signed in as {admin.email} · {admin.role}</p>
              </div>
            </div>
            <form onSubmit={submitPassword} noValidate className="mt-4 space-y-4">
              <Field label="Current password" required><Input type="password" value={passwordForm.current} onChange={(event) => setPasswordForm((prev) => ({ ...prev, current: event.target.value }))} autoComplete="current-password" maxLength={128} /></Field>
              <Field label="New password" required hint="At least 8 characters. Avoid using the demo default in production."><Input type="password" value={passwordForm.next} onChange={(event) => setPasswordForm((prev) => ({ ...prev, next: event.target.value }))} autoComplete="new-password" maxLength={128} /></Field>
              <Field label="Confirm new password" required><Input type="password" value={passwordForm.confirm} onChange={(event) => setPasswordForm((prev) => ({ ...prev, confirm: event.target.value }))} autoComplete="new-password" maxLength={128} /></Field>
              <Button type="submit" variant="plum" loading={changingPassword} disabled={changingPassword}><KeyRound className="h-4 w-4" /> Update password</Button>
            </form>
          </Panel>

          <Panel className="p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sunshine/25 text-espresso"><UserPlus className="h-5 w-5" /></span>
              <div>
                <h2 className="font-display text-xl font-extrabold text-fg">Add a team member</h2>
                <p className="text-xs text-muted">{admin.role === "staff" ? "Only owners and admins can add team members." : "Create another login for your team with a specific role."}</p>
              </div>
            </div>
            {admin.role === "staff" ? (
              <p className="mt-4 rounded-xl bg-bg p-4 text-xs text-muted">You are signed in as staff. Ask an owner or admin if you need to add someone to the team.</p>
            ) : (
              <form onSubmit={submitNewAdmin} noValidate className="mt-4 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Full name" required><Input value={newAdmin.name} onChange={(event) => setNewAdmin((prev) => ({ ...prev, name: event.target.value }))} placeholder="e.g. Priya (Store manager)" maxLength={80} /></Field>
                  <Field label="Email address" required><Input type="email" value={newAdmin.email} onChange={(event) => setNewAdmin((prev) => ({ ...prev, email: event.target.value }))} placeholder="priya@fcomkids.in" /></Field>
                  <Field label="Temporary password" required hint="At least 8 characters. Share securely; they can change it after signing in."><Input type="password" value={newAdmin.password} onChange={(event) => setNewAdmin((prev) => ({ ...prev, password: event.target.value }))} autoComplete="new-password" maxLength={128} /></Field>
                  <Field label="Role" required>
                    <Select value={newAdmin.role} onChange={(event) => setNewAdmin((prev) => ({ ...prev, role: event.target.value as typeof prev.role }))}>
                      <option value="staff">Staff — view orders/inventory; no payment approvals</option>
                      <option value="admin">Admin — manage store, orders, payments</option>
                      {admin.role === "owner" ? <option value="owner">Owner — full access including team &amp; refunds</option> : null}
                    </Select>
                  </Field>
                </div>
                <Button type="submit" variant="plum" loading={creatingAdmin} disabled={creatingAdmin}><UserPlus className="h-4 w-4" /> Create team member</Button>
              </form>
            )}
            <div className="mt-5 rounded-xl bg-bg p-3 text-[11px] leading-relaxed text-muted">
              <span className="font-bold text-fg">Role guide:</span> Staff cannot verify UPI payments, record refunds or add team members. Owners can additionally create other owners. All admin actions are logged in the audit trail.
            </div>
          </Panel>
        </div>
      ) : null}
    </div>
  );
}
