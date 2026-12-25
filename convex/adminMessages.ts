import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireAdmin, writeAudit } from "./lib/auth";
import { messageStatusValidator } from "./lib/validators";

export const list = query({
  args: {
    token: v.string(),
    status: v.optional(messageStatusValidator),
    search: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const rows = await ctx.db.query("messages").order("desc").take(400);
    const search = (args.search ?? "").trim().toLowerCase();
    const messages = rows
      .filter((m) => {
        if (args.status && m.status !== args.status) return false;
        if (!search) return true;
        const hay = `${m.name} ${m.email} ${m.phone ?? ""} ${m.subject ?? ""} ${m.message}`.toLowerCase();
        return hay.includes(search);
      })
      .sort((a, b) => b.createdAt - a.createdAt);
    return {
      messages,
      summary: {
        new: rows.filter((m) => m.status === "new").length,
        read: rows.filter((m) => m.status === "read").length,
        replied: rows.filter((m) => m.status === "replied").length,
      },
    };
  },
});

export const setStatus = mutation({
  args: {
    token: v.string(),
    messageId: v.id("messages"),
    status: messageStatusValidator,
  },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const message = await ctx.db.get("messages", args.messageId);
    if (!message) throw new Error("Message not found.");
    const now = Date.now();
    await ctx.db.patch("messages", message._id, {
      status: args.status,
      repliedAt: args.status === "replied" ? now : message.repliedAt,
      updatedAt: now,
    });
    await writeAudit(ctx, admin, "message.status", "messages", message._id, {
      from: message.status,
      to: args.status,
    });
    return { ok: true };
  },
});

export const remove = mutation({
  args: { token: v.string(), messageId: v.id("messages") },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    const message = await ctx.db.get("messages", args.messageId);
    if (!message) throw new Error("Message not found.");
    await ctx.db.delete("messages", message._id);
    await writeAudit(ctx, admin, "message.delete", "messages", message._id, {
      from: message.email,
      subject: message.subject,
    });
    return { ok: true };
  },
});

export const subscribers = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const rows = await ctx.db.query("newsletterSubscribers").take(500);
    return rows.sort((a, b) => b.createdAt - a.createdAt);
  },
});
