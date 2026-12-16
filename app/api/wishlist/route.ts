import { dbGet, dbPut } from "@/lib/db";
import { ensureSeed } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";

function snapshot(p: any) {
  const stock = (p.variants || []).reduce((s: number, v: any) => s + (Number(v.stock) || 0), 0);
  const price = Math.min(...(p.variants?.length ? p.variants.map((v: any) => (p.price || 0) + (v.modifier || 0)) : [p.price || 0]));
  return { price, stock, at: new Date().toISOString() };
}

export async function GET() { await ensureSeed(); const u = await getSessionUser(); if (!u) return err("Sign in required.", 401); return ok({ wishlist: u.wishlist || [] }); }
export async function POST(req: Request) {
  await ensureSeed(); const u = await getSessionUser(); if (!u) return err("Sign in to save items to your wishlist.", 401);
  const b = await body(req);
  const full = await dbGet("users", u.id); if (!full) return err("User not found.", 404);
  const wl: string[] = full.wishlist || [];
  const meta: any = { ...(full.wishlistMeta || {}) };
  // Guest-wishlist sync on login: merge a list of product ids.
  if (Array.isArray(b.syncProductIds)) {
    const next = [...wl];
    for (const pid of b.syncProductIds.map(String).slice(0, 100)) {
      if (!next.includes(pid)) {
        const p = await dbGet("products", pid);
        if (p) { next.push(pid); meta[pid] = snapshot(p); }
      }
    }
    await dbPut("users", u.id, { ...full, wishlist: next, wishlistMeta: meta });
    return ok({ wishlist: next });
  }
  const pid = String(b.productId || "");
  const p = await dbGet("products", pid);
  if (!p) return err("Product not found.", 404);
  let next: string[];
  if (wl.includes(pid)) { next = wl.filter(x => x !== pid); delete meta[pid]; }
  else { next = [...wl, pid]; meta[pid] = snapshot(p); }
  await dbPut("users", u.id, { ...full, wishlist: next, wishlistMeta: meta });
  return ok({ wishlist: next });
}
