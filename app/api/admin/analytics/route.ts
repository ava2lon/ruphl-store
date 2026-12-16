import { dbAll } from "@/lib/db";
import { ensureSeed } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok } from "@/lib/api";
import { popularSearches } from "@/lib/discovery";

const PAID = ["PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "PAID", "PARTIALLY_REFUNDED"];

export async function GET(req: Request) {
  await ensureSeed();
  const u = await getSessionUser();
  if (!u || u.role !== "ADMIN") return err("Admin access required.", 403);
  const sp = new URL(req.url).searchParams;
  const from = sp.get("from") ? new Date(sp.get("from") + "T00:00:00").getTime() : 0;
  const to = sp.get("to") ? new Date(sp.get("to") + "T23:59:59").getTime() : Number.MAX_SAFE_INTEGER;
  const inRange = (d: any) => { const t = new Date(d || 0).getTime(); return t >= from && t <= to; };
  const [events, orders, coupons, products] = await Promise.all([dbAll("events"), dbAll("orders"), dbAll("coupons"), dbAll("products")]);
  const ev = events.filter((e: any) => inRange(e.createdAt));
  const paid = orders.filter((o: any) => PAID.includes(o.status) && inRange(o.createdAt));
  const views = ev.filter((e: any) => e.type === "product_view").length;
  const carts = ev.filter((e: any) => e.type === "add_to_cart").length;
  const checkouts = orders.filter((o: any) => inRange(o.createdAt)).length;
  const purchases = paid.length;
  const gmv = paid.reduce((s: number, o: any) => s + (o.subtotal || 0), 0);
  const buyers = new Map<string, number>();
  for (const o of paid) buyers.set(o.userId, (buyers.get(o.userId) || 0) + 1);
  const repeatBuyers = [...buyers.values()].filter(n => n > 1).length;
  const firstSeen = new Map<string, string>();
  for (const o of [...paid].sort((a: any, b: any) => String(a.createdAt).localeCompare(String(b.createdAt)))) if (!firstSeen.has(o.userId)) firstSeen.set(o.userId, o.createdAt);
  const cutoff = Date.now() - 30 * 86400000;
  const matured = [...firstSeen.entries()].filter(([, d]: any) => new Date(d).getTime() < cutoff);
  const retained = matured.filter(([uid]: any) => (buyers.get(uid) || 0) > 1).length;
  const promoPerf = coupons.map((c: any) => {
    const used = orders.filter((o: any) => o.couponCode === String(c.code).toUpperCase());
    return { code: c.code, type: c.type, value: c.value, sellerId: c.sellerId || "", scope: c.scopeCategory ? `category:${c.scopeCategory}` : c.scopeSellerId ? "seller" : "store", uses: used.length, discountTotal: used.reduce((s: number, o: any) => s + (o.discount || 0), 0), usedCount: c.usedCount || 0 };
  }).sort((a: any, b: any) => b.discountTotal - a.discountTotal);
  const viewsByProduct: Record<string, number> = {};
  for (const e of ev) if (e.type === "product_view" && e.productId) viewsByProduct[e.productId] = (viewsByProduct[e.productId] || 0) + 1;
  const topProducts = Object.entries(viewsByProduct).sort((a: any, b: any) => b[1] - a[1]).slice(0, 10).map(([id, v]: any) => { const p = products.find((x: any) => x.id === id); return { productId: id, name: p?.name || id, views: v }; });
  return ok({
    range: { from: sp.get("from") || null, to: sp.get("to") || null },
    funnel: { views, addToCart: carts, checkoutsStarted: checkouts, purchases, viewToCartRate: views ? +(carts / views * 100).toFixed(1) : 0, cartToPurchaseRate: carts ? +(purchases / carts * 100).toFixed(1) : 0, checkoutConversionRate: checkouts ? +(purchases / checkouts * 100).toFixed(1) : 0 },
    gmv, averageOrderValue: purchases ? Math.round(gmv / purchases) : 0,
    repeatPurchaseRate: buyers.size ? +(repeatBuyers / buyers.size * 100).toFixed(1) : 0,
    retention30d: matured.length ? +(retained / matured.length * 100).toFixed(1) : 0,
    uniqueBuyers: buyers.size, promotionPerformance: promoPerf,
    topSearches: await popularSearches(10), topProducts,
    searches: ev.filter((e: any) => e.type === "search").length,
  });
}
