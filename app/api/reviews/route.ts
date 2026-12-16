import { dbPut } from "@/lib/db";
import { ensureSeed } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { uid } from "@/lib/pricing";
export async function POST(req: Request) {
  await ensureSeed(); const u = await getSessionUser(); if (!u) return err("Sign in to write a review.", 401);
  const b = await body(req); const rating = Math.round(Number(b.rating || 0));
  if (!b.productId || rating < 1 || rating > 5 || !String(b.comment || "").trim()) return err("Rating (1–5) and a review are required.");
  const r = { id: uid("r"), productId: String(b.productId), userId: u.id, name: u.name, rating, comment: String(b.comment).trim().slice(0, 1000), createdAt: new Date().toISOString() };
  await dbPut("reviews", r.id, r); return ok({ review: r }, 201);
}
