"use client";

import { api } from "@/convex/_generated/api";
import { useAdmin } from "@/components/admin/admin-provider";
import { AdminPageHeader, Badge, Button, LoadingBlock, Modal, Panel, SearchInput, getErrorMessage } from "@/components/admin/kit";
import { useMutation, useQuery } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import { CheckCircle2, Clock, MessageSquareQuote, ShieldAlert, Star, Trash2, XCircle } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

type ReviewStatus = "pending" | "approved" | "rejected";

type Review = {
  _id: Id<"reviews">;
  productId: Id<"products">;
  productName: string;
  customerName: string;
  customerEmail?: string;
  rating: number;
  title?: string;
  body: string;
  status: ReviewStatus;
  createdAt: number;
  updatedAt: number;
  moderatedAt?: number;
};

type Response = {
  reviews: Review[];
  summary: { pending: number; approved: number; rejected: number };
};

const TABS: { key: "all" | ReviewStatus; label: string }[] = [
  { key: "all", label: "All reviews" },
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
];

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`h-3.5 w-3.5 ${n <= rating ? "fill-sunshine text-sunshine" : "text-fg/20"}`} />
      ))}
    </span>
  );
}

function statusTone(status: ReviewStatus) {
  if (status === "approved") return "border-emerald-600/30 bg-emerald-600/10 text-emerald-700";
  if (status === "rejected") return "border-crimson/30 bg-crimson/10 text-crimson";
  return "border-sunshine/50 bg-sunshine/15 text-espresso";
}

export default function AdminReviewsPage() {
  const { token } = useAdmin();
  const [tab, setTab] = useState<"all" | ReviewStatus>("pending");
  const [search, setSearch] = useState("");
  const data = useQuery(api.adminReviews.list, {
    token,
    status: tab === "all" ? undefined : tab,
    search: search.trim() || undefined,
  }) as Response | undefined;
  const setStatus = useMutation(api.adminReviews.setStatus);
  const remove = useMutation(api.adminReviews.remove);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Review | null>(null);
  const [deleting, setDeleting] = useState(false);

  const counts = useMemo(() => {
    if (!data) return { all: 0, pending: 0, approved: 0, rejected: 0 };
    const s = data.summary;
    return { all: s.pending + s.approved + s.rejected, ...s };
  }, [data]);

  const moderate = async (review: Review, status: ReviewStatus) => {
    if (busyId) return;
    setBusyId(review._id);
    try {
      await setStatus({ token, reviewId: review._id, status });
      toast.success(status === "approved" ? "Review approved and published" : status === "rejected" ? "Review rejected" : "Review moved back to pending");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not update review."));
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await remove({ token, reviewId: deleteTarget._id });
      toast.success("Review deleted");
      setDeleteTarget(null);
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not delete review."));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Social proof"
        title="Reviews"
        description="Moderate customer reviews before they appear on product pages. Approved reviews power the storefront ratings."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <button type="button" onClick={() => setTab("pending")} className={`rounded-3xl border p-5 text-left transition ${tab === "pending" ? "border-plum bg-plum/8 ring-2 ring-plum/20" : "border-border bg-card hover:border-plum/40"}`}>
          <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted"><Clock className="h-4 w-4 text-sunshine" /> Awaiting moderation</span>
          <p className="mt-2 font-display text-4xl font-extrabold text-fg">{counts.pending}</p>
          <p className="mt-1 text-xs text-muted">Approve or reject to keep the store trustworthy.</p>
        </button>
        <div className="rounded-3xl border border-border bg-card p-5">
          <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> Published</span>
          <p className="mt-2 font-display text-4xl font-extrabold text-fg">{counts.approved}</p>
          <p className="mt-1 text-xs text-muted">Visible on product pages right now.</p>
        </div>
        <div className="rounded-3xl border border-border bg-card p-5">
          <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted"><XCircle className="h-4 w-4 text-crimson" /> Rejected</span>
          <p className="mt-2 font-display text-4xl font-extrabold text-fg">{counts.rejected}</p>
          <p className="mt-1 text-xs text-muted">Hidden from customers.</p>
        </div>
      </div>

      <Panel className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap rounded-full border border-border bg-bg p-1">
            {TABS.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${tab === item.key ? "bg-plum text-cream" : "text-muted hover:text-fg"}`}
              >
                {item.label} <span className="opacity-70">({counts[item.key]})</span>
              </button>
            ))}
          </div>
          <SearchInput value={search} onChange={setSearch} placeholder="Search product, customer or text…" className="w-full sm:max-w-xs" />
        </div>

        <div className="mt-5">
          {data === undefined ? (
            <LoadingBlock rows={5} />
          ) : data.reviews.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border p-10 text-center">
              <MessageSquareQuote className="h-7 w-7 text-muted" />
              <p className="text-sm font-bold text-fg">{search.trim() ? "No reviews match your search." : tab === "pending" ? "No reviews waiting for moderation." : "No reviews here yet."}</p>
              <p className="text-xs text-muted">Customers can leave reviews from product pages after purchase.</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {data.reviews.map((review) => {
                const busy = busyId === review._id;
                return (
                  <li key={review._id} className="rounded-2xl border border-border bg-bg/30 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Stars rating={review.rating} />
                          <Badge className={statusTone(review.status)}>{review.status}</Badge>
                          <span className="text-[11px] text-muted">{new Date(review.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
                        </div>
                        <p className="mt-1.5 text-sm font-bold text-fg">
                          {review.title?.trim() ? `${review.title} — ` : ""}
                          <span className="text-xs font-semibold text-plum">{review.productName}</span>
                        </p>
                        <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-fg/90">{review.body}</p>
                        <p className="mt-2 text-[11px] text-muted">
                          By <span className="font-bold text-fg">{review.customerName}</span>
                          {review.customerEmail ? ` · ${review.customerEmail}` : ""}
                          {review.moderatedAt ? ` · Moderated ${new Date(review.moderatedAt).toLocaleDateString("en-IN")}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
                      {review.status !== "approved" ? (
                        <Button type="button" size="sm" variant="plum" loading={busy} disabled={busy} onClick={() => moderate(review, "approved")}>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </Button>
                      ) : null}
                      {review.status !== "rejected" ? (
                        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => moderate(review, "rejected")}>
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </Button>
                      ) : null}
                      {review.status !== "pending" ? (
                        <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => moderate(review, "pending")}>
                          <Clock className="h-3.5 w-3.5" /> Move to pending
                        </Button>
                      ) : null}
                      <Button type="button" size="sm" variant="ghost" className="ml-auto text-crimson hover:bg-crimson/10 hover:text-crimson" disabled={busy} onClick={() => setDeleteTarget(review)}>
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Panel>

      <Modal
        open={deleteTarget != null}
        onOpenChange={() => (!deleting ? setDeleteTarget(null) : undefined)}
        title="Delete this review?"
        description="This cannot be undone. The review will be permanently removed."
        size="sm"
      >
        {deleteTarget ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-2xl border border-crimson/30 bg-crimson/8 p-3">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-crimson" />
              <div className="text-xs leading-relaxed text-fg">
                <p className="font-bold">{deleteTarget.customerName} · {deleteTarget.rating}★</p>
                <p className="mt-0.5 line-clamp-3 text-muted">{deleteTarget.body}</p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)} disabled={deleting}>Keep review</Button>
              <Button type="button" variant="plum" className="bg-crimson hover:bg-crimson/90" loading={deleting} disabled={deleting} onClick={confirmDelete}>
                <Trash2 className="h-4 w-4" /> Delete permanently
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
