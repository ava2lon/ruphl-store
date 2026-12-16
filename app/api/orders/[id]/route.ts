import { dbGet, dbPut, dbAll } from "@/lib/db";
import { ensureSeed, getSellerForUser, subordersFor } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { recordMovement } from "@/lib/inventory";
import { audit } from "@/lib/audit";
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
  let actorSeller: any = null;
  if (user.role === "SELLER") actorSeller = await getSellerForUser(user.id);
  const sellerOk = !!actorSeller && o.items.some((i: any) => i.sellerId === actorSeller.id);
  const canManage = user.role === "ADMIN" || sellerOk;
  if (status === "CANCELLED" && isOwner && !canManage) {
    if (!["PENDING_PAYMENT"].includes(o.status)) return err("This order can no longer be cancelled.", 409);
  } else if (!canManage) return err("Only the seller(s) or an admin can update fulfilment.", 403);
  if (status === "PROCESSING" && o.status === "PENDING_PAYMENT") return err("Payment must be verified before processing.", 409);

  // Items this actor may affect: a seller only touches their own lines.
  const affected = actorSeller && sellerOk && user.role !== "ADMIN" ? o.items.filter((i: any) => i.sellerId === actorSeller.id) : o.items;
  // Restock if a paid order (or the actor's part of it) is cancelled.
  if (status === "CANCELLED" && ["PROCESSING", "SHIPPED", "PAID"].includes(o.status)) {
    for (const it of affected) {
      const p = await dbGet("products", it.productId); if (!p) continue;
      const before = (p.variants || []).find((v: any) => v.id === it.variantId)?.stock || 0;
      const after = before + it.qty;
      p.variants = p.variants.map((v: any) => v.id === it.variantId ? { ...v, stock: after } : v);
      await dbPut("products", p.id, p);
      await recordMovement({ productId: p.id, variantId: it.variantId, sellerId: it.sellerId || p.sellerId, delta: it.qty, stockBefore: before, stockAfter: after, reason: "ORDER_CANCELLED", refId: o.id, actorId: user.id });
    }
  }

  // Seller sub-orders: a seller advances only their own fulfilment record.
  const currentSuborders = o.suborders || subordersFor(o.items, 0);
  let suborders = currentSuborders;
  let orderStatus = status;
  if (actorSeller && sellerOk && user.role !== "ADMIN") {
    suborders = currentSuborders.map((g: any) => g.sellerId === actorSeller.id ? { ...g, status, trackingCode: b.tracking ? String(b.tracking) : g.trackingCode, carrier: b.carrier ? String(b.carrier) : g.carrier } : g);
    const statuses = suborders.map((g: any) => g.status);
    if (statuses.every((x: string) => x === status)) orderStatus = status;
    else if (statuses.every((x: string) => x === "CANCELLED")) orderStatus = "CANCELLED";
    else orderStatus = o.status; // mixed progress: order-level status unchanged
  } else {
    suborders = currentSuborders.map((g: any) => ({ ...g, status, trackingCode: b.tracking ? String(b.tracking) : g.trackingCode, carrier: b.carrier ? String(b.carrier) : g.carrier }));
  }

  // Shipment record for the acting seller (or the platform for admins).
  const shipSellerId = actorSeller && sellerOk && user.role !== "ADMIN" ? actorSeller.id : "";
  const shipments = [...(o.shipments || [])];
  if (b.tracking) {
    const idx = shipments.findIndex((s: any) => (s.sellerId || "") === shipSellerId);
    const rec = { sellerId: shipSellerId, carrier: String(b.carrier || "Courier"), trackingCode: String(b.tracking), status, updatedAt: new Date().toISOString() };
    if (idx >= 0) shipments[idx] = rec; else shipments.push(rec);
  }

  const next = { ...o, status: orderStatus, suborders, shipments, tracking: b.tracking ? String(b.tracking) : o.tracking, timeline: [...(o.timeline || []), { status: orderStatus, at: new Date().toISOString(), note: String(b.note || `Marked ${status.toLowerCase()} by ${user.role.toLowerCase()}${actorSeller && sellerOk && user.role !== "ADMIN" ? " (own items)" : ""}`) }] };
  await dbPut("orders", id, next);
  await audit(user.id, user.role, "order.status_changed", "order", id, { from: o.status, to: orderStatus, suborderStatus: status, sellerId: shipSellerId || undefined });
  return ok({ order: next });
}
