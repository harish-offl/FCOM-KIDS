"use client";

import { api } from "@/convex/_generated/api";
import { useAdmin } from "@/components/admin/admin-provider";
import { AdminPageHeader, Button, Field, LoadingBlock, Panel, cn, getErrorMessage } from "@/components/admin/kit";
import { Select } from "@/components/ui";
import { useMutation, useQuery } from "convex/react";
import { Check, Palette, RotateCcw, Save, Sparkles, Type } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

type Customisation = {
  headingFont: "bricolage" | "inter";
  bodyFont: "inter" | "bricolage";
  defaultTheme: "light" | "dark" | "system";
  allowThemeToggle: boolean;
  heroLayout: "editorial" | "centered" | "split";
  radius: "soft" | "pill" | "sharp";
  announcementTicker: boolean;
  announcementTickerSpeed: "normal" | "slow";
  announcementTickerDirection: "left" | "right";
  colors: { cream: string; espresso: string; plum: string; sunshine: string; crimson: string };
};

const DEFAULTS: Customisation = {
  headingFont: "bricolage",
  bodyFont: "inter",
  defaultTheme: "light",
  allowThemeToggle: false,
  heroLayout: "editorial",
  radius: "soft",
  announcementTicker: true,
  announcementTickerSpeed: "slow",
  announcementTickerDirection: "left",
  colors: { cream: "#FFFFFF", espresso: "#0B0F14", plum: "#1B97EA", sunshine: "#D4F34F", crimson: "#FF6B6B" },
};

const COLOR_FIELDS: { key: keyof Customisation["colors"]; label: string; hint: string }[] = [
  { key: "cream", label: "Cream", hint: "Page background and light surfaces." },
  { key: "espresso", label: "Espresso", hint: "Primary text, footer and deep accents." },
  { key: "plum", label: "Plum", hint: "Primary sky-blue buttons, links and brand accents." },
  { key: "sunshine", label: "Sunshine", hint: "Lime highlights, badges and call-to-action accents." },
  { key: "crimson", label: "Crimson", hint: "Sale tags, errors and urgency accents." },
];

function RadioCards<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; description: string }[]; onChange: (next: T) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          className={cn(
            "relative rounded-2xl border p-3 text-left transition",
            value === option.value ? "border-plum bg-plum/8 ring-2 ring-plum/25" : "border-border bg-card hover:border-plum/40",
          )}
        >
          <span className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-fg">{option.label}</span>
            {value === option.value ? <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-plum text-cream"><Check className="h-2.5 w-2.5" /></span> : null}
          </span>
          <span className="mt-1 block text-[11px] leading-snug text-muted">{option.description}</span>
        </button>
      ))}
    </div>
  );
}

