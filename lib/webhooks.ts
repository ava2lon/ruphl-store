import crypto from "node:crypto";
import { dbAll, dbGet, dbPut } from "./db";
import { decryptSecret } from "./crypto";
import { uid } from "./pricing";

export type WebhookEventType =
  | "product.created" | "product.updated" | "product.approved" | "product.rejected"
  | "inventory.updated" | "inventory.low"
  | "order.created" | "order.paid" | "order.shipped" | "order.delivered" | "order.cancelled"
  | "promotion.created" | "campaign.created" | "campaign.completed"
  | "download.created" | "download.completed"
  | "fulfilment.created" | "fulfilment.shipped";

export interface WebhookPayload {
  id: string;
  event: WebhookEventType;
  timestamp: string;
  data: any;
  sellerId: string;
}

const MAX_RETRIES = 5;
const BASE_DELAY_MS = 1000;

export async function dispatchWebhook(event: WebhookEventType, data: any, sellerId: string) {
  const endpoints = await dbAll("webhook_endpoints");
  const sellerEndpoints = endpoints.filter((e: any) => e.sellerId === sellerId && e.active && e.events.includes(event));

  if (sellerEndpoints.length === 0) return;

  const payload: WebhookPayload = {
    id: uid("evt_"),
    event,
    timestamp: new Date().toISOString(),
    data,
    sellerId
  };

  for (const endpoint of sellerEndpoints) {
    await queueWebhookDelivery(endpoint.id, payload, endpoint.secret);
  }
}

async function queueWebhookDelivery(endpointId: string, payload: WebhookPayload, secret: string) {
  const idempotencyKey = `wh_${endpointId}_${payload.id}`;
  const existing = await dbGet("webhook_deliveries", idempotencyKey);
  if (existing) return; // Already queued

  await dbPut("webhook_deliveries", idempotencyKey, {
    id: uid("del_"),
    endpointId,
    eventType: payload.event,
    payload,
    attempt: 1,
    nextRetryAt: new Date().toISOString(),
    idempotencyKey,
    createdAt: new Date().toISOString()
  });
}

export async function processWebhookDeliveries() {
  const now = Date.now();
  const deliveries = await dbAll("webhook_deliveries");
  const pending = deliveries.filter((d: any) =>
    !d.deliveredAt &&
    d.attempt <= MAX_RETRIES &&
    new Date(d.nextRetryAt).getTime() <= now
  );

  for (const delivery of pending) {
    await attemptDelivery(delivery);
  }
}

async function attemptDelivery(delivery: any) {
  const endpoint = await dbGet("webhook_endpoints", delivery.endpointId);
  if (!endpoint || !endpoint.active) {
    await dbPut("webhook_deliveries", delivery.idempotencyKey, { ...delivery, attempt: MAX_RETRIES + 1 });
    return;
  }

  const secret = decryptSecret(endpoint.secret);
  if (!secret) {
    await dbPut("webhook_deliveries", delivery.idempotencyKey, { ...delivery, attempt: MAX_RETRIES + 1 });
    return;
  }

  const payloadString = JSON.stringify(delivery.payload);
  const signature = crypto.createHmac("sha256", secret).update(payloadString).digest("hex");

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    const response = await fetch(endpoint.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Ruphl-Signature": `sha256=${signature}`,
        "X-Ruphl-Event": delivery.eventType,
        "X-Ruphl-Delivery": delivery.idempotencyKey,
        "User-Agent": "Ruphl-Webhooks/1.0"
      },
      body: payloadString,
      signal: controller.signal
    });

    clearTimeout(timeout);

    const responseBody = await response.text().catch(() => "");

    if (response.ok) {
      await dbPut("webhook_deliveries", delivery.idempotencyKey, {
        ...delivery,
        deliveredAt: new Date().toISOString(),
        responseStatus: response.status,
        responseBody
      });
    } else {
      throw new Error(`HTTP ${response.status}: ${responseBody}`);
    }
  } catch (error: any) {
    const nextAttempt = delivery.attempt + 1;
    const delay = BASE_DELAY_MS * Math.pow(2, nextAttempt - 1); // Exponential backoff
    const nextRetryAt = new Date(Date.now() + delay).toISOString();

    if (nextAttempt > MAX_RETRIES) {
      await dbPut("webhook_deliveries", delivery.idempotencyKey, {
        ...delivery,
        attempt: nextAttempt,
        responseStatus: 0,
        responseBody: error.message,
        nextRetryAt
      });
    } else {
      await dbPut("webhook_deliveries", delivery.idempotencyKey, {
        ...delivery,
        attempt: nextAttempt,
        nextRetryAt
      });
    }
  }
}

// Convenience functions for common events
export async function emitProductEvent(event: "product.created" | "product.updated" | "product.approved" | "product.rejected", product: any) {
  await dispatchWebhook(event, { product }, product.sellerId);
}

export async function emitInventoryEvent(event: "inventory.updated" | "inventory.low", product: any, variant: any, stock: number) {
  await dispatchWebhook(event, { product: { id: product.id, slug: product.slug, name: product.name }, variant: { id: variant.id, label: variant.label }, stock }, product.sellerId);
}

export async function emitOrderEvent(event: "order.created" | "order.paid" | "order.shipped" | "order.delivered" | "order.cancelled", order: any, sellerId: string) {
  // Filter order to only include this seller's items
  const sellerItems = order.items.filter((i: any) => i.sellerId === sellerId);
  const sellerSuborders = (order.suborders || []).filter((s: any) => s.sellerId === sellerId);
  await dispatchWebhook(event, { order: { ...order, items: sellerItems, suborders: sellerSuborders } }, sellerId);
}

export async function emitDownloadEvent(event: "download.created" | "download.completed", download: any, order: any, sellerId: string) {
  await dispatchWebhook(event, { download, order: { id: order.id, userId: order.userId, email: order.email, total: order.total } }, sellerId);
}

export async function emitFulfilmentEvent(event: "fulfilment.created" | "fulfilment.shipped", fulfilment: any, order: any, sellerId: string) {
  await dispatchWebhook(event, { fulfilment, order: { id: order.id, userId: order.userId, email: order.email, total: order.total }, productId: fulfilment.productId, variantId: fulfilment.variantId, productType: fulfilment.productType }, sellerId);
}

