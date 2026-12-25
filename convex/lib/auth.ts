import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

export type AdminCtx = QueryCtx | MutationCtx;

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function requireAdmin(ctx: AdminCtx, token: string) {
  if (!token || typeof token !== "string") {
    throw new Error("UNAUTHORIZED: Admin sign-in required.");
  }
  const tokenHash = await sha256Hex(token);
  const session = await ctx.db
    .query("adminSessions")
    .withIndex("by_tokenHash", (q) => q.eq("tokenHash", tokenHash))
    .unique();
  if (!session || session.revokedAt) {
    throw new Error("UNAUTHORIZED: Invalid or expired admin session.");
  }
  if (session.expiresAt < Date.now()) {
    throw new Error("UNAUTHORIZED: Admin session has expired. Please sign in again.");
  }
  const admin = await ctx.db.get("adminUsers", session.adminId);
  if (!admin || !admin.active) {
    throw new Error("UNAUTHORIZED: Admin account is inactive.");
  }
  return { admin, session };
}

export async function writeAudit(
  ctx: MutationCtx,
  admin: Pick<Doc<"adminUsers">, "_id" | "name" | "email"> | null,
  action: string,
  entity: string,
  entityId?: string,
  details?: unknown,
) {
  await ctx.db.insert("auditLogs", {
    adminId: admin?._id,
    adminName: admin?.name,
    adminEmail: admin?.email,
    action,
    entity,
    entityId,
    details:
      details === undefined
        ? undefined
        : typeof details === "string"
          ? details
          : JSON.stringify(details),
    createdAt: Date.now(),
  });
}

export function assertString(value: unknown, field: string, min: number, max: number): string {
  if (typeof value !== "string") throw new Error(`${field} is required.`);
  const trimmed = value.trim();
  if (trimmed.length < min) throw new Error(`${field} must be at least ${min} characters.`);
  if (trimmed.length > max) throw new Error(`${field} must be under ${max} characters.`);
  return trimmed;
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

export function isPhone(value: string): boolean {
  return /^[6-9]\d{9}$/.test(value.replace(/\D/g, "").slice(-10));
}

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export type AdminRow = Doc<"adminUsers">;
export type AdminId = Id<"adminUsers">;