function SwitchRow({ checked, onChange, label, description }: { checked: boolean; onChange: (next: boolean) => void; label: string; description: string }) {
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

export default function AdminCustomisePage() {
  const { token } = useAdmin();
  const data = useQuery(api.adminSettings.getCustomisation, { token }) as Customisation | undefined;
  const update = useMutation(api.adminSettings.updateCustomisation);
  const [form, setForm] = useState<Customisation>(DEFAULTS);
  const [initialized, setInitialized] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data && !initialized) {
      setForm({
        ...DEFAULTS,
        ...data,
        defaultTheme: "light",
        allowThemeToggle: false,
        colors: { ...DEFAULTS.colors, ...(data.colors ?? {}) },
      });
      setInitialized(true);
    }
  }, [data, initialized]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const invalid = COLOR_FIELDS.find((field) => !/^#[0-9a-fA-F]{6}$/.test(form.colors[field.key]));
    if (invalid) {
      toast.error(`${invalid.label} must be a valid 6-digit hex colour (e.g. #1B97EA).`);
      return;
    }
    setSaving(true);
    try {
      await update({ token, input: { ...form, defaultTheme: "light", allowThemeToggle: false } });
      toast.success("Brand customisation saved");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save customisation."));
    } finally {
      setSaving(false);
    }
  };

  if (!data || !initialized) {
    return (
      <div className="space-y-6">
        <AdminPageHeader eyebrow="Brand" title="Customise the store" description="Tune typography, layout and colours across the storefront." />
        <Panel className="p-5"><LoadingBlock rows={8} /></Panel>
      </div>
    );
  }

  const radiusClass = form.radius === "pill" ? "rounded-full" : form.radius === "sharp" ? "rounded-none" : "rounded-2xl";
  const headingClass = form.headingFont === "inter" ? "font-sans" : "font-display";

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Brand"
        title="Customise the store"
        description="Tune typography, layout and colours across the storefront. Changes apply to every visitor after saving."
        actions={<Button type="button" variant="outline" size="sm" onClick={() => setForm(DEFAULTS)}><RotateCcw className="h-3.5 w-3.5" /> Reset to defaults</Button>}
      />

      <form onSubmit={submit} noValidate className="grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
        <div className="space-y-5">
          <Panel className="p-5">
            <h2 className="flex items-center gap-2 font-display text-xl font-extrabold text-fg"><Type className="h-5 w-5 text-plum" /> Typography</h2>
            <p className="text-xs text-muted">Outfit is a geometric display sans; Manrope is clean and readable.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Heading font">
                <Select value={form.headingFont} onChange={(event) => setForm((prev) => ({ ...prev, headingFont: event.target.value as Customisation["headingFont"] }))}>
                  <option value="bricolage">Outfit (display)</option>
                  <option value="inter">Manrope (modern sans)</option>
                </Select>
              </Field>
              <Field label="Body font">
                <Select value={form.bodyFont} onChange={(event) => setForm((prev) => ({ ...prev, bodyFont: event.target.value as Customisation["bodyFont"] }))}>
                  <option value="inter">Manrope (recommended for reading)</option>
                  <option value="bricolage">Outfit (display)</option>
                </Select>
              </Field>
            </div>
          </Panel>

          <Panel className="p-5">
            <h2 className="flex items-center gap-2 font-display text-xl font-extrabold text-fg"><Sparkles className="h-5 w-5 text-plum" /> Layout &amp; shapes</h2>
            <div className="mt-4 space-y-4">
              <Field label="Homepage hero layout">
                <RadioCards
                  value={form.heroLayout}
                  onChange={(next) => setForm((prev) => ({ ...prev, heroLayout: next }))}
                  options={[
                    { value: "editorial", label: "Editorial", description: "Large headline with staggered imagery." },
                    { value: "centered", label: "Centered", description: "Centered headline with imagery below." },
                    { value: "split", label: "Split", description: "Copy and imagery side by side." },
                  ]}
                />
              </Field>
              <Field label="Corner radius" hint="Affects buttons, cards and inputs across the site.">
                <RadioCards
                  value={form.radius}
                  onChange={(next) => setForm((prev) => ({ ...prev, radius: next }))}
                  options={[
                    { value: "soft", label: "Soft", description: "Rounded but not circular." },
                    { value: "pill", label: "Pill", description: "Fully rounded buttons and chips." },
                    { value: "sharp", label: "Sharp", description: "Editorial square corners." },
                  ]}
                />
              </Field>
            </div>
          </Panel>

          <Panel className="p-5">
            <h2 className="flex items-center gap-2 font-display text-xl font-extrabold text-fg"><Palette className="h-5 w-5 text-plum" /> Behaviour</h2>
            <div className="mt-4 space-y-3">
              <p className="rounded-xl border border-border bg-bg px-3 py-2.5 text-xs text-muted">
                The storefront uses the light cream theme only.
              </p>
              <SwitchRow checked={form.announcementTicker} onChange={(next) => setForm((prev) => ({ ...prev, announcementTicker: next }))} label="Animated announcement ticker" description="Scrolls the announcement bar text on the homepage and header. Off shows a static centered message." />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Announcement ticker speed">
                  <Select value={form.announcementTickerSpeed} onChange={(event) => setForm((prev) => ({ ...prev, announcementTickerSpeed: event.target.value as Customisation["announcementTickerSpeed"] }))}>
                    <option value="slow">Relaxed</option>
                    <option value="normal">Faster</option>
                  </Select>
                </Field>
                <Field label="Announcement ticker direction">
                  <Select value={form.announcementTickerDirection} onChange={(event) => setForm((prev) => ({ ...prev, announcementTickerDirection: event.target.value as Customisation["announcementTickerDirection"] }))}>
                    <option value="left">Right to left</option>
                    <option value="right">Left to right</option>
                  </Select>
                </Field>
              </div>
            </div>
          </Panel>

          <Panel className="p-5">
            <h2 className="flex items-center gap-2 font-display text-xl font-extrabold text-fg"><Palette className="h-5 w-5 text-plum" /> Brand colours</h2>
            <p className="text-xs text-muted">These five colours drive every surface, button and accent on the storefront.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {COLOR_FIELDS.map((field) => (
                <Field key={field.key} label={field.label} hint={field.hint}>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label={`${field.label} colour picker`}
                      value={/^#[0-9a-fA-F]{6}$/.test(form.colors[field.key]) ? form.colors[field.key] : "#000000"}
                      onChange={(event) => setForm((prev) => ({ ...prev, colors: { ...prev.colors, [field.key]: event.target.value.toUpperCase() } }))}
                      className="h-11 w-12 shrink-0 cursor-pointer rounded-xl border border-border bg-card p-1"
                    />
                    <input
                      type="text"
                      value={form.colors[field.key]}
                      onChange={(event) => setForm((prev) => ({ ...prev, colors: { ...prev.colors, [field.key]: event.target.value } }))}
                      maxLength={7}
                      spellCheck={false}
                      className="h-11 w-full rounded-xl border border-border bg-card px-3 font-mono text-sm font-bold uppercase text-fg outline-none focus:border-plum focus:ring-2 focus:ring-plum/20"
                    />
                  </div>
                </Field>
              ))}
            </div>
          </Panel>
        </div>

        <aside className="space-y-5 xl:sticky xl:top-24 xl:self-start">
          <Panel className="overflow-hidden p-0">
            <div className="border-b border-border px-5 py-4">
              <h2 className="font-display text-xl font-extrabold text-fg">Live preview</h2>
              <p className="text-xs text-muted">Approximate storefront style with your choices.</p>
            </div>
            <div className="p-4" style={{ background: form.colors.cream, color: form.colors.espresso }}>
              <div className="flex items-center justify-between">
                <span className={`${headingClass} text-base font-extrabold tracking-tight`}>FCOM</span>
                <span className={`${radiusClass} px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest`} style={{ background: form.colors.sunshine, color: form.colors.espresso }}>New</span>
              </div>
              <div className={`mt-5 ${form.heroLayout === "centered" ? "text-center" : ""} ${form.heroLayout === "split" ? "grid grid-cols-2 items-center gap-3" : ""}`}>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: form.colors.plum }}>Little looks, big joy</p>
                  <p className={`${headingClass} mt-1.5 text-2xl font-extrabold leading-[1.05] tracking-tight`}>
                    Comfort for every <span style={{ color: form.colors.plum }}>tiny adventure</span>
                  </p>
                  <div className={`mt-4 flex flex-wrap gap-2 ${form.heroLayout === "centered" ? "justify-center" : ""}`}>
                    <span className={`${radiusClass} px-3 py-1.5 text-[11px] font-bold`} style={{ background: form.colors.plum, color: form.colors.cream }}>Shop new arrivals</span>
                    <span className={`${radiusClass} border px-3 py-1.5 text-[11px] font-bold`} style={{ borderColor: form.colors.espresso, color: form.colors.espresso }}>Explore collections</span>
                  </div>
                </div>
                {form.heroLayout !== "editorial" ? (
                  <div className={`${radiusClass} mt-4 h-20 ${form.heroLayout === "split" ? "mt-0" : ""}`} style={{ background: `linear-gradient(135deg, ${form.colors.sunshine}, ${form.colors.crimson})` }} />
                ) : (
                  <div className="mt-4 flex gap-2">
                    <div className={`${radiusClass} h-20 flex-1`} style={{ background: `linear-gradient(135deg, ${form.colors.sunshine}, ${form.colors.crimson})` }} />
                    <div className={`${radiusClass} mt-4 h-20 w-16`} style={{ background: form.colors.plum }} />
                  </div>
                )}
              </div>
              <div className="mt-4 flex gap-2">
                {["Dresses", "Ethnic", "Sleepwear"].map((label) => (
                  <span key={label} className={`${radiusClass} border px-2 py-1 text-[10px] font-bold`} style={{ borderColor: `${form.colors.espresso}33`, color: form.colors.espresso }}>{label}</span>
                ))}
              </div>
              <div className={`${radiusClass} mt-4 flex items-center justify-between p-3`} style={{ background: form.colors.espresso, color: form.colors.cream }}>
                <span className="text-[11px] font-bold">Free shipping over ₹999</span>
                <span className={`${radiusClass} px-2 py-1 text-[9px] font-extrabold uppercase tracking-wider`} style={{ background: form.colors.crimson, color: form.colors.cream }}>Sale</span>
              </div>
            </div>
          </Panel>

          <Button type="submit" variant="plum" size="lg" className="w-full" loading={saving} disabled={saving}>
            <Save className="h-4 w-4" /> {saving ? "Saving…" : "Save customisation"}
          </Button>
          <p className="text-center text-[11px] text-muted">Storefront updates for all visitors right after saving.</p>
        </aside>
      </form>
    </div>
  );
}
