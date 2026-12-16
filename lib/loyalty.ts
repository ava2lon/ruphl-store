// Loyalty & referrals: append-only auditable ledger (loyalty_txns).
// Balances are always derived server-side from the ledger (with FIFO lot
// expiry); user.loyaltyPoints is a cache updated on every transaction.
import { dbAll, dbGet, dbPut } from "./db";
import { uid } from "./pricing";
import { notify } from "./notify";

export interface LoyaltyConfig { earnPer1000: number; pointValueNGN: number; expiryDays: number; referralBonus: number; tiers: { name: string; min: number }[] }
export function loyaltyConfig(settings: any): LoyaltyConfig {
  const l = settings?.loyalty || {};
  return {
    earnPer1000: Math.max(0, Number(l.earnPer1000 ?? 10)),
    pointValueNGN: Math.max(0, Number(l.pointValueNGN ?? 1)),
    expiryDays: Math.max(30, Number(l.expiryDays ?? 365)),
    referralBonus: Math.max(0, Math.round(Number(l.referralBonus ?? 500))),
    tiers: Array.isArray(l.tiers) && l.tiers.length ? l.tiers : [{ name: "Bronze", min: 0 }, { name: "Silver", min: 1000 }, { name: "Gold", min: 5000 }],
  };
}

export function tierFor(lifetimeEarned: number, cfg: LoyaltyConfig) {
  let t = cfg.tiers[0] || { name: "Bronze", min: 0 };
  for (const x of cfg.tiers) if (lifetimeEarned >= x.min) t = x;
  return t.name;
}

export function referralCodeFor(user: any) {
  if (user?.referralCode) return user.referralCode;
  return "RPH-" + String(user?.id || uid("")).replace(/[^A-Za-z0-9]/g, "").slice(-8).toUpperCase();
}

async function txnsFor(userId: string) {
  return (await dbAll("loyalty_txns")).filter((t: any) => t.userId === userId).sort((a: any, b: any) => String(a.createdAt).localeCompare(String(b.createdAt)));
}

/** FIFO lot accounting: positive txns create lots; spends/reversals consume
 *  oldest lots first. Returns remaining lots (with expiry) + total balance. */
export function computeLots(txns: any[]) {
  const lots: { txnId: string; remaining: number; expiresAt: string }[] = [];
  let balance = 0;
  for (const t of txns) {
    balance += t.points;
    if (t.points > 0) lots.push({ txnId: t.id, remaining: t.points, expiresAt: t.expiresAt || "" });
    else {
      let need = -t.points;
      for (const lot of lots) { if (need <= 0) break; const take = Math.min(lot.remaining, need); lot.remaining -= take; need -= take; }
    }
  }
  return { lots: lots.filter(l => l.remaining > 0), balance };
}

/** Expire lots past their expiry date (idempotent) and return the fresh profile. */
export async function getLoyaltyProfile(userId: string, settings: any) {
  const cfg = loyaltyConfig(settings);
  let user = await dbGet("users", userId);
  if (!user) return null;
  if (!user.referralCode) { user = { ...user, referralCode: referralCodeFor(user) }; await dbPut("users", userId, user); }
  let txns = await txnsFor(userId);
  const { lots } = computeLots(txns);
  const now = Date.now();
  const expiredLots = lots.filter(l => l.expiresAt && new Date(l.expiresAt).getTime() <= now);
  if (expiredLots.length) {
    const amount = expiredLots.reduce((s: number, l: any) => s + l.remaining, 0);
    if (amount > 0) {
      await appendTxn({ userId, points: -amount, type: "expiry", refId: `expiry:${expiredLots.map(l => l.txnId).join(",")}`.slice(0, 120), settings });
      txns = await txnsFor(userId);
    }
  }
  const { balance } = computeLots(txns);
  const lifetimeEarned = txns.filter((t: any) => t.points > 0).reduce((s: number, t: any) => s + t.points, 0);
  return {
    userId, points: Math.max(0, balance), lifetimeEarned, tier: tierFor(lifetimeEarned, cfg),
    referralCode: user.referralCode, config: cfg,
    transactions: txns.slice().reverse().slice(0, 50).map((t: any) => ({ id: t.id, points: t.points, type: t.type, orderId: t.orderId || "", reason: t.reason || "", createdAt: t.createdAt, expiresAt: t.expiresAt || "" })),
  };
}

async function appendTxn(o: { userId: string; points: number; type: string; orderId?: string; refId?: string; reason?: string; expiresAt?: string; settings?: any }) {
  const cfg = loyaltyConfig(o.settings || {});
  const txns = await txnsFor(o.userId);
  if (o.refId && txns.some((t: any) => t.refId === o.refId)) return txns.find((t: any) => t.refId === o.refId);
  const { balance } = computeLots(txns);
  const rec: any = { id: uid("lx"), userId: o.userId, points: Math.round(o.points), type: o.type, orderId: o.orderId || "", refId: o.refId || "", reason: o.reason || "", balanceAfter: balance + Math.round(o.points), createdAt: new Date().toISOString(), expiresAt: o.points > 0 && o.type !== "adjustment_neg" ? (o.expiresAt || new Date(Date.now() + cfg.expiryDays * 86400000).toISOString()) : "" };
  await dbPut("loyalty_txns", rec.id, rec);
  const user = await dbGet("users", o.userId);
  if (user) await dbPut("users", o.userId, { ...user, loyaltyPoints: Math.max(0, rec.balanceAfter), loyaltyUpdatedAt: rec.createdAt });
  return rec;
}

