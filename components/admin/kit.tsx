"use client";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Badge, Button, Input, Skeleton, Textarea } from "@/components/ui";
import { cn } from "@/lib/utils";
import { useMutation } from "convex/react";
import { AlertTriangle, ImagePlus, Loader2, UploadCloud, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui";

export function getErrorMessage(error: unknown, fallback = "Something went wrong. Please try again.") {
  if (error instanceof Error) {
    return error.message
      .replace(/^\[CONVEX[^\]]*\]\s*/i, "")
      .replace(/^Uncaught Error:\s*/i, "")
      .replace(/^Server Error:\s*/i, "")
      .trim() || fallback;
  }
  if (typeof error === "string") return error;
  return fallback;
}

export function AdminPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow ? <p className="eyebrow text-plum">{eyebrow}</p> : null}
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-fg sm:text-4xl">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-sm text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Panel({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("rounded-[1.4rem] border border-border bg-card shadow-sm", className)}>{children}</div>;
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "default",
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: React.ReactNode;
  tone?: "default" | "plum" | "sunshine" | "crimson" | "success";
}) {
  const tones: Record<string, string> = {
    default: "bg-fg/5 text-fg",
    plum: "bg-plum/12 text-plum",
    sunshine: "bg-sunshine/25 text-espresso",
    crimson: "bg-crimson/12 text-crimson",
    success: "bg-emerald-600/12 text-emerald-700",
  };
  return (
    <div className="rounded-[1.4rem] border border-border bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">{label}</p>
          <p className="mt-1.5 truncate font-display text-3xl font-extrabold tracking-tight text-fg">{value}</p>
          {hint ? <p className="mt-1 text-[11px] leading-snug text-muted">{hint}</p> : null}
        </div>
        {icon ? <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", tones[tone])}>{icon}</span> : null}
      </div>
    </div>
  );
}

export function LoadingBlock({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} className="h-14 w-full rounded-xl" />
      ))}
    </div>
  );
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[1.4rem] border border-dashed border-crimson/40 bg-crimson/5 px-5 py-10 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-crimson/10 text-crimson"><AlertTriangle className="h-5 w-5" /></span>
      <div>
        <p className="font-display text-lg font-extrabold text-fg">Couldn’t load this view</p>
        <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted">{message}</p>
      </div>
      {onRetry ? <Button type="button" variant="outline" size="sm" onClick={onRetry}>Try again</Button> : null}
    </div>
  );
}

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  const sizes: Record<string, string> = {
    sm: "max-w-md",
    md: "max-w-xl",
    lg: "max-w-3xl",
    xl: "max-w-5xl",
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn("max-h-[90vh] w-[calc(100%-1.5rem)] overflow-y-auto rounded-[1.4rem] border border-border bg-card p-0", sizes[size])}>
        <DialogHeader className="border-b border-border px-5 py-4 sm:px-6">
          <DialogTitle className="font-display text-2xl font-extrabold text-fg">{title}</DialogTitle>
          {description ? <DialogDescription className="text-xs text-muted">{description}</DialogDescription> : null}
        </DialogHeader>
        <DialogBody className="px-5 py-5 sm:px-6">{children}</DialogBody>
        {footer ? <DialogFooter className="border-t border-border bg-bg/40 px-5 py-4 sm:px-6">{footer}</DialogFooter> : null}
      </DialogContent>
    </Dialog>
  );
}

export function Field({
  label,
  hint,
  required,
  children,
  className,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-muted">
        {label} {required ? <span className="text-crimson">*</span> : null}
      </span>
      <span className="mt-1.5 block">{children}</span>
      {hint ? <span className="mt-1 block text-[11px] leading-snug text-muted">{hint}</span> : null}
    </label>
  );
}

export { Input, Textarea, Button, Badge, Skeleton, cn };

export function SearchInput({
  value,
  onChange,
  placeholder = "Search…",
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <Input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="pl-9" />
    </div>
  );
}

export type AdminImage = {
  storageId?: string;
  url?: string;
  alt?: string;
  previewUrl?: string;
  resolvedUrl?: string;
};

export function imagePreview(image?: AdminImage | null) {
  if (!image) return undefined;
  return image.previewUrl || image.resolvedUrl || image.url || undefined;
}

export function toImagePayload(image: AdminImage): { storageId?: Id<"_storage">; url?: string; alt?: string } {
  const payload: { storageId?: Id<"_storage">; url?: string; alt?: string } = {};
  if (image.storageId) payload.storageId = image.storageId as Id<"_storage">;
  if (image.url?.trim()) payload.url = image.url.trim();
  if (image.alt?.trim()) payload.alt = image.alt.trim();
  return payload;
}

export function ImageField({
  label,
  value,
  onChange,
  token,
  hint,
  className,
}: {
  label: string;
  value: AdminImage | undefined;
  onChange: (next: AdminImage | undefined) => void;
  token: string;
  hint?: string;
  className?: string;
}) {
  const generateUploadUrl = useMutation(api.files.generateAdminUploadUrl);
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const preview = imagePreview(value);

  const upload = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error("Image must be under 8 MB.");
      return;
    }
    setUploading(true);
    try {
      const postUrl = await generateUploadUrl({ token });
      const result = await fetch(postUrl, {
        method: "POST",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      if (!result.ok) throw new Error("Upload failed. Please try again.");
      const json = (await result.json()) as { storageId?: string };
      if (!json.storageId) throw new Error("Upload did not return a file id.");
      onChange({ ...value, storageId: json.storageId, url: undefined, previewUrl: URL.createObjectURL(file) });
      toast.success("Image uploaded");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not upload image."));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className={className}>
      <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-muted">{label}</span>
      <div className="mt-1.5 flex gap-3">
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-border bg-bg">
          {preview ? (
            <>
              <img src={preview} alt={value?.alt || label} className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => onChange(undefined)}
                className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-espresso/80 text-cream"
                aria-label={`Remove ${label}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <ImagePlus className="h-6 w-6 text-muted" />
          )}
          {uploading ? (
            <span className="absolute inset-0 flex items-center justify-center bg-espresso/60 text-cream"><Loader2 className="h-5 w-5 animate-spin" /></span>
          ) : null}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" loading={uploading} onClick={() => inputRef.current?.click()}>
              <UploadCloud className="h-3.5 w-3.5" /> Upload image
            </Button>
            {value ? (
              <Button type="button" variant="ghost" size="sm" onClick={() => onChange(undefined)}>Remove</Button>
            ) : null}
          </div>
          <Input
            value={value?.url ?? ""}
            onChange={(event) => onChange(event.target.value.trim() ? { url: event.target.value, alt: value?.alt } : undefined)}
            placeholder="…or paste an image URL"
            className="h-9 text-xs"
          />
          {hint ? <p className="text-[11px] leading-snug text-muted">{hint}</p> : null}
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void upload(file);
              event.target.value = "";
            }}
          />
        </div>
      </div>
    </div>
  );
}
