"use node";

import { action, internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const SCRYPT_KEYLEN = 64;
const SESSION_TTL = 7 * 24 * 60 * 60 * 1000;
const DUMMY_HASH = `scrypt:${randomBytes(16).toString("hex")}:${randomBytes(SCRYPT_KEYLEN).toString("hex")}`;

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, SCRYPT_KEYLEN).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hash] = parts;
  const candidate = scryptSync(password, salt, SCRYPT_KEYLEN);
  let expected: Buffer;
  try {
    expected = Buffer.from(hash, "hex");
  } catch {
    return false;
  }
  if (candidate.length !== expected.length) return false;
  return timingSafeEqual(candidate, expected);
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function validatePassword(password: string) {
  if (typeof password !== "string" || password.length < 8) {
    throw new Error("Password must be at least 8 characters long.");
  }
  if (password.length > 128) throw new Error("Password is too long.");
}

function validateEmail(email: string) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Error("Enter a valid email address.");
}

export const login = action({
  args: {
    email: v.string(),
    password: v.string(),
    userAgent: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<{
    token: string;
    expiresAt: number;
    admin: { _id: string; name: string; email: string; role: "owner" | "admin" | "staff" };
  }> => {
    const email = args.email.trim().toLowerCase();
    if (!email || !args.password) throw new Error("Email and password are required.");
    const admin = await ctx.runQuery(internal.auth.getAdminForLoginInternal, { email });
    if (!admin) {
      verifyPassword(args.password, DUMMY_HASH);
      throw new Error("Invalid email or password.");
    }
    if (admin.lockedUntil && admin.lockedUntil > Date.now()) {
      const minutes = Math.max(1, Math.ceil((admin.lockedUntil - Date.now()) / 60000));
      throw new Error(`Too many failed attempts. Account is locked for ${minutes} more minute(s).`);
    }
    if (!admin.active) throw new Error("This admin account has been deactivated.");
    if (!verifyPassword(args.password, admin.passwordHash)) {
      const result = await ctx.runMutation(internal.auth.recordLoginAttemptInternal, {
        adminId: admin._id,
        success: false,
      });
      if (result.locked) {
        throw new Error("Too many failed attempts. Account locked for 15 minutes.");
      }
      throw new Error("Invalid email or password.");
    }
    await ctx.runMutation(internal.auth.recordLoginAttemptInternal, {
      adminId: admin._id,
      success: true,
    });
    const token = randomBytes(32).toString("hex");
    const expiresAt = Date.now() + SESSION_TTL;
    await ctx.runMutation(internal.auth.createSessionInternal, {
      adminId: admin._id,
      tokenHash: sha256(token),
      expiresAt,
      userAgent: args.userAgent,
    });
    return {
      token,
      expiresAt,
      admin: { _id: admin._id, name: admin.name, email: admin.email, role: admin.role },
    };
  },
});

/** Internal: run once from the CLI or dashboard to create the first owner. */
export const bootstrapAdmin = internalAction({
  args: { name: v.string(), email: v.string(), password: v.string() },
  handler: async (ctx, args): Promise<{ adminId: string }> => {
    const name = args.name.trim();
    const email = args.email.trim().toLowerCase();
    if (name.length < 2) throw new Error("Enter the admin's full name.");
    validateEmail(email);
    validatePassword(args.password);
    const count = await ctx.runQuery(internal.auth.countAdminsInternal, {});
    if (count > 0) throw new Error("Admin setup is already complete. Please sign in instead.");
    const adminId: string = await ctx.runMutation(internal.auth.createFirstAdminInternal, {
      name,
      email,
      passwordHash: hashPassword(args.password),
    });
    return { adminId };
  },
});

export const createAdmin = action({
  args: {
    token: v.string(),
    name: v.string(),
    email: v.string(),
    password: v.string(),
    role: v.union(v.literal("owner"), v.literal("admin"), v.literal("staff")),
  },
  handler: async (ctx, args): Promise<{ adminId: string }> => {
    const actor: {
      _id: string;
      name: string;
      email: string;
      role: "owner" | "admin" | "staff";
      passwordHash: string;
      active: boolean;
    } = await ctx.runQuery(internal.auth.requireAdminInternal, { token: args.token });
    if (actor.role === "staff") throw new Error("FORBIDDEN: Only owners and admins can add team members.");
    if (args.role === "owner" && actor.role !== "owner") {
      throw new Error("FORBIDDEN: Only an owner can create another owner.");
    }
    const name = args.name.trim();
    const email = args.email.trim().toLowerCase();
    if (name.length < 2) throw new Error("Enter the team member's full name.");
    validateEmail(email);
    validatePassword(args.password);
    const adminId: string = await ctx.runMutation(internal.auth.createAdminInternal, {
      actorId: actor._id as never,
      actorName: actor.name,
      actorEmail: actor.email,
      name,
      email,
      passwordHash: hashPassword(args.password),
      role: args.role,
    });
    return { adminId };
  },
});

export const changeOwnPassword = action({
  args: { token: v.string(), currentPassword: v.string(), newPassword: v.string() },
  handler: async (ctx, args) => {
    const actor = await ctx.runQuery(internal.auth.requireAdminInternal, { token: args.token });
    if (!verifyPassword(args.currentPassword, actor.passwordHash)) {
      throw new Error("Current password is incorrect.");
    }
    validatePassword(args.newPassword);
    if (args.currentPassword === args.newPassword) {
      throw new Error("Choose a new password that differs from the current one.");
    }
    await ctx.runMutation(internal.auth.updatePasswordInternal, {
      adminId: actor._id,
      passwordHash: hashPassword(args.newPassword),
      keepTokenHash: sha256(args.token),
    });
    return { ok: true };
  },
});

export const logout = action({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await ctx.runMutation(internal.auth.revokeSessionInternal, { tokenHash: sha256(args.token) });
    return { ok: true };
  },
});
