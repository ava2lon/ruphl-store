import { dbGet, dbPut } from "@/lib/db";
import { ensureSeed, getSellerForUser, publicUser } from "@/lib/data";
import { getSessionUser, getGuestId } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
export async function GET() {
  const user = await getSessionUser();
  if (!user) { await getGuestId(); return ok({ user: null }); }
  const seller = user.role === "SELLER" ? await getSellerForUser(user.id) : null;
  return ok({ user: { ...user, seller } });
}
export async function PATCH(req: Request) {
  await ensureSeed(); const user = await getSessionUser(); if (!user) return err("Sign in required.", 401);
  const full = await dbGet("users", user.id); if (!full) return err("User not found.", 404);
  const b = await body(req);
  const next = { ...full, name: String(b.name || full.name).trim() || full.name, phone: String(b.phone ?? full.phone ?? ""), address: b.address ? { fullName: String(b.address.fullName || ""), phone: String(b.address.phone || ""), line1: String(b.address.line1 || ""), line2: String(b.address.line2 || ""), city: String(b.address.city || ""), state: String(b.address.state || ""), country: String(b.address.country || "Nigeria") } : full.address };
  await dbPut("users", user.id, next);
  return ok({ user: publicUser(next) });
}
