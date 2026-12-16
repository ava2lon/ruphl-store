// In-app notifications + best-effort email. Records are persisted first with
// emailStatus queued/sent/logged; POST /api/notifications/process retries
// queued mail (call it from Vercel Cron with CRON_SECRET in production).
import { dbAll, dbPut } from "./db";
import { uid } from "./pricing";
import { sendEmail } from "./mail";
import { audit } from "./audit";

export type NotifyEvent = "order_confirmation" | "payment_success" | "payment_failed" | "order_assigned" | "order_processing" | "shipment_dispatched" | "delivered" | "refund_update" | "payout_update";

export async function notify(opts: { userId?: string; sellerId?: string; audienceRole?: string; email?: string; type: NotifyEvent | string; title: string; body: string; orderId?: string }) {
  const id = uid("ntf");
  const rec: any = { id, userId: opts.userId || "", sellerId: opts.sellerId || "", audienceRole: opts.audienceRole || "", type: opts.type, title: opts.title, body: opts.body, orderId: opts.orderId || "", emailTo: opts.email || "", emailStatus: "queued", read: false, createdAt: new Date().toISOString() };
  await dbPut("notifications", id, rec);
  if (opts.email) {
    const r = await sendEmail({ to: opts.email, subject: opts.title, text: `${opts.title}\n\n${opts.body}` });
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
