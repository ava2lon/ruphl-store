// In-app notifications + best-effort email. Records are persisted first with
// emailStatus queued/sent/logged; POST /api/notifications/process retries
// queued mail (call it from Vercel Cron with CRON_SECRET in production).
import crypto from "node:crypto";
import { dbAll, dbGet, dbPut } from "./db";
import { uid } from "./pricing";
import { sendEmail } from "./mail";
import { audit } from "./audit";

export type NotifyEvent = "order_confirmation" | "payment_success" | "payment_failed" | "order_assigned" | "order_processing" | "shipment_dispatched" | "delivered" | "refund_update" | "payout_update" | "price_drop" | "back_in_stock" | "promo" | "loyalty_update" | "ticket_update" | "review_update";

const MARKETING_TYPES = new Set(["promo", "price_drop", "back_in_stock"]);
const unsubSecret = () => process.env.AUTH_SECRET || "ruphl-dev-secret-change-me";
export function makeUnsubscribeToken(userId: string) { const body = Buffer.from(JSON.stringify({ userId, purpose: "unsub", exp: Date.now() + 1000*60*60*24*90 })).toString("base64url"); const sig = crypto.createHmac("sha256", unsubSecret()).update(body).digest("base64url"); return `${body}.${sig}`; }
export function verifyUnsubscribeToken(token: string): string | null { try { const [body, sig] = token.split("."); const expect = crypto.createHmac("sha256", unsubSecret()).update(body).digest("base64url"); if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return null; const p = JSON.parse(Buffer.from(body, "base64url").toString()); return p.purpose === "unsub" && p.exp > Date.now() ? p.userId : null; } catch { return null; } }

export async function notify(opts: { userId?: string; sellerId?: string; audienceRole?: string; email?: string; type: NotifyEvent | string; title: string; body: string; orderId?: string }) {
  // Notification preferences (server-side, auditable): marketing types need
  // consent; price/back-in-stock alerts can be toggled; email can be muted.
  let prefs: any = null;
  if (opts.userId) { const u = await dbGet("users", opts.userId); prefs = u?.notificationPrefs || null; }
  const isMarketing = MARKETING_TYPES.has(String(opts.type));
  if (prefs && isMarketing && prefs.marketing === false) return null;
  if (prefs && opts.type === "price_drop" && prefs.priceAlerts === false) return null;
  if (prefs && opts.type === "back_in_stock" && prefs.backInStock === false) return null;
  const sendMail = opts.email && !(prefs && prefs.emailMarketing === false);
  const id = uid("ntf");
  const rec: any = { id, userId: opts.userId || "", sellerId: opts.sellerId || "", audienceRole: opts.audienceRole || "", type: opts.type, title: opts.title, body: opts.body, orderId: opts.orderId || "", emailTo: opts.email || "", emailStatus: "queued", read: false, createdAt: new Date().toISOString() };
  await dbPut("notifications", id, rec);
  if (sendMail) {
    const base = process.env.NEXT_PUBLIC_SITE_URL || "https://ruphl-store.vercel.app";
    const footer = isMarketing && opts.userId ? `\n\n—\nYou're receiving this because you saved items or opted in on RUPHL. Unsubscribe from marketing: ${base}/api/notifications/unsubscribe?token=${makeUnsubscribeToken(opts.userId)}` : "";
    const r = await sendEmail({ to: opts.email as string, subject: opts.title, text: `${opts.title}\n\n${opts.body}${footer}` });
    rec.emailStatus = r.delivered ? "sent" : "logged";
    await dbPut("notifications", id, rec);
  } else rec.emailStatus = "none";
  return rec;
}

async function sellerUserId(sellerId: string) {
  if (!sellerId) return "";
  const s = (await dbAll("sellers")).find((x: any) => x.id === sellerId);
  return s?.userId || "";
}

/** Fan out the standard order notifications to buyer, sellers and admins. */
export async function notifyOrderEvent(order: any, type: NotifyEvent, title: string, body: string, opts: { emailBuyer?: boolean; notifySellers?: boolean; notifyAdmins?: boolean } = {}) {
  const buyerId = String(order.userId || "").startsWith("u_") ? order.userId : "";
  const sellerIds: string[] = [...new Set((order.suborders || order.items || []).map((x: any) => x.sellerId).filter(Boolean))] as string[];
  if (buyerId || opts.emailBuyer) await notify({ userId: buyerId, email: opts.emailBuyer ? order.email : undefined, type, title, body, orderId: order.id });
  if (opts.notifySellers) for (const sid of sellerIds) {
    const uidSeller = await sellerUserId(sid);
    if (uidSeller) await notify({ userId: uidSeller, sellerId: sid, type: "order_assigned", title: `New order assigned — ${order.id.slice(0, 12)}…`, body: `Order ${order.id} contains items from your store. Open Seller Central to fulfil your part.`, orderId: order.id });
  }
  if (opts.notifyAdmins) await notify({ audienceRole: "ADMIN", type, title, body, orderId: order.id });
}

