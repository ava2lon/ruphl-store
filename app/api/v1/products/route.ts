import { dbAll, dbGet, dbPut } from "@/lib/db";
import { ensureSeed, getSellerForUser, enrichProduct } from "@/lib/data";
import { authenticateV1Request, apiErr, apiOk, addRateLimitHeaders } from "@/lib/api-v1";
import { cleanProduct, isRestrictedProduct } from "@/lib/products";
import { audit } from "@/lib/audit";
import { recordMovement } from "@/lib/inventory";
import { checkIdempotency, saveIdempotency } from "@/lib/api-auth";

function uid(prefix = "") { return prefix + Math.random().toString(36).slice(2, 10); }

export async function GET(req: Request) {
  await ensureSeed();
  const authResult = await authenticateV1Request(req, "products:read");
  if (authResult instanceof Response) return authResult;
  const { auth, rateLimit } = authResult;

  const { searchParams } = new URL(req.url);
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 50)));
  const offset = Math.max(0, Number(searchParams.get("offset") || 0));
  const status = searchParams.get("status") || "ACTIVE";
  const category = searchParams.get("category") || undefined;
  const q = searchParams.get("q") || undefined;
  const productType = searchParams.get("productType") || undefined;

  let products = (await dbAll("products")).filter((p: any) => p.sellerId === auth.sellerId && p.status === status);
  if (category) products = products.filter((p: any) => p.category === category);
  if (q) {
    const query = q.toLowerCase();
    products = products.filter((p: any) => [p.name, p.brand, p.tagline, p.description, p.category].join(" ").toLowerCase().includes(query));
  }
  if (productType) products = products.filter((p: any) => p.productType === productType);

  const enriched = await Promise.all(products.slice(offset, offset + limit).map(enrichProduct));
  const response = apiOk({ products: enriched, total: products.length, limit, offset });
  return addRateLimitHeaders(response, rateLimit);
}

export async function POST(req: Request) {
  await ensureSeed();
  const authResult = await authenticateV1Request(req, "products:write");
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
    const cleaned = cleanProduct(body);
    if (!cleaned) return apiErr("Invalid product data.", 400);
    const restricted = isRestrictedProduct(cleaned);
    if (restricted) return apiErr(restricted, 400);

    const validImages = cleaned.images.filter((u: string) => u.startsWith("https://") || u.startsWith("data:image/"));
    if (validImages.length === 0) return apiErr("At least one valid product image is required.", 400);
    cleaned.images = validImages;

    const slug = await uniqueSlug(cleaned.name, await dbAll("products"));
    const productId = `p_${uid("")}`;
    const now = new Date().toISOString();

    const product = {
      id: productId,
      slug,
      sellerId: auth.sellerId,
      ...cleaned,
      status: "ACTIVE",
      featured: false,
      isNew: true,
      createdAt: now,
      updatedAt: now
    };

    await dbPut("products", productId, product);
    await audit(auth.sellerId, "SELLER", "product.created", "product", productId, { name: product.name, source: "api" });

    for (const v of product.variants) {
      if (v.stock > 0) {
        await recordMovement({
          productId: product.id,
          variantId: v.id,
          sellerId: auth.sellerId,
          delta: v.stock,
          stockBefore: 0,
          stockAfter: v.stock,
          reason: "STOCK_RECEIVED",
          refId: product.id,
          actorId: auth.key.id
        });
      }
    }

    const response = apiOk({ product }, 201);
    if (idempotencyKey) await saveIdempotency(idempotencyKey, auth.sellerId, { product }, 201);
    return addRateLimitHeaders(response, rateLimit);
  } catch (e) {
    return apiErr("Invalid request body.", 400);
  }
}

// Need to import uniqueSlug from data
import { uniqueSlug } from "@/lib/data";
