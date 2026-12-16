// Marketplace finance: commission rules (global / category / seller override,
// percent or fixed), commission records with refund reversals, and seller
// payable balances. All amounts are server-calculated NGN; rates and amounts
// are snapshotted onto orders/records so history stays accurate when rules change.
import { dbAll, dbGet, dbPut } from "./db";
import { recordMovement } from "./inventory";
import { audit } from "./audit";

export interface CommissionRule { type: "percent" | "fixed"; value: number }
export function commissionRules(settings: any) {
  const r = settings?.commissionRules || {};
  return {
    defaultPercent: Number(r.defaultPercent ?? settings?.commissionPercent ?? 10),
    byCategory: (r.byCategory || {}) as Record<string, CommissionRule | number>,
    bySeller: (r.bySeller || {}) as Record<string, CommissionRule | number>,
  };
}
function normRule(raw: CommissionRule | number | undefined, fallbackPercent: number): CommissionRule {
  if (raw === undefined || raw === null) return { type: "percent", value: fallbackPercent };
  if (typeof raw === "number") return { type: "percent", value: raw };
  return { type: raw.type === "fixed" ? "fixed" : "percent", value: Number(raw.value || 0) };
}
export function commissionForItem(item: any, settings: any) {
  const rules = commissionRules(settings);
  const sellerRule = item.sellerId ? rules.bySeller[item.sellerId] : undefined;
  const categoryRule = item.category ? rules.byCategory[item.category] : undefined;
  const rule = normRule(sellerRule ?? categoryRule, rules.defaultPercent);
  const source = sellerRule !== undefined ? "seller_override" : categoryRule !== undefined ? "category" : "default";
  const line = item.price * item.qty;
  const amount = rule.type === "fixed" ? Math.min(line, rule.value * item.qty) : Math.round(line * rule.value / 100);
  return { ...rule, amount, source, lineTotal: line };
}

/** Group items into seller sub-orders with per-line commission snapshots. */
export function buildSuborders(items: any[], settings: any) {
  const groups: Record<string, any> = {};
  for (const it of items) {
    const key = it.sellerId || "";
    if (!groups[key]) groups[key] = { sellerId: key, items: [], subtotal: 0, status: "PENDING_PAYMENT", commission: 0, commissionLines: [], trackingCode: "", carrier: "" };
    const c = commissionForItem(it, settings);
    groups[key].items.push(it);
    groups[key].subtotal += c.lineTotal;
    groups[key].commission += c.amount;
    groups[key].commissionLines.push({ productId: it.productId, name: it.name, category: it.category || "", qty: it.qty, ruleType: c.type, ruleValue: c.value, source: c.source, amount: c.amount });
  }
  return Object.values(groups).map((g: any) => ({ ...g, payout: g.subtotal - g.commission }));
}

const PAID_STATUSES = ["PROCESSING", "READY_FOR_DISPATCH", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "PARTIALLY_REFUNDED", "REFUND_REQUESTED"];
export const isPaidStatus = (s: string) => PAID_STATUSES.includes(s) || s === "PAID";

