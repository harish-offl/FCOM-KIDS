"use client";

import { BannersEditor } from "@/components/admin/content-banners";
import { CollectionsEditor } from "@/components/admin/content-collections";
import { HomepageEditor } from "@/components/admin/content-homepage";
import { AdminPageHeader } from "@/components/admin/kit";
import { useAdmin } from "@/components/admin/admin-provider";
import { FileText, Layers, Megaphone } from "lucide-react";
import { useState } from "react";

const TABS = [
  { key: "homepage", label: "Homepage", icon: FileText },
  { key: "banners", label: "Banners", icon: Megaphone },
  { key: "collections", label: "Collections", icon: Layers },
] as const;

export default function AdminContentPage() {
  const { token } = useAdmin();
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("homepage");

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Storefront"
        title="Homepage and content"
        description="Edit the homepage story, schedule promotional banners and curate product collections — no code needed."
      />

      <div className="inline-flex flex-wrap rounded-full border border-border bg-card p-1">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${tab === key ? "bg-plum text-cream" : "text-muted hover:text-fg"}`}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {tab === "homepage" ? <HomepageEditor token={token} /> : null}
      {tab === "banners" ? <BannersEditor token={token} /> : null}
      {tab === "collections" ? <CollectionsEditor token={token} /> : null}
    </div>
  );
}
