import { dbGet, dbPut, dbDelete } from "@/lib/db";
import { ensureSeed, getSellerForUser } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { audit } from "@/lib/audit";

const WEBHOOK_EVENTS = [
  "product.created", "product.updated", "product.approved", "product.rejected",
  "inventory.updated", "inventory.low",
  "order.created", "order.paid", "order.shipped", "order.delivered", "order.cancelled"
] as const;

type WebhookEndpoint = {
  id: string;
  sellerId: string;
  url: string;
  secret: string;
  events: string[];
  active: boolean;
  createdAt: string;
  updatedAt?: string;
};

function toEndpoint(e: any): WebhookEndpoint {
  return {
    id: e.id,
    sellerId: e.sellerId,
    url: e.url,
    secret: e.secret,
    events: e.events,
    active: e.active,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt
  };
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  await ensureSeed();
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return err("Seller access required.", 403);
  const seller = await getSellerForUser(user.id);
  if (!seller) return err("Seller profile not found.", 404);

  const { id } = await params;
  const endpoint = await dbGet("webhook_endpoints", id);
  if (!endpoint || endpoint.sellerId !== seller.id) return err("Webhook endpoint not found.", 404);

  const ep = toEndpoint(endpoint);
  const b = await body(req);
  const action = String(b.action || "");

  if (action === "update") {
    const url = String(b.url || ep.url).trim();
    const events = Array.isArray(b.events) ? b.events : ep.events;
    const active = b.active !== undefined ? Boolean(b.active) : ep.active;
    const secret = String(b.secret || "").trim();

    if (!url || !/^https:\/\//.test(url)) return err("Valid HTTPS URL is required.", 400);
    if (events.length > 0 && events.some((e: any) => !WEBHOOK_EVENTS.includes(e))) return err("Invalid event type(s).", 400);
    if (secret && secret.length < 16) return err("Webhook secret must be at least 16 characters.", 400);

    const updated: WebhookEndpoint = { 
      ...ep,
      url, 
      secret: secret || ep.secret,
      events: events.length > 0 ? events : ep.events, 
      active, 
      updatedAt: new Date().toISOString() 
    };

    await dbPut("webhook_endpoints", id, updated);
    await audit(user.id, "SELLER", "webhook.updated", "webhook_endpoint", id, { url, events, active });

    return ok({ endpoint: { ...updated, secret: undefined } });
  }

  if (action === "disable") {
    const updated: WebhookEndpoint = { 
      ...ep, 
      active: false, 
      updatedAt: new Date().toISOString() 
    };
    await dbPut("webhook_endpoints", id, updated);
    await audit(user.id, "SELLER", "webhook.disabled", "webhook_endpoint", id, {});
    return ok({ done: true });
  }

  if (action === "enable") {
    const updated: WebhookEndpoint = { 
      ...ep, 
      active: true, 
      updatedAt: new Date().toISOString() 
    };
    await dbPut("webhook_endpoints", id, updated);
    await audit(user.id, "SELLER", "webhook.enabled", "webhook_endpoint", id, {});
    return ok({ done: true });
  }

  if (action === "rotate-secret") {
    const secret = String(b.secret || "").trim();
    if (!secret || secret.length < 16) return err("Webhook secret must be at least 16 characters.", 400);
    const updated: WebhookEndpoint = { 
      ...ep, 
      secret, 
      updatedAt: new Date().toISOString() 
    };
    await dbPut("webhook_endpoints", id, updated);
    await audit(user.id, "SELLER", "webhook.secret_rotated", "webhook_endpoint", id, {});
    return ok({ done: true, message: "Secret rotated." });
  }

  return err("Unknown action. Use: update, disable, enable, rotate-secret.", 400);
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  await ensureSeed();
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return err("Seller access required.", 403);
  const seller = await getSellerForUser(user.id);
  if (!seller) return err("Seller profile not found.", 404);

  const { id } = await params;
  const endpoint = await dbGet("webhook_endpoints", id);
  if (!endpoint || endpoint.sellerId !== seller.id) return err("Webhook endpoint not found.", 404);

  await dbDelete("webhook_endpoints", id);
  await audit(user.id, "SELLER", "webhook.deleted", "webhook_endpoint", id, { url: endpoint.url });
  return ok({ done: true });
}
