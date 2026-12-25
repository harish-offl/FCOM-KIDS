"use client";

import { api } from "@/convex/_generated/api";
import { useAdmin } from "@/components/admin/admin-provider";
import { AdminPageHeader, Badge, Button, LoadingBlock, Panel, SearchInput, getErrorMessage } from "@/components/admin/kit";
import { useMutation, useQuery } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import { CheckCheck, ChevronDown, ChevronUp, Inbox, Mail, MailOpen, MailPlus, Phone, Reply, Send, Trash2, UserRound, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

type MessageStatus = "new" | "read" | "replied";
type Message = {
  _id: Id<"messages">;
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
  status: MessageStatus;
  createdAt: number;
  updatedAt: number;
  repliedAt?: number;
};
type MessageResponse = {
  messages: Message[];
  summary: { new: number; read: number; replied: number };
};
type Subscriber = {
  _id: Id<"newsletterSubscribers">;
  email: string;
  name?: string;
  status: "subscribed" | "unsubscribed";
  source?: string;
  createdAt: number;
};

const TABS: { key: "all" | MessageStatus; label: string }[] = [
  { key: "all", label: "All" },
  { key: "new", label: "New" },
  { key: "read", label: "Read" },
  { key: "replied", label: "Replied" },
];

function formatWhen(ts: number) {
  return new Date(ts).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
}

export default function AdminMessagesPage() {
  const { token } = useAdmin();
  const [tab, setTab] = useState<"all" | MessageStatus>("new");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Id<"messages"> | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<Id<"messages"> | null>(null);

  const data = useQuery(api.adminMessages.list, {
    token,
    status: tab === "all" ? undefined : tab,
    search: search.trim() || undefined,
  }) as MessageResponse | undefined;
  const subscribers = useQuery(api.adminMessages.subscribers, { token }) as Subscriber[] | undefined;
  const setStatus = useMutation(api.adminMessages.setStatus);
  const remove = useMutation(api.adminMessages.remove);

  const counts = useMemo(() => {
    if (!data) return { all: 0, new: 0, read: 0, replied: 0 };
    const s = data.summary;
    return { all: s.new + s.read + s.replied, ...s };
  }, [data]);

  const act = async (message: Message, status: MessageStatus) => {
    if (busyId) return;
    setBusyId(message._id);
    try {
      await setStatus({ token, messageId: message._id, status });
      toast.success(status === "replied" ? "Marked as replied" : status === "read" ? "Marked as read" : "Moved back to new");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not update message."));
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async (id: Id<"messages">) => {
    if (busyId) return;
    setBusyId(id);
    try {
      await remove({ token, messageId: id });
      toast.success("Message deleted");
      setDeleteId(null);
      if (expanded === id) setExpanded(null);
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not delete message."));
    } finally {
      setBusyId(null);
    }
  };

  const toggleExpand = (message: Message) => {
    setExpanded((prev) => (prev === message._id ? null : message._id));
    if (message.status === "new") void act(message, "read");
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Inbox"
        title="Messages and subscribers"
        description="Enquiries from the contact form and everyone who joined your newsletter. Mark messages as you work through them."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-3xl border border-border bg-card p-5">
          <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted"><Mail className="h-4 w-4 text-plum" /> New messages</span>
          <p className="mt-2 font-display text-4xl font-extrabold text-fg">{counts.new}</p>
          <p className="mt-1 text-xs text-muted">Not opened yet.</p>
        </div>
        <div className="rounded-3xl border border-border bg-card p-5">
          <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted"><MailOpen className="h-4 w-4 text-sky-600" /> In progress</span>
          <p className="mt-2 font-display text-4xl font-extrabold text-fg">{counts.read}</p>
          <p className="mt-1 text-xs text-muted">Read but not replied.</p>
        </div>
        <div className="rounded-3xl border border-border bg-card p-5">
          <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted"><CheckCheck className="h-4 w-4 text-emerald-600" /> Replied</span>
          <p className="mt-2 font-display text-4xl font-extrabold text-fg">{counts.replied}</p>
          <p className="mt-1 text-xs text-muted">Closed the loop with the customer.</p>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.35fr_0.65fr]">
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
            <SearchInput value={search} onChange={setSearch} placeholder="Search name, email, subject or text…" className="w-full sm:max-w-xs" />
          </div>

          <div className="mt-5">
            {data === undefined ? (
              <LoadingBlock rows={5} />
            ) : data.messages.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border p-10 text-center">
                <Inbox className="h-7 w-7 text-muted" />
                <p className="text-sm font-bold text-fg">{search.trim() ? "No messages match your search." : tab === "new" ? "Inbox zero — no new messages." : "No messages in this view."}</p>
                <p className="text-xs text-muted">New enquiries from the contact page will land here.</p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {data.messages.map((message) => {
                  const open = expanded === message._id;
                  const busy = busyId === message._id;
                  return (
                    <li key={message._id} className={`rounded-2xl border transition ${open ? "border-plum/50 bg-plum/5" : "border-border bg-bg/30"}`}>
                      <button type="button" onClick={() => toggleExpand(message)} aria-expanded={open} className="flex w-full items-start gap-3 p-4 text-left">
                        <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${message.status === "new" ? "bg-plum text-cream" : "bg-bg text-muted"}`}>
                          {message.status === "new" ? <Mail className="h-4 w-4" /> : message.status === "replied" ? <CheckCheck className="h-4 w-4" /> : <MailOpen className="h-4 w-4" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className={`text-sm ${message.status === "new" ? "font-extrabold text-fg" : "font-bold text-fg/90"}`}>{message.name}</span>
                            <Badge className={message.status === "new" ? "border-plum/30 bg-plum/10 text-plum" : message.status === "replied" ? "border-emerald-600/30 bg-emerald-600/10 text-emerald-700" : "border-border bg-bg text-muted"}>
                              {message.status}
                            </Badge>
                            <span className="text-[11px] text-muted">{formatWhen(message.createdAt)}</span>
                          </span>
                          <span className="mt-0.5 block truncate text-xs font-semibold text-fg/80">{message.subject?.trim() || "(No subject)"}</span>
                          {!open ? <span className="mt-0.5 block truncate text-xs text-muted">{message.message}</span> : null}
                        </span>
                        {open ? <ChevronUp className="mt-1 h-4 w-4 shrink-0 text-muted" /> : <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-muted" />}
                      </button>

                      {open ? (
                        <div className="border-t border-border/70 px-4 pb-4 pt-3">
                          <p className="whitespace-pre-line text-sm leading-relaxed text-fg">{message.message}</p>
                          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
                            <a href={`mailto:${message.email}`} className="inline-flex items-center gap-1.5 font-semibold text-plum hover:underline"><Mail className="h-3.5 w-3.5" /> {message.email}</a>
                            {message.phone ? <a href={`tel:${message.phone}`} className="inline-flex items-center gap-1.5 font-semibold text-fg hover:underline"><Phone className="h-3.5 w-3.5" /> {message.phone}</a> : null}
                            <span className="inline-flex items-center gap-1.5"><UserRound className="h-3.5 w-3.5" /> {message.name}</span>
                            {message.repliedAt ? <span>Replied {formatWhen(message.repliedAt)}</span> : null}
                          </div>

                          {deleteId === message._id ? (
                            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-crimson/30 bg-crimson/8 p-3">
                              <p className="flex-1 text-xs font-bold text-fg">Delete this message permanently?</p>
                              <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setDeleteId(null)}>Cancel</Button>
                              <Button type="button" size="sm" variant="plum" className="bg-crimson hover:bg-crimson/90" loading={busy} disabled={busy} onClick={() => confirmDelete(message._id)}>Delete</Button>
                            </div>
                          ) : (
                            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
                              <Button asChild size="sm" variant="plum">
                                <a href={`mailto:${message.email}?subject=${encodeURIComponent(`Re: ${message.subject?.trim() || "Your enquiry to FCOM"}`)}`} onClick={() => { if (message.status !== "replied") void act(message, "replied"); }}>
                                  <Reply className="h-3.5 w-3.5" /> Reply by email
                                </a>
                              </Button>
                              {message.status !== "replied" ? (
                                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => act(message, "replied")}><CheckCheck className="h-3.5 w-3.5" /> Mark replied</Button>
                              ) : null}
                              {message.status !== "new" ? (
                                <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => act(message, "new")}><Mail className="h-3.5 w-3.5" /> Mark unread</Button>
                              ) : null}
                              <Button type="button" size="sm" variant="ghost" className="ml-auto text-crimson hover:bg-crimson/10 hover:text-crimson" disabled={busy} onClick={() => setDeleteId(message._id)}>
                                <Trash2 className="h-3.5 w-3.5" /> Delete
                              </Button>
                            </div>
                          )}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </Panel>

        <aside className="xl:sticky xl:top-24 xl:self-start">
          <Panel className="p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-xl font-extrabold text-fg"><Users className="h-5 w-5 text-plum" /> Newsletter subscribers</h2>
              {subscribers ? <Badge className="border-border bg-bg text-muted">{subscribers.filter((s) => s.status === "subscribed").length} active</Badge> : null}
            </div>
            <p className="mt-1 text-xs text-muted">People who opted in for new arrivals and offers.</p>
            <div className="mt-4">
              {subscribers === undefined ? (
                <LoadingBlock rows={4} />
              ) : subscribers.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border p-6 text-center">
                  <MailPlus className="mx-auto h-6 w-6 text-muted" />
                  <p className="mt-2 text-xs font-bold text-fg">No subscribers yet</p>
                  <p className="mt-0.5 text-[11px] text-muted">Signups from the homepage newsletter box appear here.</p>
                </div>
              ) : (
                <ul className="max-h-[28rem] space-y-1.5 overflow-y-auto pr-1">
                  {subscribers.map((sub) => (
                    <li key={sub._id} className="flex items-start justify-between gap-2 rounded-xl border border-border bg-bg/40 px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-fg">{sub.name?.trim() || sub.email}</p>
                        {sub.name?.trim() ? <p className="truncate text-[11px] text-muted">{sub.email}</p> : null}
                        <p className="mt-0.5 text-[10px] text-muted">Joined {new Date(sub.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}{sub.source ? ` · ${sub.source}` : ""}</p>
                      </div>
                      <Badge className={sub.status === "subscribed" ? "border-emerald-600/30 bg-emerald-600/10 text-emerald-700" : "border-border bg-bg text-muted"}>{sub.status}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {subscribers && subscribers.length > 0 ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4 w-full"
                onClick={() => {
                  const emails = subscribers.filter((s) => s.status === "subscribed").map((s) => s.email).join(", ");
                  void navigator.clipboard.writeText(emails);
                  toast.success("Active subscriber emails copied to clipboard");
                }}
              >
                <Send className="h-3.5 w-3.5" /> Copy active emails
              </Button>
            ) : null}
          </Panel>
        </aside>
      </div>
    </div>
  );
}
