import { mutation } from "./_generated/server";
import { v } from "convex/values";
import { digitsOnly, isEmail, normalizeEmail } from "./lib/auth";

export const submit = mutation({
  args: {
    name: v.string(),
    email: v.string(),
    phone: v.optional(v.string()),
    subject: v.optional(v.string()),
    message: v.string(),
  },
  handler: async (ctx, args) => {
    const name = args.name.trim();
    if (name.length < 2 || name.length > 80) throw new Error("Please enter your name.");
    const email = normalizeEmail(args.email);
    if (!isEmail(email)) throw new Error("Please enter a valid email address.");
    let phone: string | undefined;
    if (args.phone?.trim()) {
      const digits = digitsOnly(args.phone).slice(-10);
      if (!/^[6-9]\d{9}$/.test(digits)) throw new Error("Please enter a valid 10-digit mobile number.");
      phone = digits;
    }
    const message = args.message.trim();
    if (message.length < 5 || message.length > 2000) {
      throw new Error("Message must be between 5 and 2000 characters.");
    }
    const subject = args.subject?.trim().slice(0, 120) || undefined;
    const now = Date.now();
    const messageId = await ctx.db.insert("messages", {
      name,
      email,
      phone,
      subject,
      message,
      status: "new",
      createdAt: now,
      updatedAt: now,
    });
    return { ok: true, messageId };
  },
});

export const subscribeNewsletter = mutation({
  args: {
    email: v.string(),
    name: v.optional(v.string()),
    source: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.email);
    if (!isEmail(email)) throw new Error("Please enter a valid email address.");
    const name = args.name?.trim().slice(0, 80) || undefined;
    const source = args.source?.trim().slice(0, 60) || "footer";
    const now = Date.now();
    const existing = await ctx.db
      .query("newsletterSubscribers")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();
    if (existing) {
      await ctx.db.patch("newsletterSubscribers", existing._id, {
        status: "subscribed",
        name: name ?? existing.name,
        source,
        updatedAt: now,
      });
    } else {
      await ctx.db.insert("newsletterSubscribers", {
        email,
        name,
        status: "subscribed",
        source,
        createdAt: now,
        updatedAt: now,
      });
    }
    return { ok: true, message: "You're on the list! Watch out for new drops and offers." };
  },
});
