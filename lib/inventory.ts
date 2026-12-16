// Inventory movement ledger: every stock change is recorded with before/after
// balances so disputes and overselling can be reconstructed after the fact.
import { dbPut, dbAll } from "./db";
import { uid } from "./pricing";

export type MovementReason = "ORDER_PAID" | "ORDER_CANCELLED" | "STOCK_ADJUSTED" | "STOCK_RECEIVED";

export async function recordMovement(m: { productId: string; variantId: string; sellerId?: string; delta: number; stockBefore: number; stockAfter: number; reason: MovementReason | string; refId?: string; actorId?: string }) {
  const id = uid("mov");
  const rec = { id, productId: m.productId, variantId: m.variantId, sellerId: m.sellerId || "", delta: m.delta, stockBefore: m.stockBefore, stockAfter: m.stockAfter, reason: m.reason, refId: m.refId || "", actorId: m.actorId || "", createdAt: new Date().toISOString() };
  await dbPut("inventory_movements", id, rec);
  return rec;
}

export async function listMovements(filter: { productId?: string; sellerId?: string; limit?: number } = {}) {
  let all = await dbAll("inventory_movements");
  if (filter.productId) all = all.filter((x: any) => x.productId === filter.productId);
  if (filter.sellerId) all = all.filter((x: any) => x.sellerId === filter.sellerId);
  return all.sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, filter.limit || 50);
}
