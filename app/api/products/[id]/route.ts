import { dbGet, dbPut, dbDelete } from "@/lib/db";
import { ensureSeed, getSellerForUser } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await ensureSeed(); const { id } = await params;
  const p = await dbGet("products", id) || (await (await import("@/lib/db")).dbAll("products")).find((x: any) => x.slug === id);
  if (!p) return err("Product not found.", 404);
  return ok({ product: p });
}
async function authorize(id: string) {
  const user = await getSessionUser(); if (!user) return { error: err("Sign in required.", 401) };
  const p = await dbGet("products", id); if (!p) return { error: err("Product not found.", 404) };
  if (user.role === "ADMIN") return { user, p };
  const seller = await getSellerForUser(user.id);
  if (user.role === "SELLER" && seller && seller.id === p.sellerId) return { user, p };
  return { error: err("You do not have access to this product.", 403) };
}
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  await ensureSeed(); const { id } = await params;
  const a = await authorize(id); if ("error" in a) return a.error;
  const b = await body(req); const p: any = a.p;
  const next = { ...p, ...b, id: p.id, slug: b.slug || p.slug, sellerId: (a.user as any).role === "ADMIN" ? (b.sellerId || p.sellerId) : p.sellerId };
  if (b.price !== undefined) next.price = Math.round(Number(b.price));
  if ((a.user as any).role === "SELLER") next.status = b.status === "DRAFT" ? "DRAFT" : "PENDING_REVIEW";
  await dbPut("products", id, next); return ok({ product: next });
}
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await ensureSeed(); const { id } = await params;
  const a = await authorize(id); if ("error" in a) return a.error;
  await dbDelete("products", id); return ok({ done: true });
}
