import { dbGet } from "@/lib/db";
import { ensureSeed } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok } from "@/lib/api";
import { trendingProducts, bestSellers, recommendedForUser, recentlyViewed, relatedProducts } from "@/lib/discovery";

export async function GET(req: Request) {
  await ensureSeed();
  const sp = new URL(req.url).searchParams;
  const kind = sp.get("kind") || "foryou";
  const limit = Math.min(24, Math.max(1, Number(sp.get("limit") || 12)));
  const u = await getSessionUser();
  if (kind === "recent") {
    if (!u) return ok({ products: [] });
    return ok({ products: await recentlyViewed(u.id, limit) });
  }
  if (kind === "related") {
    const p = await dbGet("products", sp.get("productId") || "");
    if (!p) return err("Product not found.", 404);
    return ok({ products: await relatedProducts(p, limit) });
  }
  if (kind === "trending") return ok({ products: await trendingProducts(limit) });
  if (kind === "best-sellers") return ok({ products: await bestSellers(limit) });
  return ok({ products: await recommendedForUser(u, limit) });
}
