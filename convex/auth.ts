import { internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireAdmin, sha256Hex, writeAudit } from "./lib/auth";

export const getAdminForLoginInternal = internalQuery({
  args: { email: v.string() },
  handler: async (ctx, args) => {
    return ctx.db
      .query("adminUsers")
      .withIndex("by_email", (q) => q.eq("email", args.email))
      .unique();
  },
});

export const countAdminsInternal = internalQuery({
  args: {},
  handler: async (ctx) => {
    const admins = await ctx.db.query("adminUsers").take(1);
    return admins.length;
  },
});

export const getAdminByIdInternal = internalQuery({
  args: { adminId: v.id("adminUsers") },
  handler: async (ctx, args) => ctx.db.get("adminUsers", args.adminId),
});

export const requireAdminInternal = internalQuery({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    return {
      _id: admin._id,
      name: admin.name,
      email: admin.email,
      role: admin.role,
      passwordHash: admin.passwordHash,
      active: admin.active,
    };
  },
});

export const createFirstAdminInternal = internalMutation({
  args: {
    name: v.string(),
    email: v.string(),
    passwordHash: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db.query("adminUsers").take(1);
    if (existing.length > 0) {
      throw new Error("Admin setup is already complete. Please sign in instead.");
    }
    const now = Date.now();
    const adminId = await ctx.db.insert("adminUsers", {
      name: args.name,
      email: args.email,
      passwordHash: args.passwordHash,
      role: "owner",
      active: true,
      failedAttempts: 0,
      createdAt: now,
      updatedAt: now,
    });
    await writeAudit(
      ctx,
      { _id: adminId, name: args.name, email: args.email },
      "admin.bootstrap",
      "adminUsers",
      adminId,
      "Initial owner account created",
    );
    return adminId;
  },
});

export const createAdminInternal = internalMutation({
  args: {
    actorId: v.id("adminUsers"),
    actorName: v.string(),
    actorEmail: v.string(),
    name: v.string(),
    email: v.string(),
    passwordHash: v.string(),
    role: v.union(v.literal("owner"), v.literal("admin"), v.literal("staff")),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("adminUsers")
      .withIndex("by_email", (q) => q.eq("email", args.email))
      .unique();
    if (existing) throw new Error("An admin with that email already exists.");
    const now = Date.now();
    const adminId = await ctx.db.insert("adminUsers", {
      name: args.name,
      email: args.email,
      passwordHash: args.passwordHash,
      role: args.role,
      active: true,
      failedAttempts: 0,
      createdAt: now,
      updatedAt: now,
    });
    await writeAudit(
      ctx,
      { _id: args.actorId, name: args.actorName, email: args.actorEmail },
      "admin.create",
      "adminUsers",
      adminId,
      { email: args.email, role: args.role },
    );
    return adminId;
  },
});

export const recordLoginAttemptInternal = internalMutation({
  args: { adminId: v.id("adminUsers"), success: v.boolean() },
  handler: async (ctx, args) => {
    const admin = await ctx.db.get("adminUsers", args.adminId);
    if (!admin) return { locked: false };
    const now = Date.now();
    if (args.success) {
      await ctx.db.patch("adminUsers", admin._id, {
        failedAttempts: 0,
        lockedUntil: undefined,
        updatedAt: now,
      });
      return { locked: false };
    }
    const failedAttempts = admin.failedAttempts + 1;
    if (failedAttempts >= 5) {
      await ctx.db.patch("adminUsers", admin._id, {
        failedAttempts: 0,
        lockedUntil: now + 15 * 60 * 1000,
        updatedAt: now,
      });
      return { locked: true };
    }
    await ctx.db.patch("adminUsers", admin._id, { failedAttempts, updatedAt: now });
    return { locked: false };
  },
});

