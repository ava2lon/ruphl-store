import { dbAll, dbGet, dbPut } from "@/lib/db";
import { ensureSeed, getSettings } from "@/lib/data";
import { authenticateV1Request, apiErr, apiOk, addRateLimitHeaders } from "@/lib/api-v1";
import { audit } from "@/lib/audit";
import { checkIdempotency, saveIdempotency } from "@/lib/api-auth";

const ALLOWED_FULFILLMENT_STATUSES = ["PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"] as const;

export async function GET(req: Request) {
  await ensureSeed();
  const authResult = await authenticateV1Request(req, "orders:read");
  if (authResult instanceof Response) return authResult;
  const { auth, rateLimit } = authResult;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") || undefined;
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 50)));
  const offset = Math.max(0, Number(searchParams.get("offset") || 0));

  const allOrders = await dbAll("orders");
  let orders = allOrders.filter((o: any) => o.items.some((i: any) => i.sellerId === auth.sellerId));

  if (status) orders = orders.filter((o: any) => o.status === status);

  orders = orders.map((o: any) => ({
    ...o,
    items: o.items.filter((i: any) => i.sellerId === auth.sellerId),
    suborders: (o.suborders || []).filter((s: any) => s.sellerId === auth.sellerId)
  }));

  const total = orders.length;
  const paginated = orders.slice(offset, offset + limit);

  const response = apiOk({ orders: paginated, total, limit, offset });
  return addRateLimitHeaders(response, rateLimit);
}

export async function PATCH(req: Request) {
  await ensureSeed();
  const authResult = await authenticateV1Request(req, "orders:fulfill");
  if (authResult instanceof Response) return authResult;
  const { auth, rateLimit } = authResult;

  const idempotencyKey = req.headers.get("idempotency-key");
  if (idempotencyKey) {
    const { exists, response } = await checkIdempotency(idempotencyKey, auth.sellerId);
    if (exists && response) {
      const res = apiOk(response.body, response.status);
      return addRateLimitHeaders(res, rateLimit);
    }
  }

  try {
    const body = await req.json();
    const { orderId, status, trackingCode, carrier, trackingUrl } = body;

    if (!orderId) return apiErr("orderId is required.", 400);

    const order = await dbGet("orders", orderId);
    if (!order) return apiErr("Order not found.", 404);

    const sellerItems = order.items.filter((i: any) => i.sellerId === auth.sellerId);
    if (!sellerItems.length) return apiErr("Order not found for this seller.", 404);

    if (status) {
      if (!ALLOWED_FULFILLMENT_STATUSES.includes(status)) return apiErr("Invalid fulfillment status.", 400);
      const currentIdx = ALLOWED_FULFILLMENT_STATUSES.indexOf(order.status);
      const newIdx = ALLOWED_FULFILLMENT_STATUSES.indexOf(status);
      if (currentIdx >= 0 && newIdx >= 0 && newIdx <= currentIdx) {
        return apiErr("Cannot move order backwards in fulfillment.", 400);
      }
      if (["SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"].includes(status) && !["PAID", "PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"].includes(order.status)) {
        return apiErr("Order must be paid before shipping.", 400);
      }
    }

    const suborderIdx = (order.suborders || []).findIndex((s: any) => s.sellerId === auth.sellerId);
    const updatedSuborders = [...(order.suborders || [])];
    if (suborderIdx >= 0) {
      updatedSuborders[suborderIdx] = { ...updatedSuborders[suborderIdx], status: status || updatedSuborders[suborderIdx].status };
      if (trackingCode) updatedSuborders[suborderIdx].trackingCode = trackingCode;
      if (carrier) updatedSuborders[suborderIdx].carrier = carrier;
    }

    const subStatuses = updatedSuborders.map((s: any) => s.status);
    const parentStatuses = [...new Set(subStatuses)].sort((a, b) => ALLOWED_FULFILLMENT_STATUSES.indexOf(a) - ALLOWED_FULFILLMENT_STATUSES.indexOf(b));
    const newParentStatus = parentStatuses[parentStatuses.length - 1] || order.status;

    const updated = {
      ...order,
      status: newParentStatus,
      suborders: updatedSuborders,
      timeline: [...(order.timeline || []), { status: status || newParentStatus, at: new Date().toISOString(), note: `Seller fulfillment update: ${status || "updated"}` }]
    } as any;

    await dbPut("orders", orderId, updated);
    await audit(auth.sellerId, "SELLER", "order.fulfillment_updated", "order", orderId, { status, trackingCode, carrier });

    const responseOrder = {
      ...updated,
      items: updated.items.filter((i: any) => i.sellerId === auth.sellerId),
      suborders: updated.suborders.filter((s: any) => s.sellerId === auth.sellerId)
    };

    const response = apiOk({ order: responseOrder });
    if (idempotencyKey) await saveIdempotency(idempotencyKey, auth.sellerId, { order: responseOrder }, 200);
    return addRateLimitHeaders(response, rateLimit);
  } catch (e) {
    return apiErr("Invalid request body.", 400);
  }
}
