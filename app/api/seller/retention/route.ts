import { dbAll, dbPut } from "@/lib/db";
import { ensureSeed, getSellerForUser } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { uid } from "@/lib/pricing";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";

const TYPES = ["abandoned_cart", "back_in_stock", "follow_up", "repeat_offer", "new_product_announcement"] as const;
const STATUSES = ["draft", "scheduled", "active", "paused", "completed"] as const;
const CHANNELS = ["email", "sms", "in_app"];

async function mySeller() {
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return { error: err("Seller access required.", 403) };
  const seller = await getSellerForUser(user.id);
  if (!seller) return { error: err("Seller profile not found.", 404) };
  return { user, seller };
}

function normalize(c: any) {
  return {
    id: c.id, type: c.type, status: c.status, subject: c.subject, body: c.body,
    channels: c.channels || [], segmentIds: c.segment_ids || [],
    startsAt: c.starts_at, endsAt: c.ends_at,
    sentCount: c.sent_count || 0, conversionCount: c.conversion_count || 0,
    createdAt: c.created_at, updatedAt: c.updated_at, sellerId: c.sellerId
  };
}

/** Members of a segment for this seller, computed from real orders and events. */
async function segmentMembers(segment: any, sellerId: string) {
  const rule = segment.rule || {};
  const orders = (await dbAll("orders")).filter((o: any) => o.items.some((i: any) => i.sellerId === sellerId));
  const paid = orders.filter((o: any) => ["PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "PAID"].includes(o.status));
  const byUser: Record<string, { orders: any[]; spent: number }> = {};
  for (const o of paid) {
    const u = o.userId || o.email;
    if (!u) continue;
    if (!byUser[u]) byUser[u] = { orders: [], spent: 0 };
    byUser[u].orders.push(o);
    byUser[u].spent += Number(o.total || 0);
  }
  const minOrders = Number(rule.minOrders || 0);
  const minSpent = Number(rule.minSpentKobo || 0);
  const boughtProducts = Array.isArray(rule.boughtProductIds) ? rule.boughtProductIds : [];
  const inactiveSince = rule.inactiveSinceDays ? Date.now() - Number(rule.inactiveSinceDays) * 86400000 : null;
  const members: string[] = [];
  for (const [u, d] of Object.entries(byUser)) {
    if (minOrders && d.orders.length < minOrders) continue;
    if (minSpent && d.spent < minSpent) continue;
    if (boughtProducts.length && !d.orders.some((o: any) => o.items.some((i: any) => boughtProducts.includes(i.productId)))) continue;
    if (inactiveSince !== null && new Date(d.orders[d.orders.length - 1].createdAt).getTime() > inactiveSince) continue;
    members.push(u);
  }
  return members;
}

export async function GET(req: Request) {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const { searchParams } = new URL(req.url);
  if (searchParams.get("scan") === "abandoned") {
    const carts = (await dbAll("carts"));
    const orders = (await dbAll("orders"));
    const allProducts = await dbAll("products");
    const orderCartEmails = new Set(orders.map((o: any) => o.email || o.userId));
    const now = Date.now();
    const cutoff = now - 24 * 60 * 60 * 1000;
    const abandoned: any[] = [];
    for (const c of carts) {
      if (!c.items || !c.items.length) continue;
      const items = c.items.filter((i: any) => {
        const p = allProducts.find((x: any) => x.id === i.productId);
        return p && p.sellerId === a.seller.id;
      });
      if (!items.length) continue;
      const owner = String(c.ownerKey || c.id);
      if (orderCartEmails.has(owner)) continue;
      if (new Date(c.updatedAt || c.createdAt).getTime() > cutoff) continue;
      abandoned.push({ cartId: c.id, ownerKey: owner, items, updatedAt: c.updatedAt });
    }
    return ok({ abandoned: abandoned.slice(0, 50) });
  }
  const campaigns = (await dbAll("retention_campaigns")).filter((c: any) => c.sellerId === a.seller.id)
    .sort((x: any, y: any) => String(y.createdAt || "").localeCompare(String(x.createdAt || ""))).map(normalize);
  return ok({ campaigns, types: TYPES, statuses: STATUSES, channels: CHANNELS });
}

export async function POST(req: Request) {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const b: any = await body(req);
  const action = String(b.action || "create");
  if (action === "send") {
    const id = String(b.id || "");
    const campaign = (await dbAll("retention_campaigns")).find((c: any) => c.id === id && c.sellerId === a.seller.id);
    if (!campaign) return err("Campaign not found.", 404);
    if (campaign.status !== "active" && campaign.status !== "scheduled") return err("Campaign is not active.", 400);
    const segment = campaign.segment_ids && campaign.segment_ids.length
      ? (await dbAll("customer_segments")).find((s: any) => s.id === campaign.segment_ids[0]) : null;
    const members = segment ? await segmentMembers(segment, a.seller.id) : [];
    let sent = 0;
    for (const m of members.slice(0, 200)) {
      const u = typeof m === "string" && m.includes("@") ? (await dbAll("users")).find((x: any) => x.email === m || x.id === m) : await (await dbAll("users")).find((x: any) => x.id === m);
      if (!u) continue;
      const prefs = u.notificationPrefs || {};
      const isMarketing = campaign.type !== "order_confirmation";
      if (isMarketing && prefs.marketing === false) continue;
      await notify({ userId: u.id, sellerId: a.seller.id, email: u.email, type: "promo", title: campaign.subject || "Update from " + a.seller.storeName, body: campaign.body || "", orderId: "" });
      sent++;
    }
    await dbPut("retention_campaigns", id, { ...campaign, sent_count: (campaign.sent_count || 0) + sent, status: "completed", updatedAt: new Date().toISOString() });
    await audit(a.user.id, a.user.role, "seller.retention_sent", "retention_campaign", id, { sent, members: members.length });
    return ok({ sent, members: members.length });
  }

  const type = TYPES.includes(b.type) ? b.type : TYPES[0];
  const status = STATUSES.includes(b.status) ? b.status : "draft";
  const subject = String(b.subject || "").trim().slice(0, 160);
  const bodyText = String(b.body || "").trim().slice(0, 5000);
  const channels = Array.isArray(b.channels) ? b.channels.filter((c: any) => CHANNELS.includes(c)).slice(0, 3) : ["in_app"];
  const segmentIds = Array.isArray(b.segmentIds) ? b.segmentIds.map(String).slice(0, 10) : [];
  if (!subject || !bodyText) return err("Subject and body are required.", 400);

  const rec: any = {
    id: uid("ret"), sellerId: a.seller.id, segment_ids: segmentIds, type, status, subject, body: bodyText, channels,
    starts_at: b.startsAt || null, ends_at: b.endsAt || null,
    sent_count: 0, conversion_count: 0,
    created_at: new Date().toISOString(), updated_at: new Date().toISOString()
  };
  await dbPut("retention_campaigns", rec.id, rec);
  await audit(a.user.id, a.user.role, "seller.retention_created", "retention_campaign", rec.id, { type, status });
  return ok({ campaign: normalize(rec) }, 201);
}

export async function PATCH(req: Request) {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const b = await body(req);
  const id = String(b.id || "");
  const campaign = (await dbAll("retention_campaigns")).find((c: any) => c.id === id && c.sellerId === a.seller.id);
  if (!campaign) return err("Campaign not found.", 404);
  const updated: any = { ...campaign, updated_at: new Date().toISOString() };
  for (const k of ["type", "status", "subject", "body"]) if (b[k] !== undefined) updated[k] = b[k];
  if (b.channels !== undefined) updated.channels = Array.isArray(b.channels) ? b.channels : campaign.channels;
  if (b.segmentIds !== undefined) updated.segment_ids = Array.isArray(b.segmentIds) ? b.segmentIds : campaign.segment_ids;
  if (b.startsAt !== undefined) updated.starts_at = b.startsAt;
  if (b.endsAt !== undefined) updated.ends_at = b.endsAt;
  await dbPut("retention_campaigns", id, updated);
  await audit(a.user.id, a.user.role, "seller.retention_updated", "retention_campaign", id, { changes: b });
  return ok({ campaign: normalize(updated) });
}

export async function DELETE(req: Request) {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const id = new URL(req.url).searchParams.get("id") || "";
  const campaign = (await dbAll("retention_campaigns")).find((c: any) => c.id === id && c.sellerId === a.seller.id);
  if (!campaign) return err("Campaign not found.", 404);
  await dbPut("retention_campaigns", id, { ...campaign, status: "completed", updated_at: new Date().toISOString() });
  await audit(a.user.id, a.user.role, "seller.retention_archived", "retention_campaign", id, {});
  return ok({ done: true });
}
