import { dbAll, dbGet } from "@/lib/db";
import { ensureSeed, getSellerForUser, getSettings } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok } from "@/lib/api";

export async function GET(req: Request) {
  await ensureSeed();
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return err("Seller access required.", 403);
  const seller = await getSellerForUser(user.id);
  if (!seller) return err("Seller profile not found.", 404);

  const settings = await getSettings();
  const comm = Number(settings?.commissionPercent ?? 10);

  const products = (await dbAll("products")).filter((p: any) => p.sellerId === seller.id);
  const allOrders = await dbAll("orders");
  const orders = allOrders.filter((o: any) => o.items.some((i: any) => i.sellerId === seller.id));
  const paid = orders.filter((o: any) => ["PROCESSING", "SHIPPED", "DELIVERED", "PAID"].includes(o.status));

  let gross = 0;
  const byProduct: Record<string, any> = {};
  for (const o of paid) {
    for (const i of o.items.filter((x: any) => x.sellerId === seller.id)) {
      gross += i.price * i.qty;
      byProduct[i.productId] = byProduct[i.productId] || { productId: i.productId, name: i.name, units: 0, revenue: 0 };
      byProduct[i.productId].units += i.qty;
      byProduct[i.productId].revenue += i.price * i.qty;
    }
  }

  const myIds = new Set(products.map((p: any) => p.id));
  const myEvents = (await dbAll("events")).filter((e: any) => myIds.has(e.productId));
  const viewsBy: Record<string, number> = {}, cartsBy: Record<string, number> = {};
  for (const e of myEvents) {
    if (e.type === "product_view") viewsBy[e.productId] = (viewsBy[e.productId] || 0) + 1;
    if (e.type === "add_to_cart") cartsBy[e.productId] = (cartsBy[e.productId] || 0) + 1;
  }

  const productPerformance = products.map((p: any) => {
    const sold = byProduct[p.id]?.units || 0;
    const views = viewsBy[p.id] || 0;
    return {
      productId: p.id,
      name: p.name,
      views,
      addToCart: cartsBy[p.id] || 0,
      unitsSold: sold,
      revenue: byProduct[p.id]?.revenue || 0,
      conversionRate: views ? Math.round(sold / views * 1000) / 10 : 0
    };
  }).sort((x: any, y: any) => y.revenue - x.revenue);

  const monthlyRevenue: { month: string; revenue: number; units: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(); d.setMonth(d.getMonth() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    let revenue = 0, units = 0;
    for (const o of paid) if (String(o.createdAt).startsWith(key)) for (const it of o.items.filter((x: any) => x.sellerId === seller.id)) { revenue += it.price * it.qty; units += it.qty; }
    monthlyRevenue.push({ month: key, revenue, units });
  }

  const lowStock = products.flatMap((p: any) => (p.variants || []).filter((v: any) => v.stock <= 3 && v.stock > 0).map((v: any) => ({ productId: p.id, slug: p.slug, name: p.name, variantLabel: v.label, stock: v.stock })));
  const outOfStock = products.flatMap((p: any) => (p.variants || []).filter((v: any) => v.stock === 0).map((v: any) => ({ productId: p.id, name: p.name, variantLabel: v.label })));

  const myReviews = (await dbAll("reviews")).filter((r: any) => myIds.has(r.productId) && r.status !== "hidden" && r.status !== "pending");
  const reviewInsights = {
    total: myReviews.length,
    avgRating: myReviews.length ? Math.round(myReviews.reduce((s2: number, r: any) => s2 + r.rating, 0) / myReviews.length * 10) / 10 : 0,
    pendingModeration: (await dbAll("reviews")).filter((r: any) => myIds.has(r.productId) && r.status === "pending").length,
    recent: myReviews.sort((x: any, y: any) => String(y.createdAt).localeCompare(String(x.createdAt))).slice(0, 5)
  };

  return ok({
    summary: {
      totalProducts: products.length,
      activeProducts: products.filter((p: any) => p.status === "ACTIVE").length,
      totalOrders: orders.length,
      grossSales: gross,
      commission: Math.round(gross * comm / 100),
      payout: gross - Math.round(gross * comm / 100),
      lowStockCount: lowStock.length,
      outOfStockCount: outOfStock.length
    },
    productPerformance,
    monthlyRevenue,
    lowStock,
    outOfStock,
    reviewInsights
  });
}
