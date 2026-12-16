// In-memory rate limiter (per server instance). For multi-instance production
// deployments, swap the Map for Redis/Upstash with the same key scheme.
import { err } from "./api";

const buckets = new Map<string, { count: number; resetAt: number }>();

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for") || "";
  return fwd.split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
}

/** Returns true when the limit for this key/window has been exceeded. */
export function rateLimited(key: string, limit: number, windowMs = 60_000): boolean {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now > b.resetAt) { buckets.set(key, { count: 1, resetAt: now + windowMs }); return false; }
  b.count += 1;
  return b.count > limit;
}

export const tooManyAttempts = () => err("Too many attempts — please wait a moment and try again.", 429);
