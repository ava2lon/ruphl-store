import { dbAll, dbGet, dbPut } from "@/lib/db";
import { ensureSeed, getSellerForUser } from "@/lib/data";
import { authenticateV1Request, apiErr, apiOk, addRateLimitHeaders } from "@/lib/api-v1";
import { listMovements, recordMovement } from "@/lib/inventory";
import { audit } from "@/lib/audit";
import { checkIdempotency, saveIdempotency } from "@/lib/api-auth";

export async function GET(req: Request) {
  await ensureSeed();
  const authResult = await authenticateV1Request(req, "inventory:read");
  if (authResult instanceof Response) return authResult;
  const { auth, rateLimit } = authResult;

  const { searchParams } = new URL(req.url);
  const productId = searchParams.get("productId") || undefined;
  const lowStock = searchParams.get("lowStock") === "true";
  const limit = Math.min(200, Math.max(1, Number(searchParams.get("limit") || 100)));

  const products = (await dbAll("products")).filter((p: any) => p.sellerId === auth.sellerId);
  const productIds = new Set(products.map((p: any) => p.id));

  let inventory: any[] = [];
  for (const product of products) {
    for (const variant of product.variants || []) {
      if (lowStock && variant.stock > 5) continue;
      inventory.push({
        productId: product.id,
        productSlug: product.slug,
        productName: product.name,
        variantId: variant.id,
        variantLabel: variant.label,
        variantColor: variant.colorName,
        sku: variant.sku,
        stock: variant.stock,
        price: product.price + (variant.modifier || 0)
      });
    }
  }

  if (productId) {
    inventory = inventory.filter((i) => i.productId === productId);
  }

  inventory.sort((a, b) => a.stock - b.stock);

  const response = apiOk({ inventory: inventory.slice(0, limit), total: inventory.length });
  return addRateLimitHeaders(response, rateLimit);
}

export async function PATCH(req: Request) {
  await ensureSeed();
  const authResult = await authenticateV1Request(req, "inventory:write");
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
    const { productId, variantId, stock, delta, reason } = body;

    if (!productId || !variantId) return apiErr("productId and variantId are required.", 400);
    if (stock === undefined && delta === undefined) return apiErr("Either stock (absolute) or delta (relative) is required.", 400);

    const product = await dbGet("products", productId);
    if (!product || product.sellerId !== auth.sellerId) return apiErr("Product not found.", 404);

    const variant = (product.variants || []).find((v: any) => v.id === variantId);
    if (!variant) return apiErr("Variant not found.", 404);

    const stockBefore = variant.stock || 0;
    let stockAfter: number;
    let deltaApplied: number;

    if (stock !== undefined) {
      stockAfter = Math.max(0, Math.min(1_000_000, Math.round(Number(stock))));
      deltaApplied = stockAfter - stockBefore;
    } else {
      deltaApplied = Math.round(Number(delta));
      stockAfter = Math.max(0, Math.min(1_000_000, stockBefore + deltaApplied));
    }

    if (stockAfter === stockBefore) {
      return apiOk({ variant: { ...variant, stock: stockAfter }, message: "No change." });
    }

    product.variants = (product.variants || []).map((v: any) => v.id === variantId ? { ...v, stock: stockAfter } : v);
    await dbPut("products", productId, product);

    const movementReason = reason || (deltaApplied > 0 ? "STOCK_RECEIVED" : "STOCK_ADJUSTED");
    await recordMovement({
      productId,
      variantId,
      sellerId: auth.sellerId,
      delta: deltaApplied,
      stockBefore,
      stockAfter,
      reason: movementReason,
      refId: productId,
      actorId: auth.key.id
    });

    await audit(auth.sellerId, "SELLER", "inventory.updated", "product", productId, { variantId, stockBefore, stockAfter, delta: deltaApplied, reason: movementReason });

    const response = apiOk({ variant: { ...variant, stock: stockAfter }, movement: { stockBefore, stockAfter, delta: deltaApplied, reason: movementReason } });
    if (idempotencyKey) await saveIdempotency(idempotencyKey, auth.sellerId, { variant: { ...variant, stock: stockAfter }, movement: { stockBefore, stockAfter, delta: deltaApplied, reason: movementReason } }, 200);
    return addRateLimitHeaders(response, rateLimit);
  } catch (e) {
    return apiErr("Invalid request body.", 400);
  }
}
