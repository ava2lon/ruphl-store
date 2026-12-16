import { dbGet, dbPut } from "@/lib/db";
import { ensureSeed } from "@/lib/data";
import { getSessionUser, verifyPassword, hashPassword } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { audit } from "@/lib/audit";

export async function POST(req: Request) {
  await ensureSeed(); const u = await getSessionUser(); if (!u) return err("Sign in required.", 401);
  const b = await body(req);
  const current = String(b.currentPassword || ""); const next = String(b.newPassword || "");
  if (next.length < 8) return err("New password must be at least 8 characters.");
  const full = await dbGet("users", u.id); if (!full) return err("User not found.", 404);
  if (!verifyPassword(current, full.passwordHash)) return err("Current password is incorrect.", 401);
  await dbPut("users", u.id, { ...full, passwordHash: hashPassword(next) });
  await audit(u.id, u.role, "auth.password_changed", "user", u.id, {});
  return ok({ done: true });
}