/** Write commission_records for a paid order (idempotent per sub-order). */
export async function recordCommissionsForOrder(order: any) {
  const subs = order.suborders || [];
  for (const g of subs) {
    const id = `com_${String(order.id).replace(/[^A-Za-z0-9_-]/g, "")}_${String(g.sellerId || "platform").replace(/[^A-Za-z0-9_-]/g, "")}`;
    const existing = await dbGet("commission_records", id);
    const rec = {
      id, orderId: order.id, sellerId: g.sellerId || "", subtotal: g.subtotal,
      commission: g.commission || 0, payout: (g.subtotal || 0) - (g.commission || 0),
      reversedCommission: existing?.reversedCommission || 0,
      lines: g.commissionLines || [], status: "accrued",
      createdAt: existing?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    await dbPut("commission_records", id, rec);
  }
}

/** Reverse a proportion of commission after a completed refund. Ratio is
 *  refunded merchandise value / order subtotal, clamped to [0,1]. */
export async function reverseCommissionsForRefund(order: any, refundAmount: number) {
  const ratio = order.subtotal > 0 ? Math.min(1, Math.max(0, refundAmount / order.subtotal)) : 0;
  if (!ratio) return;
  const subs = order.suborders || [];
  for (const g of subs) {
    const id = `com_${String(order.id).replace(/[^A-Za-z0-9_-]/g, "")}_${String(g.sellerId || "platform").replace(/[^A-Za-z0-9_-]/g, "")}`;
    const rec = await dbGet("commission_records", id);
    if (!rec) continue;
    const add = Math.round((rec.commission || 0) * ratio);
    await dbPut("commission_records", id, { ...rec, reversedCommission: Math.min(rec.commission || 0, (rec.reversedCommission || 0) + add), status: "reversed_partially", updatedAt: new Date().toISOString() });
  }
}

export async function reverseInventoryForRefund(order: any, refund: any, actorId?: string) {
  const items = refund.items?.length ? refund.items : refund.amount >= order.total ? order.items : [];
  for (const it of items) {
    const p = await dbGet("products", it.productId); if (!p) continue;
    const before = (p.variants || []).find((v: any) => v.id === it.variantId)?.stock || 0;
    const after = before + (it.qty || 0);
    p.variants = p.variants.map((v: any) => v.id === it.variantId ? { ...v, stock: after } : v);
    await dbPut("products", p.id, p);
    await recordMovement({ productId: p.id, variantId: it.variantId, sellerId: it.sellerId || p.sellerId, delta: it.qty || 0, stockBefore: before, stockAfter: after, reason: "ORDER_CANCELLED", refId: refund.id, actorId });
  }
}

/** Seller payable balances derived server-side from paid orders,
 *  commission records (net of reversals) and payout reservations. */
export async function sellerBalances(sellerId: string) {
  const [orders, records, payouts] = await Promise.all([dbAll("orders"), dbAll("commission_records"), dbAll("payouts")]);
  let gross = 0, commission = 0, pending = 0, availableGross = 0;
  const recByKey = new Map(records.map((r: any) => [`${r.orderId}:${r.sellerId || ""}`, r]));
  for (const o of orders) {
    if (!isPaidStatus(o.status) || o.status === "REFUND_REQUESTED") continue;
    for (const g of (o.suborders || [])) {
      if ((g.sellerId || "") !== sellerId) continue;
      const rec = recByKey.get(`${o.id}:${sellerId}`);
      const netCommission = rec ? (rec.commission || 0) - (rec.reversedCommission || 0) : (g.commission || 0);
      const netPayout = (g.subtotal || 0) - netCommission;
      gross += g.subtotal || 0; commission += netCommission;
      const st = g.status || o.status;
      if (st === "DELIVERED") availableGross += netPayout; else pending += netPayout;
    }
    // Legacy orders without suborders: fall back to item lines.
    if (!(o.suborders || []).length) {
      const mine = (o.items || []).filter((i: any) => (i.sellerId || "") === sellerId);
      const sub = mine.reduce((s: number, i: any) => s + i.price * i.qty, 0);
      gross += sub; if (o.status === "DELIVERED") availableGross += sub; else pending += sub;
    }
  }
  const mine = payouts.filter((p: any) => p.sellerId === sellerId);
  const reserved = mine.filter((p: any) => ["requested", "approved", "transfer_initiated"].includes(p.status)).reduce((s: number, p: any) => s + Number(p.amount || 0), 0);
  const paidOut = mine.filter((p: any) => p.status === "paid").reduce((s: number, p: any) => s + Number(p.amount || 0), 0);
  const available = Math.max(0, availableGross - reserved - paidOut);
  return { sellerId, currency: "NGN", grossSales: gross, commission: Math.max(0, commission), pendingBalance: Math.max(0, pending), availableBalance: available, reservedForPayouts: reserved, paidOut };
}

export async function finalizeRefund(refund: any, order: any, opts: { actorId?: string; actorRole?: string } = {}) {
  const now = new Date().toISOString();
  const completed = { ...refund, status: "completed", completedAt: now, updatedAt: now };
  await dbPut("refunds", refund.id, completed);
  const refundedTotal = Math.min(order.total || 0, (order.refundedTotal || 0) + Number(refund.amount || 0));
  const fully = refundedTotal >= (order.total || 0);
  const nextStatus = fully ? "REFUNDED" : "PARTIALLY_REFUNDED";
  const updated = { ...order, status: nextStatus, refundedTotal, timeline: [...(order.timeline || []), { status: nextStatus, at: now, actorId: opts.actorId || "", actorRole: opts.actorRole || "SYSTEM", note: `Refund of ${formatAmount(refund.amount)} completed (${refund.provider || "manual settlement"})` }] };
  await dbPut("orders", order.id, updated);
  await reverseCommissionsForRefund(order, Number(refund.amount || 0));
  try { const { reverseEarnForRefund } = await import("./loyalty"); const { getSettings } = await import("./data"); await reverseEarnForRefund(order, Number(refund.amount || 0), await getSettings()); } catch { /* loyalty reversal never blocks refund completion */ }
  if (refund.restock) await reverseInventoryForRefund(order, refund, opts.actorId);
  await audit(opts.actorId || null, opts.actorRole, "refund.completed", "refund", refund.id, { orderId: order.id, amount: refund.amount });
  return { refund: completed, order: updated };
}
const formatAmount = (n: any) => `NGN ${Number(n || 0).toLocaleString("en-NG")}`;

export function maskBankProfile(seller: any) {
  const b = seller?.payoutBank;
  if (!b) return null;
  return { bankName: b.bankName || "", bankCode: b.bankCode || "", accountLast4: b.accountLast4 || "", accountName: b.accountName || "", verifiedStatus: b.verifiedStatus || "manual", updatedAt: b.updatedAt || "" };
}
