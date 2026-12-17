import { dbAll, dbPut, dbDelete } from "@/lib/db";
import { ensureSeed, getSellerForUser } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { uid } from "@/lib/pricing";
import { audit } from "@/lib/audit";

async function mySeller() {
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return { error: err("Seller access required.", 403) };
  const seller = await getSellerForUser(user.id);
  if (!seller) return { error: err("Seller profile not found.", 404) };
  return { user, seller };
}

const VALID_EVENTS = ["impression", "view", "click", "add_to_cart", "purchase", "coupon_used"];

export async function GET(req: Request) {
  await ensureSeed();
  const a = await mySeller();
  if ("error" in a) return a.error;
  const { searchParams } = new URL(req.url);
  let all = (await dbAll("marketing_events")).filter((e: any) => e.sellerId === a.seller.id);
  const campaign = searchParams.get("campaignId");
  const type = searchParams.get("type");
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  if (campaign) all = all.filter((e: any) => e.campaignId === campaign);
  if (type && VALID_EVENTS.includes(type)) all = all.filter((e: any) => e.eventType === type);
  if (from) all = all.filter((e: any) => String(e.createdAt || "").localeCompare(from) >= 0);
  if (to) all = all.filter((e: any) => String(e.createdAt || "").localeCompare(to) <= 0);
  all.sort((x: any, y: any) => String(y.createdAt || "").localeCompare(String(x.createdAt || "")));
  return ok({ events: all });
}

export async function POST(req: Request) {
  await ensureSeed();
  const a = await mySeller();
  if ("error" in a) return a.error;
  const b = await body(req);
  const eventType = b.eventType;
  if (!VALID_EVENTS.includes(eventType)) return err("Invalid event type.", 400);
  const campaignId = b.campaignId || null;
  if (campaignId) {
    const c = (await dbAll("marketing_campaigns")).find((x: any) => x.id === campaignId && x.sellerId === a.seller.id);
    if (!c) return err("Campaign not found.", 404);
  }
  const rec = {
    id: uid("mev"),
    sellerId: a.seller.id,
    campaignId,
    eventType,
    productId: b.productId || null,
    userId: b.userId || null,
    metadata: b.metadata || {},
    createdAt: new Date().toISOString(),
  };
  await dbPut("marketing_events", rec.id, rec);
  await audit(a.user.id, a.user.role, "seller.marketing_event", "marketing_event", rec.id, { eventType, campaignId, productId: b.productId });
  return ok({ event: rec }, 201);
}

export async function DELETE(req: Request) {
  await ensureSeed();
  const a = await mySeller();
  if ("error" in a) return a.error;
  const id = new URL(req.url).searchParams.get("id") || "";
  const e = (await dbAll("marketing_events")).find((x: any) => x.id === id && x.sellerId === a.seller.id);
  if (!e) return err("Event not found.", 404);
  await dbDelete("marketing_events", id);
  await audit(a.user.id, a.user.role, "seller.marketing_event_deleted", "marketing_event", id, {});
  return ok({ done: true });
}
