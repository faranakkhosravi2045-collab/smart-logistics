import crypto from "crypto";
import { cookies } from "next/headers";
import { getDb } from "./db";
import { HttpError } from "./http";
import type { Role, User } from "./types";

export const SESSION_COOKIE = "sl_session";
const SECRET = process.env.SESSION_SECRET || "smart-logistics-dev-secret";

function sign(payload: string): string {
  return crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
}

export function createSessionToken(userId: number, ttlDays = 7): string {
  const exp = Date.now() + ttlDays * 86400 * 1000;
  const payload = `${userId}.${exp}`;
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token?: string | null): number | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [uid, exp, sig] = parts;
  if (Number(exp) < Date.now()) return null;
  const expected = sign(`${uid}.${exp}`);
  if (sig.length !== expected.length) return null;
  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  } catch {
    return null;
  }
  return Number(uid);
}

export async function getSessionUser(): Promise<User | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const uid = verifySessionToken(token);
  if (!uid) return null;
  const db = await getDb();
  const res = await db.query("SELECT id, name, username, role, is_active, created_at FROM users WHERE id = $1 AND is_active = TRUE", [uid]);
  return (res.rows[0] as User) || null;
}

export async function requireUser(): Promise<User> {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, "برای ادامه باید وارد سیستم شوید.");
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (user.role !== "admin") throw new HttpError(403, "این عملیات فقط برای مدیر سیستم مجاز است.");
  return user;
}

export function sessionCookieValue(userId: number): string {
  return createSessionToken(userId);
}

export function roleLabel(role: Role): string {
  return role === "admin" ? "مدیر سیستم" : "کاربر عملیات";
}
