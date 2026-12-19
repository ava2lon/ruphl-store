import { dbAll } from "@/lib/db";
import { ensureSeed, getSellerForUser, getSettings } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { listMovements } from "@/lib/inventory";
import { sellerBalances, maskBankProfile } from "@/lib/finance";
import { dbAll as dbAllPayouts } from "@/lib/db";
import { audit } from "@/lib/audit";
export async function GET() {
  await ensureSeed(); const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return err("Seller access required.", 403);
  const seller = await getSellerForUser(user.id); if (!seller) return err("Seller profile not found.", 404);
  const settings = await getSettings(); const comm = Number(settings?.commissionPercent ?? 10);
  const products = (await dbAll("products")).filter((p: any) => p.sellerId === seller.id);
  const allOrders = await dbAll("orders");
  const orders = allOrders.filter((o: any) => o.items.some((i: any) => i.sellerId === seller.id));
  const paid = orders.filter((o: any) => ["PROCESSING", "SHIPPED", "DELIVERED", "PAID"].includes(o.status));
  let gross = 0; const byProduct: Record<string, any> = {};
  for (const o of paid) for (const i of o.items.filter((x: any) => x.sellerId === seller.id)) {
    gross += i.price * i.qty;
    byProduct[i.productId] = byProduct[i.productId] || { productId: i.productId, name: i.name, units: 0, revenue: 0 };
    byProduct[i.productId].units += i.qty; byProduct[i.productId].revenue += i.price * i.qty;
  }
  const lowStock = products.flatMap((p: any) => (p.variants || []).filter((v: any) => v.stock <= 3).map((v: any) => ({ productId: p.id, slug: p.slug, name: p.name, variantLabel: v.label, stock: v.stock })));
  const monthlyRevenue: { month: string; revenue: number; units: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(); d.setMonth(d.getMonth() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    let revenue = 0, units = 0;
    for (const o of paid) if (String(o.createdAt).startsWith(key)) for (const it of o.items.filter((x: any) => x.sellerId === seller.id)) { revenue += it.price * it.qty; units += it.qty; }
    monthlyRevenue.push({ month: key, revenue, units });
  }
  const byStatus: Record<string, number> = {};
  for (const o of orders) byStatus[o.status] = (byStatus[o.status] || 0) + 1;
  const movements = await listMovements({ sellerId: seller.id, limit: 20 });
  const balances = await sellerBalances(seller.id);
  // Phase 5 growth analytics (own store only): views, conversion, reviews.
  const myIds = new Set(products.map((p: any) => p.id));
  const myEvents = (await dbAll("events")).filter((e: any) => myIds.has(e.productId));
  const viewsBy: Record<string, number> = {}, cartsBy: Record<string, number> = {};
  for (const e of myEvents) { if (e.type === "product_view") viewsBy[e.productId] = (viewsBy[e.productId] || 0) + 1; if (e.type === "add_to_cart") cartsBy[e.productId] = (cartsBy[e.productId] || 0) + 1; }
  const productPerformance = products.map((p: any) => {
    const sold = byProduct[p.id]?.units || 0;
    const views = viewsBy[p.id] || 0;
    return { productId: p.id, name: p.name, views, addToCart: cartsBy[p.id] || 0, unitsSold: sold, revenue: byProduct[p.id]?.revenue || 0, conversionRate: views ? Math.round(sold / views * 1000) / 10 : 0 };
  }).sort((x: any, y: any) => y.revenue - x.revenue);
  const myReviews = (await dbAll("reviews")).filter((r: any) => myIds.has(r.productId) && r.status !== "hidden" && r.status !== "pending");
  const reviewInsights = {
    total: myReviews.length,
    avgRating: myReviews.length ? Math.round(myReviews.reduce((s2: number, r: any) => s2 + r.rating, 0) / myReviews.length * 10) / 10 : 0,
    pendingModeration: (await dbAll("reviews")).filter((r: any) => myIds.has(r.productId) && r.status === "pending").length,
    recent: myReviews.sort((x: any, y: any) => String(y.createdAt).localeCompare(String(x.createdAt))).slice(0, 5),
  };
  const outOfStock = products.flatMap((p: any) => (p.variants || []).filter((v: any) => v.stock === 0).map((v: any) => ({ productId: p.id, name: p.name, variantLabel: v.label })));
  const promotions = (await dbAll("coupons")).filter((c: any) => c.sellerId === seller.id);
  const payouts = (await dbAllPayouts("payouts")).filter((x: any) => x.sellerId === seller.id).sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 20);
  // ---- Product type breakdown (digital vs physical) ----
  const typeBreakdown = { physical: { products: 0, active: 0, revenue: 0, units: 0 }, digital: { products: 0, active: 0, revenue: 0, units: 0 } };
  for (const p of products) {
    const t = p.productType === "digital" ? "digital" : "physical";
    typeBreakdown[t].products += 1;
    if (p.status === "ACTIVE") typeBreakdown[t].active += 1;
  }
  for (const o of paid) for (const i of o.items.filter((x: any) => x.sellerId === seller.id)) {
    const t = i.productType === "digital" ? "digital" : "physical";
    typeBreakdown[t].revenue += i.price * i.qty;
    typeBreakdown[t].units += i.qty;
  }

  // ---- Digital download analytics ----
  const myDigitalIds = new Set(products.filter((p: any) => p.productType === "digital").map((p: any) => p.id));
  const digitalDownloads = (await dbAll("digital_downloads")).filter((d: any) => myDigitalIds.has(d.productId));
  const downloadRevenue = digitalDownloads.reduce((s2: number, d: any) => {
    const o = (allOrders || []).find((x: any) => x.id === d.orderId);
    return s2 + (o ? 0 : 0);
  }, 0);
  const recentDownloads = digitalDownloads
    .sort((a: any, b: any) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")))
    .slice(0, 10)
    .map((d: any) => ({ productId: d.productId, fileName: d.fileName, userId: d.userId, usedAt: d.usedAt, downloadCount: d.downloadCount, createdAt: d.createdAt }));

  // ---- Physical shipping analytics ----
  const physicalOrders = orders.filter((o: any) => o.items.some((i: any) => i.sellerId === seller.id && i.productType === "physical"));
  const shippingByStatus: Record<string, number> = {};
  for (const o of physicalOrders) shippingByStatus[o.status] = (shippingByStatus[o.status] || 0) + 1;
  const pendingShip = physicalOrders.filter((o: any) => ["PROCESSING", "READY_FOR_DISPATCH"].includes(o.status)).length;
  const shipped = physicalOrders.filter((o: any) => ["SHIPPED", "OUT_FOR_DELIVERY"].includes(o.status)).length;
  const delivered = physicalOrders.filter((o: any) => o.status === "DELIVERED").length;

  const analyticsExtras = { typeBreakdown, digitalDownloads: { total: digitalDownloads.length, used: digitalDownloads.filter((d: any) => d.usedAt).length, revenue: downloadRevenue, recent: recentDownloads }, shipping: { total: physicalOrders.length, pendingShip, shipped, delivered, byStatus: shippingByStatus } };

  return ok({ seller: { ...seller, payoutBank: maskBankProfile(seller) }, balances, payouts, analyticsExtras, analytics: { totalViews: Object.values(viewsBy).reduce((s2: number, n: any) => s2 + n, 0), totalAddToCart: Object.values(cartsBy).reduce((s2: number, n: any) => s2 + n, 0), productPerformance, outOfStock }, reviewInsights, promotions, commissionPercent: comm, stats: { products: products.length, activeProducts: products.filter((p: any) => p.status === "ACTIVE").length, orders: orders.length, grossSales: gross, commission: Math.round(gross * comm / 100), payout: gross - Math.round(gross * comm / 100), lowStock: lowStock.length, byStatus }, products, orders: orders.sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 20), productSales: Object.values(byProduct).sort((a: any, b: any) => b.revenue - a.revenue), lowStock, monthlyRevenue, movements });
}

export async function PATCH(req: Request) {
  const { dbPut } = await import("@/lib/db");
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return err("Seller access required.", 403);
  const seller = await getSellerForUser(user.id); if (!seller) return err("Seller profile not found.", 404);
  const b = await body(req);
  const next: any = { ...seller, storeName: String(b.storeName || seller.storeName).trim() || seller.storeName, description: String(b.description ?? seller.description ?? "") };
  const validMedia = (v: any) => typeof v === "string" && (/^https:\/\//.test(v) && v.length < 600 || /^data:image\/(png|jpeg|webp);base64,/.test(v) && v.length < 300_000);
  for (const k of ["bannerUrl", "logoUrl"]) { if (b[k] !== undefined) { if (b[k] && !validMedia(b[k])) return err(`${k} must be an https URL or a small image upload.`); next[k] = b[k] || ""; } }
  await dbPut("sellers", seller.id, next);
  await audit(user.id, user.role, "seller.profile_updated", "seller", seller.id, {});
  return ok({ seller: next });
}
