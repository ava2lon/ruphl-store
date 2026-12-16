import { dbGet, dbPut } from "@/lib/db";
import { ensureSeed } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
export async function GET() { await ensureSeed(); const u = await getSessionUser(); if (!u) return err("Sign in required.", 401); return ok({ wishlist: u.wishlist || [] }); }
export async function POST(req: Request) {
  await ensureSeed(); const u = await getSessionUser(); if (!u) return err("Sign in to save items to your wishlist.", 401);
  const b = await body(req); const pid = String(b.productId || "");
  const full = await dbGet("users", u.id); if (!full) return err("User not found.", 404);
  const wl: string[] = full.wishlist || [];
  const next = wl.includes(pid) ? wl.filter(x => x !== pid) : [...wl, pid];
  await dbPut("users", u.id, { ...full, wishlist: next });
  return ok({ wishlist: next });
}
