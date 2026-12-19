import { dbGet, dbPut } from "@/lib/db";
import { ensureSeed, getSellerForUser, subordersFor } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { recordMovement } from "@/lib/inventory";
import { audit } from "@/lib/audit";
import { uid } from "@/lib/pricing";
import { notifyOrderEvent, notifyRefundParties } from "@/lib/notify";
import { emitOrderEvent, emitFulfilmentEvent } from "@/lib/webhooks";

const FLOW = ["PENDING_PAYMENT", "PROCESSING", "READY_FOR_DISPATCH", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"];
const PAID_STATES = ["PROCESSING", "READY_FOR_DISPATCH", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"];
function canTransition(from: string, to: string) {
  if (from === to) return true;
  if (to === "CANCELLED") return ["PENDING_PAYMENT", "PROCESSING", "READY_FOR_DISPATCH"].includes(from);
  const fi = FLOW.indexOf(from), ti = FLOW.indexOf(to);
  return fi >= 0 && ti === fi + 1;
}

async function load(id: string) { return dbGet("orders", id); }

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await ensureSeed(); const { id } = await params;
  const user = await getSessionUser(); const o = await load(id); if (!o) return err("Order not found.", 404);
  if (user?.role === "ADMIN") return ok({ order: o });
  if (user && o.userId === user.id) return ok({ order: o });
  if (user?.role === "SELLER") { const s = await getSellerForUser(user.id); if (s && o.items.some((i: any) => i.sellerId === s.id)) return ok({ order: o }); }
  return err("You do not have access to this order.", 403);
}

async function restockItems(items: any[], orderId: string, actorId: string) {
  for (const it of items) {
    const p = await dbGet("products", it.productId); if (!p) continue;
    const before = (p.variants || []).find((v: any) => v.id === it.variantId)?.stock || 0;
    const after = before + it.qty;
    p.variants = p.variants.map((v: any) => v.id === it.variantId ? { ...v, stock: after } : v);
    await dbPut("products", p.id, p);
    await recordMovement({ productId: p.id, variantId: it.variantId, sellerId: it.sellerId || p.sellerId, delta: it.qty, stockBefore: before, stockAfter: after, reason: "ORDER_CANCELLED", refId: orderId, actorId });
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  await ensureSeed(); const { id } = await params;
  const user = await getSessionUser(); if (!user) return err("Sign in required.", 401);
  const o = await load(id); if (!o) return err("Order not found.", 404);
  const b = await body(req);
  const isOwner = o.userId === user.id;
  const isAdmin = user.role === "ADMIN";
  let actorSeller: any = null;
  if (user.role === "SELLER") actorSeller = await getSellerForUser(user.id);
  const sellerOk = !!actorSeller && o.items.some((i: any) => i.sellerId === actorSeller.id);
  const nowIso = new Date().toISOString();
  const timeline = (note: string, status: string) => [...(o.timeline || []), { status, at: nowIso, actorId: user.id, actorRole: user.role, note }];

  // ---- Customer refund request (paid orders only; admin approves) ----
  if (b.action === "request-refund") {
    if (!isOwner && !isAdmin) return err("Only the buyer or an admin can request a refund.", 403);
    if (!PAID_STATES.includes(o.status) && o.status !== "PARTIALLY_REFUNDED") return err("Refunds can only be requested for paid orders.", 409);
    const { dbAll } = await import("@/lib/db");
    const existing = (await dbAll("refunds")).find((r: any) => r.orderId === o.id && r.status === "requested");
    if (existing) return err("A refund request is already awaiting review for this order.", 409);
    const remaining = Math.max(0, (o.total || 0) - (o.refundedTotal || 0));
    const amount = b.amount !== undefined && b.amount !== null && String(b.amount) !== "" ? Math.round(Number(b.amount)) : remaining;
    if (!(amount > 0) || amount > remaining) return err(`Refund amount must be between NGN 1 and NGN ${remaining.toLocaleString("en-NG")}.`);
    const refund = { id: uid("ref"), orderId: o.id, amount, currency: o.currency || "NGN", reason: String(b.reason || "Customer refund request").slice(0, 500), status: "requested", requestedBy: user.id, requestedByRole: user.role, provider: o.payment?.provider || "", reference: o.payment?.reference || "", previousStatus: o.status, restock: Boolean(b.restock), items: Array.isArray(b.items) ? b.items : [], createdAt: nowIso, updatedAt: nowIso };
    const { dbPut: put } = await import("@/lib/db");
    await put("refunds", refund.id, refund);
    const next = { ...o, status: "REFUND_REQUESTED", refundId: refund.id, timeline: timeline(`Refund of NGN ${amount.toLocaleString("en-NG")} requested: ${refund.reason}`, "REFUND_REQUESTED") };
    await dbPut("orders", id, next);
    await audit(user.id, user.role, "refund.requested", "refund", refund.id, { orderId: o.id, amount });
    await notifyRefundParties(next, `Refund requested for order ${o.id.slice(0, 12)}...`, `A refund of NGN ${amount.toLocaleString("en-NG")} was requested.`);
    return ok({ order: next });
  }

  // ---- Admin approve refund ----
  if (b.action === "approve-refund") {
    if (!isAdmin) return err("Admin only.", 403);
    const { dbAll } = await import("@/lib/db");
    const refund = (await dbAll("refunds")).find((r: any) => r.orderId === o.id && r.status === "requested");
    if (!refund) return err("No refund request pending.", 404);
    const provider = refund.provider || o.payment?.provider || "paystack";
    if (provider === "paystack") { 
      const { paystackRefund } = await import("@/lib/payments"); 
      await paystackRefund({ reference: refund.reference || o.payment?.reference || "", amountKobo: refund.amount * 100 }); 
    }
    else if (provider === "flutterwave") { 
      const { flutterwaveRefund } = await import("@/lib/payments"); 
      await flutterwaveRefund({ transactionId: refund.reference || o.payment?.reference || "", amountNGN: refund.amount }); 
    }
    if (refund.restock) { for (const it of o.items) { const p = await dbGet("products", it.productId); if (!p) continue; const before = (p.variants || []).find((v: any) => v.id === it.variantId)?.stock || 0; const after = before + it.qty; p.variants = p.variants.map((v: any) => v.id === it.variantId ? { ...v, stock: after } : v); await dbPut("products", p.id, p); await recordMovement({ productId: p.id, variantId: it.variantId, sellerId: it.sellerId || p.sellerId, delta: it.qty, stockBefore: before, stockAfter: after, reason: "ORDER_CANCELLED", refId: o.id, actorId: user.id }); } }
    const refunded = { ...refund, status: "completed", completedAt: nowIso };
    await dbPut("refunds", refund.id, refunded);
    const next = { ...o, status: "PARTIALLY_REFUNDED", refundedTotal: (o.refundedTotal || 0) + refund.amount, timeline: timeline(`Partial refund of NGN ${refund.amount.toLocaleString("en-NG")} approved`, "PARTIALLY_REFUNDED") };
    await dbPut("orders", id, next);
    await audit(user.id, user.role, "refund.approved", "refund", refund.id, { orderId: o.id });
    await notifyRefundParties(next, `Refund approved for order ${o.id.slice(0, 12)}...`, `A refund of NGN ${refund.amount.toLocaleString("en-NG")} was processed.`);
    return ok({ order: next });
  }

  // ---- Buyer confirms delivery ----
  if (b.action === "confirm-delivery") {
    if (!isOwner && !isAdmin) return err("Only the buyer or an admin can confirm delivery.", 403);
    if (o.status !== "OUT_FOR_DELIVERY") return err("Order must be out for delivery to confirm.", 409);
    const suborders = (o.suborders || []).map((g: any) => ({ ...g, status: "DELIVERED" }));
    const next = { ...o, status: "DELIVERED", suborders, timeline: timeline("Delivery confirmed by buyer", "DELIVERED") };
    await dbPut("orders", id, next);
    await audit(user.id, user.role, "order.delivered_confirmed", "order", id, {});
    await notifyOrderEvent(next, "delivered", `Order ${o.id.slice(0, 12)}... delivered`, `Delivery of order ${o.id} has been confirmed. Thank you for shopping with RUPHL.`, { emailBuyer: true, notifySellers: true });
    for (const sub of next.suborders || []) {
      if (sub.sellerId && sub.status === "DELIVERED") {
        await emitOrderEvent("order.delivered", next, sub.sellerId);
      }
    }
    return ok({ order: next });
  }

  // ---- Seller/admin fulfilment update ----
  const status = String(b.status || "");
  const allowed = ["PROCESSING", "READY_FOR_DISPATCH", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"];
  if (!allowed.includes(status)) return err("Invalid status.");
  const canManage = isAdmin || sellerOk;
  if (status === "CANCELLED" && isOwner && !canManage) {
    if (o.status !== "PENDING_PAYMENT") return err("This order can no longer be cancelled.", 409);
  } else if (!canManage) return err("Only the seller(s) or an admin can update fulfilment.", 403);
  if (status === "PROCESSING" && o.status === "PENDING_PAYMENT") return err("Payment must be verified before processing.", 409);

  const currentSuborders = o.suborders || subordersFor(o.items, 0);
  let suborders = currentSuborders;
  let orderStatus = status;
  let shipSellerId = "";

  if (sellerOk && !isAdmin) {
    const mine = currentSuborders.find((g: any) => g.sellerId === actorSeller.id);
    const from = mine?.status || o.status;
    if (!canTransition(from, status)) return err(`Cannot move your items from ${from.replaceAll("_", " ")} to ${status.replaceAll("_", " ")}.`, 409);
    if (status === "CANCELLED" && PAID_STATES.includes(o.status)) await restockItems(o.items.filter((i: any) => i.sellerId === actorSeller.id), o.id, user.id);
    suborders = currentSuborders.map((g: any) => g.sellerId === actorSeller.id ? { ...g, status, trackingCode: b.tracking ? String(b.tracking) : g.trackingCode, carrier: b.carrier ? String(b.carrier) : g.carrier } : g);
    shipSellerId = actorSeller.id;
    const statuses = suborders.map((g: any) => g.status);
    if (statuses.every((x: string) => x === status)) orderStatus = status;
    else if (statuses.every((x: string) => x === "CANCELLED")) orderStatus = "CANCELLED";
    else if (statuses.every((x: string) => x === "DELIVERED")) orderStatus = "DELIVERED";
    else orderStatus = o.status;
  } else {
    if (!canTransition(o.status, status)) return err(`Cannot move this order from ${o.status.replaceAll("_", " ")} to ${status.replaceAll("_", " ")}.`, 409);
    if (status === "CANCELLED" && PAID_STATES.includes(o.status)) await restockItems(o.items, o.id, user.id);
    suborders = currentSuborders.map((g: any) => g.status === "CANCELLED" && status !== "CANCELLED" ? g : { ...g, status, trackingCode: b.tracking ? String(b.tracking) : g.trackingCode, carrier: b.carrier ? String(b.carrier) : g.carrier });
    shipSellerId = "";
  }

  const shipments = [...(o.shipments || [])];
  if (b.tracking || ["SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"].includes(status)) {
    const idx = shipments.findIndex((s: any) => (s.sellerId || "") === shipSellerId);
    const rec = { sellerId: shipSellerId, carrier: String(b.carrier || "Courier"), trackingCode: b.tracking ? String(b.tracking) : (shipments[idx]?.trackingCode || ""), status, updatedAt: nowIso };
    if (idx >= 0) shipments[idx] = rec; else shipments.push(rec);
  }

  const next = { ...o, status: orderStatus, suborders, shipments, tracking: b.tracking ? String(b.tracking) : o.tracking, timeline: timeline(String(b.note || `Marked ${status.toLowerCase().replaceAll("_", " ")} by ${user.role.toLowerCase()}${sellerOk && !isAdmin ? " (own items)" : ""}`), orderStatus) };
  await dbPut("orders", id, next);
  await audit(user.id, user.role, "order.status_changed", "order", id, { from: o.status, to: orderStatus, suborderStatus: status, sellerId: shipSellerId || undefined });
  if (orderStatus === "CANCELLED" && (o.loyaltyPointsSpent || 0) > 0) { try { const { refundSpendForOrder } = await import("@/lib/loyalty"); await refundSpendForOrder(o, 1); } catch {} }
  if (status === "READY_FOR_DISPATCH" || status === "PROCESSING") await notifyOrderEvent(next, "order_processing", `Order ${o.id.slice(0, 12)}... is being prepared`, `Your order ${o.id} is being prepared${b.tracking ? ` -- tracking: ${b.tracking}` : ""}.`, { emailBuyer: true });
  if (status === "SHIPPED") await notifyOrderEvent(next, "shipment_dispatched", `Order ${o.id.slice(0, 12)}... dispatched`, `Your order ${o.id} has been dispatched${next.tracking && next.tracking !== o.tracking ? ` (tracking: ${next.tracking})` : ""}. Expected delivery: ${o.shippingBreakdown?.estimateLabel || "within your delivery window"}.`, { emailBuyer: true });
  if (status === "SHIPPED") {
    const shippedSeller = shipSellerId || undefined;
    const targetItems = o.items.filter((it: any) => it.productType === "physical" && (!shippedSeller || it.sellerId === shippedSeller));
    for (const it of targetItems) {
      const f = (o.fulfilments || []).find((x: any) => x.productId === it.productId && x.variantId === it.variantId);
      if (f) {
        try { await emitFulfilmentEvent("fulfilment.shipped", f, next, it.sellerId || ""); } catch { /* webhook never blocks fulfilment update */ }
      }
    }
  }
  if (status === "DELIVERED" && orderStatus === "DELIVERED") await notifyOrderEvent(next, "delivered", `Order ${o.id.slice(0, 12)}... delivered`, `Order ${o.id} has been marked delivered.`, { emailBuyer: true, notifySellers: true });

  const prevStatus = o.status;
  for (const sub of next.suborders || []) {
    if (!sub.sellerId) continue;
    if (sub.status === "SHIPPED" && prevStatus !== "SHIPPED") await emitOrderEvent("order.shipped", next, sub.sellerId);
    if (sub.status === "DELIVERED" && prevStatus !== "DELIVERED") await emitOrderEvent("order.delivered", next, sub.sellerId);
    if (sub.status === "CANCELLED" && prevStatus !== "CANCELLED") await emitOrderEvent("order.cancelled", next, sub.sellerId);
  }

  return ok({ order: next });
}
