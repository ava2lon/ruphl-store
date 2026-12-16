import { dbGet } from "@/lib/db";
import { ensureSeed } from "@/lib/data";
import { authenticateV1Request, apiErr, apiOk, addRateLimitHeaders } from "@/lib/api-v1";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  await ensureSeed();
  const authResult = await authenticateV1Request(req, "orders:read");
  if (authResult instanceof Response) return authResult;
  const { auth, rateLimit } = authResult;

  const { id } = await params;
  const order = await dbGet("orders", id);
  if (!order) return apiErr("Order not found.", 404);

  const sellerItems = order.items.filter((i: any) => i.sellerId === auth.sellerId);
  if (!sellerItems.length) return apiErr("Order not found for this seller.", 404);

  const responseOrder = {
    ...order,
    items: sellerItems,
    suborders: (order.suborders || []).filter((s: any) => s.sellerId === auth.sellerId)
  };

  const response = apiOk({ order: responseOrder });
  return addRateLimitHeaders(response, rateLimit);
}
