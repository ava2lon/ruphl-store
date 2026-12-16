import { dbGet, dbPut, dbDelete } from "@/lib/db";
import { ensureSeed, getSellerForUser } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { cleanProduct } from "@/lib/products";
import { recordMovement } from "@/lib/inventory";
import { audit } from "@/lib/audit";
import { emitProductEvent } from "@/lib/webhooks";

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
  const cleaned = cleanProduct(b, p); if (!cleaned) return err("Check the product name, price and images.");
  const isSeller = (a.user as any).role === "SELLER";
  const isAdmin = (a.user as any).role === "ADMIN";

  const next: any = { ...cleaned, id: p.id, slug: p.slug, sellerId: isAdmin ? (b.sellerId || p.sellerId) : p.sellerId, createdAt: p.createdAt };
  if (isSeller) { next.status = b.status === "DRAFT" ? "DRAFT" : "PENDING_REVIEW"; next.featured = p.featured; next.isNew = p.isNew; }

  const prevStatus = p.status;
  await dbPut("products", id, next);

  try { const { checkWishlistAlerts } = await import("@/lib/notify"); await checkWishlistAlerts(p, next); } catch {}

  for (const v of next.variants) {
    const before = (p.variants || []).find((x: any) => x.id === v.id)?.stock || 0;
    if (v.stock !== before) await recordMovement({ productId: p.id, variantId: v.id, sellerId: p.sellerId, delta: v.stock - before, stockBefore: before, stockAfter: v.stock, reason: "STOCK_ADJUSTED", refId: p.id, actorId: (a.user as any).id });
  }

  // Emit webhook events
  if (isAdmin && prevStatus !== next.status) {
    if (next.status === "ACTIVE") await emitProductEvent("product.approved", next);
    else if (next.status === "REJECTED" || next.status === "ARCHIVED") await emitProductEvent("product.rejected", next);
    else await emitProductEvent("product.updated", next);
  } else if (isSeller) {
    await emitProductEvent("product.updated", next);
  }

  await audit((a.user as any).id, (a.user as any).role, "product.updated", "product", id, { status: next.status });
  return ok({ product: next });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await ensureSeed(); const { id } = await params;
  const a = await authorize(id); if ("error" in a) return a.error;
  const p = await dbGet("products", id);
  await dbDelete("products", id); await audit((a.user as any).id, (a.user as any).role, "product.deleted", "product", id, {});
  if (p) await emitProductEvent("product.rejected", p); // Treat deletion as rejection
  return ok({ done: true });
}
