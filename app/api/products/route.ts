import { dbAll, dbPut, dbGet } from "@/lib/db";
import { ensureSeed, getProducts, getSellerForUser } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { uid, slugify } from "@/lib/pricing";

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
  return ok({ products, total });
}
function cleanProduct(b: any, existing?: any) {
  const name = String(b.name || existing?.name || "").trim(); if (!name) return null;
  const price = Math.round(Number(b.price || existing?.price || 0)); if (!(price > 0)) return null;
  const variants = (Array.isArray(b.variants) && b.variants.length ? b.variants : existing?.variants || []).map((v: any, i: number) => ({
    id: v.id || ("v_" + slugify(String(v.label || "option-" + i)) + "-" + i), label: String(v.label || "Standard"), colorName: String(v.colorName || v.label || ""), hex: String(v.hex || "#e3e4e6"), modifier: Math.round(Number(v.modifier || 0)), stock: Math.max(0, Math.round(Number(v.stock || 0))), sku: String(v.sku || "RPH-" + uid("").slice(0, 6).toUpperCase()),
  }));
  if (!variants.length) variants.push({ id: "v_standard", label: "Standard", colorName: "Standard", hex: "#e3e4e6", modifier: 0, stock: 0, sku: "RPH-STD" });
  const imgs = (Array.isArray(b.images) ? b.images : existing?.images || []).map(String).filter(Boolean).slice(0, 6);
  return {
    ...(existing || {}), name, brand: String(b.brand || existing?.brand || "RUPHL").trim(), category: String(b.category || existing?.category || "accessories"),
    tagline: String(b.tagline || existing?.tagline || ""), description: String(b.description || existing?.description || ""),
    price, compareAt: b.compareAt ? Math.round(Number(b.compareAt)) : (existing?.compareAt ?? null),
    images: imgs.length ? imgs : ["https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=1200&auto=format&fit=crop"],
    variants, featured: Boolean(b.featured ?? existing?.featured), isNew: Boolean(b.isNew ?? existing?.isNew),
    specs: Array.isArray(b.specs) ? b.specs.filter((s: any) => s.k && s.v) : (existing?.specs || []),
    status: b.status || existing?.status || "ACTIVE",
  };
}
export async function POST(req: Request) {
  await ensureSeed();
  const user = await getSessionUser(); if (!user) return err("Sign in required.", 401);
  const b = await body(req);
  if (user.role === "ADMIN") {
    const p = cleanProduct(b); if (!p) return err("Name and a valid price are required.");
    const rec = { ...p, id: uid("p"), slug: slugify(p.name) + "-" + uid("").slice(0, 4), sellerId: String(b.sellerId || ""), createdAt: new Date().toISOString() };
    await dbPut("products", rec.id, rec); return ok({ product: rec }, 201);
  }
  if (user.role !== "SELLER") return err("Only sellers can create products.", 403);
  const seller = await getSellerForUser(user.id); if (!seller || seller.status !== "APPROVED") return err("Your seller store must be approved before you can list products.", 403);
  const p = cleanProduct(b); if (!p) return err("Name and a valid price are required.");
  const rec = { ...p, id: uid("p"), slug: slugify(p.name) + "-" + uid("").slice(0, 4), sellerId: seller.id, status: "PENDING_REVIEW", createdAt: new Date().toISOString() };
  await dbPut("products", rec.id, rec); return ok({ product: rec }, 201);
}