/** Notify every seller on an order plus the buyer (used for refund updates). */
export async function notifyRefundParties(order: any, title: string, body: string) {
  const buyerId = String(order.userId || "").startsWith("u_") ? order.userId : "";
  if (buyerId) await notify({ userId: buyerId, email: order.email, type: "refund_update", title, body, orderId: order.id });
  const sellerIds: string[] = [...new Set((order.items || []).map((x: any) => x.sellerId).filter(Boolean))] as string[];
  for (const sid of sellerIds) { const su = await sellerUserId(sid); if (su) await notify({ userId: su, sellerId: sid, type: "refund_update", title: `Refund update on order ${order.id.slice(0, 12)}…`, body, orderId: order.id }); }
  await notify({ audienceRole: "ADMIN", type: "refund_update", title, body, orderId: order.id });
}

export async function listNotificationsFor(user: { id: string; role: string }, limit = 30) {
  await ensureSellerLink(user);
  const all = await dbAll("notifications");
  const mine = all.filter((n: any) =>
    n.userId === user.id ||
    (user.role === "ADMIN" && n.audienceRole === "ADMIN" && !n.userId));
  return mine.sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, limit);
}
async function ensureSellerLink(_u: any) { /* seller notifications are addressed by userId directly */ }

export async function retryQueuedNotifications(limit = 20) {
  const all = await dbAll("notifications");
  const queued = all.filter((n: any) => n.emailStatus === "queued" && n.emailTo).slice(0, limit);
  let sent = 0;
  for (const n of queued) {
    const r = await sendEmail({ to: n.emailTo, subject: n.title, text: `${n.title}\n\n${n.body}` });
    await dbPut("notifications", n.id, { ...n, emailStatus: r.delivered ? "sent" : "logged", retriedAt: new Date().toISOString() });
    sent++;
  }
  await audit(null, "SYSTEM", "notifications.retried", "notifications", "", { count: sent });
  return { retried: sent };
}

/** Price-drop / back-in-stock alerts for wishlisted products. Compares the
 *  snapshot stored when the item was saved (user.wishlistMeta) with the new
 *  product state; snapshots update after an alert so users are not spammed. */
export async function checkWishlistAlerts(before: any, after: any) {
  if (!before || !after?.id) return;
  const users = (await dbAll("users")).filter((u: any) => (u.wishlist || []).includes(after.id));
  if (!users.length) return;
  const stockOf = (p: any) => (p.variants || []).reduce((s: number, v: any) => s + (Number(v.stock) || 0), 0);
  const beforeStock = stockOf(before), afterStock = stockOf(after);
  const beforePrice = Math.min(...(before.variants?.length ? before.variants.map((v: any) => (before.price || 0) + (v.modifier || 0)) : [before.price || 0]));
  const afterPrice = Math.min(...(after.variants?.length ? after.variants.map((v: any) => (after.price || 0) + (v.modifier || 0)) : [after.price || 0]));
  for (const u of users) {
    const meta = { ...(u.wishlistMeta || {}) };
    const snap = meta[after.id] || { price: beforePrice, stock: beforeStock };
    let dirty = false;
    if (afterPrice < snap.price) {
      await notify({ userId: u.id, email: u.email, type: "price_drop", title: `Price drop: ${after.name}`, body: `${after.name} is now NGN ${afterPrice.toLocaleString("en-NG")} (was NGN ${snap.price.toLocaleString("en-NG")} when you saved it).` });
      meta[after.id] = { ...snap, price: afterPrice }; dirty = true;
    }
    if (snap.stock === 0 && afterStock > 0) {
      await notify({ userId: u.id, email: u.email, type: "back_in_stock", title: `Back in stock: ${after.name}`, body: `${after.name} is available again at NGN ${afterPrice.toLocaleString("en-NG")}.` });
      meta[after.id] = { ...(meta[after.id] || snap), stock: afterStock }; dirty = true;
    }
    if (dirty) await dbPut("users", u.id, { ...u, wishlistMeta: meta });
  }
}
