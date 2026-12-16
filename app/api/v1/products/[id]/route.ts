import { dbGet, dbPut, dbDelete } from "@/lib/db";
import { ensureSeed, enrichProduct } from "@/lib/data";
import { authenticateV1Request, apiErr, apiOk, addRateLimitHeaders } from "@/lib/api-v1";
import { cleanProduct } from "@/lib/products";
import { audit } from "@/lib/audit";
import { recordMovement } from "@/lib/inventory";
import { checkIdempotency, saveIdempotency } from "@/lib/api-auth";

function uid(prefix = "") { return prefix + Math.random().toString(36).slice(2, 10); }

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  await ensureSeed();
  const authResult = await authenticateV1Request(req, "products:read");
  if (authResult instanceof Response) return authResult;
  const { auth, rateLimit } = authResult;

  const { id } = await params;
  const product = await dbGet("products", id);
  if (!product || product.sellerId !== auth.sellerId) return apiErr("Product not found.", 404);

  const enriched = await enrichProduct(product);
  const response = apiOk({ product: enriched });
  return addRateLimitHeaders(response, rateLimit);
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  await ensureSeed();
  const authResult = await authenticateV1Request(req, "products:write");
  if (authResult instanceof Response) return authResult;
  const { auth, rateLimit } = authResult;

  const { id } = await params;
  const product = await dbGet("products", id);
  if (!product || product.sellerId !== auth.sellerId) return apiErr("Product not found.", 404);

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
    const cleaned = cleanProduct(body, product);
    if (!cleaned) return apiErr("Invalid product data.", 400);

    const validImages = cleaned.images.filter((u: string) => u.startsWith("https://") || u.startsWith("data:image/"));
    if (validImages.length === 0) return apiErr("At least one valid product image is required.", 400);
    cleaned.images = validImages;

    const oldVariants = product.variants || [];
    const newVariants = cleaned.variants || [];
    for (const nv of newVariants) {
      const ov = oldVariants.find((v: any) => v.id === nv.id);
      if (ov && nv.stock !== ov.stock) {
        await recordMovement({
          productId: product.id,
          variantId: nv.id,
          sellerId: auth.sellerId,
          delta: nv.stock - ov.stock,
          stockBefore: ov.stock,
          stockAfter: nv.stock,
          reason: "STOCK_ADJUSTED",
          refId: product.id,
          actorId: auth.key.id
        });
      }
    }

    let newStatus = cleaned.status || product.status;
    if (newStatus !== "PENDING_REVIEW" && newStatus !== "ACTIVE" && newStatus !== "ARCHIVED") {
      newStatus = product.status;
    }

    if (product.status === "ACTIVE" && newStatus === "ACTIVE" && (body.name || body.price || body.description || body.images)) {
      newStatus = "PENDING_REVIEW";
    }

    const updated = {
      ...product,
      ...cleaned,
      status: newStatus,
      updatedAt: new Date().toISOString()
    };

    await dbPut("products", id, updated);
    await audit(auth.sellerId, "SELLER", "product.updated", "product", id, { changes: Object.keys(body) });

    const enriched = await enrichProduct(updated);
    const response = apiOk({ product: enriched });
    if (idempotencyKey) await saveIdempotency(idempotencyKey, auth.sellerId, { product: enriched }, 200);
    return addRateLimitHeaders(response, rateLimit);
  } catch (e) {
    return apiErr("Invalid request body.", 400);
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  await ensureSeed();
  const authResult = await authenticateV1Request(req, "products:write");
  if (authResult instanceof Response) return authResult;
  const { auth, rateLimit } = authResult;

  const { id } = await params;
  const product = await dbGet("products", id);
  if (!product || product.sellerId !== auth.sellerId) return apiErr("Product not found.", 404);

  await dbPut("products", id, { ...product, status: "ARCHIVED", updatedAt: new Date().toISOString() });
  await audit(auth.sellerId, "SELLER", "product.archived", "product", id, {});

  const response = apiOk({ done: true, message: "Product archived." });
  return addRateLimitHeaders(response, rateLimit);
}
