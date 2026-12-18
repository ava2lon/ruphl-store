import { dbAll, dbGet, dbPut, dbDelete } from "@/lib/db";
import { ensureSeed, getSellerForUser } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { uid } from "@/lib/pricing";
import { audit } from "@/lib/audit";

const WEBHOOK_EVENTS = [
  "product.created", "product.updated", "product.approved", "product.rejected",
  "inventory.updated", "inventory.low",
  "order.created", "order.paid", "order.shipped", "order.delivered", "order.cancelled",
  "promotion.created", "campaign.created", "campaign.completed"
] as const;

export async function GET() {
  await ensureSeed();
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return err("Seller access required.", 403);
  const seller = await getSellerForUser(user.id);
  if (!seller) return err("Seller profile not found.", 404);

  const endpoints = (await dbAll("webhook_endpoints"))
    .filter((w: any) => w.sellerId === seller.id)
    .map((w: any) => ({
      id: w.id,
      url: w.url,
      events: w.events,
      active: w.active,
      createdAt: w.createdAt
    }))
    .sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt)));

  return ok({ endpoints, availableEvents: WEBHOOK_EVENTS });
}

export async function POST(req: Request) {
  await ensureSeed();
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return err("Seller access required.", 403);
  const seller = await getSellerForUser(user.id);
  if (!seller) return err("Seller profile not found.", 404);

  const b = await body(req);
  const url = String(b.url || "").trim();
  const events = Array.isArray(b.events) ? b.events : [];
  const secret = String(b.secret || "").trim();

  if (!url || !/^https:\/\//.test(url)) return err("Valid HTTPS URL is required.", 400);
  if (events.length === 0) return err("At least one event is required.", 400);
  if (events.some((e: any) => !WEBHOOK_EVENTS.includes(e))) return err("Invalid event type(s).", 400);
  if (!secret || secret.length < 16) return err("Webhook secret must be at least 16 characters.", 400);

  const endpointId = uid("wh_");
  const endpoint = {
    id: endpointId,
    sellerId: seller.id,
    url,
    secret,
    events,
    active: true,
    createdAt: new Date().toISOString()
  };

  await dbPut("webhook_endpoints", endpointId, endpoint);
  await audit(user.id, "SELLER", "webhook.created", "webhook_endpoint", endpointId, { url, events });

  return ok({ endpoint: { ...endpoint, secret: undefined } }, 201);
}