export const createSessionInternal = internalMutation({
  args: {
    adminId: v.id("adminUsers"),
    tokenHash: v.string(),
    expiresAt: v.number(),
    userAgent: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const admin = await ctx.db.get("adminUsers", args.adminId);
    if (!admin) throw new Error("Admin account not found.");
    await ctx.db.insert("adminSessions", {
      adminId: args.adminId,
      tokenHash: args.tokenHash,
      createdAt: Date.now(),
      expiresAt: args.expiresAt,
      userAgent: args.userAgent,
    });
    await ctx.db.patch("adminUsers", args.adminId, { lastLoginAt: Date.now() });
    await writeAudit(
      ctx,
      admin,
      "auth.login",
      "adminUsers",
      args.adminId,
      "Admin signed in",
    );
  },
});

export const updatePasswordInternal = internalMutation({
  args: {
    adminId: v.id("adminUsers"),
    passwordHash: v.string(),
    keepTokenHash: v.string(),
  },
  handler: async (ctx, args) => {
    const admin = await ctx.db.get("adminUsers", args.adminId);
    if (!admin) throw new Error("Admin account not found.");
    await ctx.db.patch("adminUsers", args.adminId, {
      passwordHash: args.passwordHash,
      updatedAt: Date.now(),
    });
    const sessions = await ctx.db
      .query("adminSessions")
      .withIndex("by_admin", (q) => q.eq("adminId", args.adminId))
      .take(100);
    for (const session of sessions) {
      if (session.tokenHash !== args.keepTokenHash && !session.revokedAt) {
        await ctx.db.patch("adminSessions", session._id, { revokedAt: Date.now() });
      }
    }
    await writeAudit(
      ctx,
      admin,
      "auth.change_password",
      "adminUsers",
      args.adminId,
      "Password changed; other sessions revoked",
    );
  },
});

export const revokeSessionInternal = internalMutation({
  args: { tokenHash: v.string() },
  handler: async (ctx, args) => {
    const session = await ctx.db
      .query("adminSessions")
      .withIndex("by_tokenHash", (q) => q.eq("tokenHash", args.tokenHash))
      .unique();
    if (session && !session.revokedAt) {
      await ctx.db.patch("adminSessions", session._id, { revokedAt: Date.now() });
    }
    return { ok: true };
  },
});

export const me = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    if (!args.token) return null;
    try {
      const { admin, session } = await requireAdmin(ctx, args.token);
      return {
        admin: {
          _id: admin._id,
          name: admin.name,
          email: admin.email,
          role: admin.role,
          lastLoginAt: admin.lastLoginAt,
        },
        expiresAt: session.expiresAt,
      };
    } catch {
      return null;
    }
  },
});

export const logout = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    if (args.token) {
      const tokenHash = await sha256Hex(args.token);
      const session = await ctx.db
        .query("adminSessions")
        .withIndex("by_tokenHash", (q) => q.eq("tokenHash", tokenHash))
        .unique();
      if (session && !session.revokedAt) {
        await ctx.db.patch("adminSessions", session._id, { revokedAt: Date.now() });
        const admin = await ctx.db.get("adminUsers", session.adminId);
        if (admin) {
          await writeAudit(ctx, admin, "auth.logout", "adminUsers", admin._id, "Admin signed out");
        }
      }
    }
    return { ok: true };
  },
});

export const listAdmins = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.token);
    if (admin.role === "staff") throw new Error("FORBIDDEN: Only owners and admins can view team accounts.");
    const admins = await ctx.db.query("adminUsers").take(50);
    return admins.map((a) => ({
      _id: a._id,
      name: a.name,
      email: a.email,
      role: a.role,
      active: a.active,
      lastLoginAt: a.lastLoginAt,
      createdAt: a.createdAt,
    }));
  },
});

export const recentAuditLogs = query({
  args: { token: v.string(), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const limit = Math.min(Math.max(args.limit ?? 20, 1), 100);
    return ctx.db.query("auditLogs").withIndex("by_created").order("desc").take(limit);
  },
});
