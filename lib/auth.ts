import { cookies } from "next/headers";
import crypto from "node:crypto";
import { dbGet, dbAll, dbPut } from "./db";
import { ensureSeed, publicUser } from "./data";

const SECRET = process.env.AUTH_SECRET || "ruphl-dev-secret-change-me-in-production";
if (!process.env.AUTH_SECRET && process.env.NODE_ENV === "production") console.warn("[ruphl] AUTH_SECRET is not set — set a strong secret in production.");
const b64 = (s: string) => Buffer.from(s).toString("base64url");
export function hashPassword(pw: string) { const salt = crypto.randomUUID(); const h = crypto.scryptSync(pw, salt, 64).toString("hex"); return `scrypt:${salt}:${h}`; }
export function verifyPassword(pw: string, stored: string) {
  try { const [, salt, h] = stored.split(":"); const cand = crypto.scryptSync(pw, salt, 64).toString("hex"); return crypto.timingSafeEqual(Buffer.from(h), Buffer.from(cand)); } catch { return false; }
}
export function signToken(payload: Record<string, any>) {
  const body = b64(JSON.stringify({ ...payload, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 }));
  const sig = crypto.createHmac("sha256", SECRET).update(body).digest("base64url");
  return `${body}.${sig}`;
}
export function verifyToken(token: string) {
  try {
    const [body, sig] = token.split("."); const expect = crypto.createHmac("sha256", SECRET).update(body).digest("base64url");
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return null;
    const p = JSON.parse(Buffer.from(body, "base64url").toString());
    return p.exp > Date.now() ? p : null;
  } catch { return null; }
}
export async function setSession(userId: string, role?: string, email?: string) {
  const token = signToken({ sub: userId, role: role || "USER", email: email || "" });
  (await cookies()).set("ruphl_session", token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 7, secure: process.env.NODE_ENV === "production" });
}
export async function clearSession() { (await cookies()).delete("ruphl_session"); }
export async function getSessionUser() {
  await ensureSeed();
  const token = (await cookies()).get("ruphl_session")?.value; if (!token) return null;
  const p = verifyToken(token); if (!p) return null;
  // For env-based admin, the user ID might not exist in DB; return token payload directly
  if (p.sub.startsWith("admin_env_")) {
    return { id: p.sub, role: p.role, email: p.email, name: "Administrator" };
  }
  const u = await dbGet("users", p.sub); return u ? publicUser(u) : null;
}
export async function getGuestId(): Promise<string> {
  const c = await cookies(); let g = c.get("ruphl_guest")?.value;
  if (!g) { g = "guest_" + crypto.randomUUID(); c.set("ruphl_guest", g, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 }); }
  return g;
}

// ---- Single-use auth tokens (password recovery & email verification) ----
// Only the SHA-256 hash is stored; the raw token travels in the emailed link.
const tokenHash = (raw: string) => crypto.createHash("sha256").update(raw).digest("hex");
export type TokenKind = "reset" | "verify";
export async function createAuthToken(kind: TokenKind, userId: string) {
  const raw = crypto.randomBytes(32).toString("hex");
  const id = "tok_" + crypto.randomUUID();
  const ttlMs = kind === "reset" ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  await dbPut("tokens", id, { id, kind, userId, tokenHash: tokenHash(raw), expiresAt: Date.now() + ttlMs, used: false, createdAt: new Date().toISOString() });
  return { raw, id };
}
export async function consumeAuthToken(kind: TokenKind, raw: string) {
  if (!raw) return null;
  const h = tokenHash(raw);
  const all = await dbAll("tokens");
  const t = all.find((x: any) => x.kind === kind && x.tokenHash === h && !x.used && x.expiresAt > Date.now());
  if (!t) return null;
  await dbPut("tokens", t.id, { ...t, used: true, usedAt: new Date().toISOString() });
  return t;
}
export const exposeDevTokens = () => process.env.RUPHL_EXPOSE_DEV_TOKENS !== "0";
