import { dbGet, dbPut, dbAll } from "@/lib/db";
import { ensureSeed, getSellerForUser, markOrderPaid } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
async function load(id: string) { const o = await dbGet("orders", id); return o; }
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await ensureSeed(); const { id } = await params;
  const user = await getSessionUser(); const o = await load(id); if (!o) return err("Order not found.", 404);
  if (user?.role === "ADMIN") return ok({ order: o });
  if (user && o.userId === user.id) return ok({ order: o });
  if (user?.role === "SELLER") { const s = await getSellerForUser(user.id); if (s && o.items.some((i: any) => i.sellerId === s.id)) return ok({ order: o }); }
  return err("You do not have access to this order.", 403);
}
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  await ensureSeed(); const { id } = await params;
  const user = await getSessionUser(); if (!user) return err("Sign in required.", 401);
  const o = await load(id); if (!o) return err("Order not found.", 404);
  const b = await body(req); const status = String(b.status || "");
  const allowed = ["PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"];
  if (!allowed.includes(status)) return err("Invalid status.");
  const isOwner = o.userId === user.id;
  let sellerOk = false;
  if (user.role === "SELLER") { const s = await getSellerForUser(user.id); sellerOk = !!s && o.items.some((i: any) => i.sellerId === s.id); }
  const canManage = user.role === "ADMIN" || sellerOk;
  if (status === "CANCELLED" && isOwner && !canManage) {
    if (!["PENDING_PAYMENT"].includes(o.status)) return err("This order can no longer be cancelled.", 409);
  } else if (!canManage) return err("Only the seller(s) or an admin can update fulfilment.", 403);
  if (status === "PROCESSING" && o.status === "PENDING_PAYMENT") return err("Payment must be verified before processing.", 409);
  // Restock if a paid order is cancelled.
  if (status === "CANCELLED" && ["PROCESSING", "SHIPPED", "PAID"].includes(o.status)) {
    for (const it of o.items) { const p = await dbGet("products", it.productId); if (p) { p.variants = p.variants.map((v: any) => v.id === it.variantId ? { ...v, stock: v.stock + it.qty } : v); await dbPut("products", p.id, p); } }
  }
  const next = { ...o, status, tracking: b.tracking ? String(b.tracking) : o.tracking, timeline: [...(o.timeline || []), { status, at: new Date().toISOString(), note: String(b.note || `Marked ${status.toLowerCase()} by ${user.role.toLowerCase()}`) }] };
  await dbPut("orders", id, next); return ok({ order: next });
}