export async function adjustPoints(userId: string, points: number, reason: string, actorId?: string) {
  const rec = await appendTxn({ userId, points, type: "adjustment", reason: reason || `Admin adjustment by ${actorId || "admin"}`, refId: `adj:${uid("")}` });
  return rec;
}

/** Earn points for a verified-paid order (idempotent per order) + referral bonus on the referee's first paid order. */
export async function earnForPaidOrder(order: any, settings: any) {
  const userId = String(order.userId || "");
  if (!userId.startsWith("u_")) return null;
  const cfg = loyaltyConfig(settings);
  const merchandise = Math.max(0, (order.subtotal || 0) - (order.discount || 0) - (order.pointsDiscount || 0));
  const pts = Math.floor(merchandise / 1000) * cfg.earnPer1000;
  let rec = null;
  if (pts > 0) {
    rec = await appendTxn({ userId, points: pts, type: "earn", orderId: order.id, refId: `earn:${order.id}`, reason: `Earned on order ${order.id.slice(0, 12)}…`, settings });
    if (rec && rec.type === "earn") await notify({ userId, type: "loyalty_update", title: `You earned ${pts} RUPHL points`, body: `Order ${order.id} earned ${pts} points (1 point = NGN ${cfg.pointValueNGN}).`, orderId: order.id }).catch(() => {});
  }
  // Referral bonus: once per referee, on their first verified-paid order.
  const user = await dbGet("users", userId);
  if (user?.referredByUserId && cfg.referralBonus > 0) {
    const orders = (await dbAll("orders")).filter((o: any) => o.userId === userId && o.id !== order.id && ["PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "PAID", "PARTIALLY_REFUNDED"].includes(o.status));
    if (orders.length === 0) {
      const refId = `refbonus:${userId}`;
      const before = (await dbAll("loyalty_txns")).some((t: any) => t.refId === refId);
      if (!before) {
        await appendTxn({ userId: user.referredByUserId, points: cfg.referralBonus, type: "referral", orderId: order.id, refId, reason: `Referral bonus — ${user.name || "a new customer"} completed their first order`, settings });
        await notify({ userId: user.referredByUserId, type: "loyalty_update", title: `Referral bonus: +${cfg.referralBonus} points`, body: `A customer you referred completed their first order. ${cfg.referralBonus} points were added to your account.`, orderId: order.id }).catch(() => {});
      }
    }
  }
  return rec;
}

export function pointsDiscountFor(points: number, cfg: LoyaltyConfig, capNGN: number) {
  return Math.min(capNGN, Math.max(0, Math.round(points)) * cfg.pointValueNGN);
}

/** Deduct points for an order (idempotent). Returns the txn or null if insufficient. */
export async function spendForOrder(userId: string, points: number, orderId: string, settings: any) {
  const pts = Math.round(Number(points) || 0);
  if (!(pts > 0) || !userId.startsWith("u_")) return null;
  const profile = await getLoyaltyProfile(userId, settings);
  if (!profile || profile.points < pts) return null;
  return appendTxn({ userId, points: -pts, type: "spend", orderId, refId: `spend:${orderId}`, reason: `Redeemed on order ${orderId.slice(0, 12)}…`, settings });
}

/** Refund points spent on a cancelled/refunded order (idempotent, proportional for partial refunds). */
export async function refundSpendForOrder(order: any, share = 1) {
  const txns = await txnsFor(String(order.userId || ""));
  const spent = txns.find((t: any) => t.refId === `spend:${order.id}` && t.type === "spend");
  if (!spent || !String(order.userId || "").startsWith("u_")) return null;
  const back = Math.floor(Math.abs(spent.points) * Math.min(1, Math.max(0, share)));
  if (back <= 0) return null;
  return appendTxn({ userId: order.userId, points: back, type: "spend_refund", orderId: order.id, refId: `spendrefund:${order.id}:${back}:${spent.id}`, reason: `Points returned for order ${order.id.slice(0, 12)}…` });
}

/** Reverse earned points proportionally when an order is refunded. */
export async function reverseEarnForRefund(order: any, refundAmount: number, settings: any) {
  const userId = String(order.userId || "");
  if (!userId.startsWith("u_")) return null;
  const share = (order.total || 0) > 0 ? Math.min(1, Number(refundAmount || 0) / order.total) : 0;
  const txns = await txnsFor(userId);
  const earned = txns.find((t: any) => t.refId === `earn:${order.id}` && t.type === "earn");
  const recs: any[] = [];
  if (earned && share > 0) {
    const already = txns.filter((t: any) => t.type === "refund_reversal" && t.orderId === order.id).reduce((s: number, t: any) => s + Math.abs(t.points), 0);
    const claw = Math.min(earned.points - already, Math.round(earned.points * share));
    if (claw > 0) {
      const profile = await getLoyaltyProfile(userId, settings);
      const take = Math.min(claw, profile?.points || 0);
      if (take > 0) recs.push(await appendTxn({ userId, points: -take, type: "refund_reversal", orderId: order.id, refId: `rev:${order.id}:${take}:${already}`, reason: `Points reversed for refund on order ${order.id.slice(0, 12)}…`, settings }));
    }
  }
  const spendBack = await refundSpendForOrder(order, share);
  if (spendBack) recs.push(spendBack);
  return recs;
}
