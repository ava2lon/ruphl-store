import { dbAll, dbPut, dbGet } from "@/lib/db";
import { ensureSeed, getProducts, getSellerForUser } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { uid } from "@/lib/pricing";
import { cleanProduct, uniqueSlug } from "@/lib/products";
import { audit } from "@/lib/audit";
import { recordEvent } from "@/lib/discovery";
import { emitProductEvent } from "@/lib/webhooks";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const filter = sp.get("filter");
  const { products, total } = await getProducts({
    category: sp.get("category") || undefined, q: sp.get("q") || undefined, brand: sp.get("brand") || undefined,
    maxPrice: sp.get("maxPrice") ? Number(sp.get("maxPrice")) : undefined, inStock: sp.get("inStock") === "1",
    sort: sp.get("sort") || undefined, featured: filter === "featured" || sp.get("featured") === "1",
    isNew: filter === "new" || sp.get("isNew") === "1", deals: filter === "deals" || sp.get("deals") === "1",
    sellerId: sp.get("sellerId") || undefined, limit: sp.get("limit") ? Number(sp.get("limit")) : 60,
    offset: sp.get("offset") ? Number(sp.get("offset")) : 0,
  });
  if (sp.get("q")) { const u = await getSessionUser().catch(() => null); await recordEvent({ type: "search", userId: u?.id || "", q: sp.get("q") || "" }).catch(() => {}); }
  return ok({ products, total });
}

export async function POST(req: Request) {
  await ensureSeed();
  const user = await getSessionUser(); if (!user) return err("Sign in required.", 401);
  const b = await body(req);
  if (user.role === "ADMIN") {
    const p = cleanProduct(b); if (!p) return err("Name and a valid price are required.");
    const rec = { ...p, id: uid("p"), slug: await uniqueSlug(p.name, await dbAll("products")), sellerId: String(b.sellerId || ""), createdAt: new Date().toISOString() };
    await dbPut("products", rec.id, rec);
    await audit(user.id, user.role, "product.created", "product", rec.id, { sellerId: rec.sellerId });
    await emitProductEvent("product.created", rec);
    return ok({ product: rec }, 201);
  }
  if (user.role !== "SELLER") return err("Only sellers can create products.", 403);
  const seller = await getSellerForUser(user.id); if (!seller || seller.status !== "APPROVED") return err("Your seller store must be approved before you can list products.", 403);
  const p = cleanProduct(b); if (!p) return err("Name and a valid price are required.");
  const rec = { ...p, id: uid("p"), slug: await uniqueSlug(p.name, await dbAll("products")), sellerId: seller.id, status: "PENDING_REVIEW", createdAt: new Date().toISOString() };
  await dbPut("products", rec.id, rec);
  await audit(user.id, user.role, "product.created", "product", rec.id, { sellerId: rec.sellerId });
  await emitProductEvent("product.created", rec);
  return ok({ product: rec }, 201);
}
