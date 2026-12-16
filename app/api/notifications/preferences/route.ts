import { dbGet, dbPut } from "@/lib/db";
import { ensureSeed } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { audit } from "@/lib/audit";

const DEFAULTS = { marketing: true, priceAlerts: true, backInStock: true, emailMarketing: true };
export async function GET() {
  await ensureSeed(); const u = await getSessionUser(); if (!u) return err("Sign in required.", 401);
  const full = await dbGet("users", u.id);
  return ok({ preferences: { ...DEFAULTS, ...(full?.notificationPrefs || {}) } });
}
export async function PATCH(req: Request) {
  await ensureSeed(); const u = await getSessionUser(); if (!u) return err("Sign in required.", 401);
  const b = await body(req);
  const full = await dbGet("users", u.id); if (!full) return err("User not found.", 404);
  const cur = { ...DEFAULTS, ...(full.notificationPrefs || {}) };
  const next: any = {};
  for (const k of Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]) next[k] = typeof b[k] === "boolean" ? b[k] : cur[k];
  await dbPut("users", u.id, { ...full, notificationPrefs: next });
  await audit(u.id, u.role, "notifications.preferences_changed", "user", u.id, next);
  return ok({ preferences: next });
}
