import { dbAll } from "@/lib/db";
import { ensureSeed, getSellerForUser, getProducts } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";

async function mySeller() {
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return { error: err("Seller access required.", 403) };
  const seller = await getSellerForUser(user.id);
  if (!seller) return { error: err("Seller profile not found.", 404) };
  return { user, seller };
}

export async function GET(req: Request) {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from") || "";
  const to = searchParams.get("to") || "";
  const campaign = searchParams.get("campaignId") || "";

  const now = Date.now();
  const campaigns = (await dbAll("marketing_campaigns")).filter((c: any) => c.sellerId === a.seller.id);
  const events = (await dbAll("marketing_events")).filter((e: any) => e.sellerId === a.seller.id);
  const filtered = events.filter((e: any) => {
    if (campaign && e.campaignId !== campaign) return false;
    if (from && String(e.createdAt || "").localeCompare(from) < 0) return false;
    if (to && String(e.createdAt || "").localeCompare(to) > 0) return false;
    return true;
  });

  const byType: Record<string, number> = {};
  for (const e of filtered) byType[e.eventType] = (byType[e.eventType] || 0) + 1;

  const orders = (await dbAll("orders")).filter((o: any) => o.items.some((i: any) => i.sellerId === a.seller.id));
  const paidOrders = orders.filter((o: any) => ["PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "PAID"].includes(o.status));
  let attributedRevenue = 0;
  let couponRevenue = 0;
  for (const o of paidOrders) {
    const myItems = o.items.filter((i: any) => i.sellerId === a.seller.id);
    const myRevenue = myItems.reduce((s: number, i: any) => s + i.price * i.qty, 0);
    if (o.promotionCode || o.couponCode) {
      const linked = campaigns.find((c: any) => c.couponCode && (c.couponCode === o.promotionCode || c.couponCode === o.couponCode));
      if (linked) attributedRevenue += myRevenue;
      couponRevenue += myRevenue;
    }
  }

  const allPromotions = await dbAll("promotions");
  const redemptions = (await dbAll("promotion_redemptions")).filter((r: any) => {
    const p = allPromotions.find((x: any) => x.id === r.promotionId);
    return p && p.sellerId === a.seller.id;
  });
  let redemptionDiscount = 0;
  for (const r of redemptions) redemptionDiscount += Number(r.discount_kobo || 0);

  // Traffic sources from referrer metadata on view/click events.
  const sources: Record<string, number> = {};
  for (const e of filtered) {
    if (e.eventType === "view" || e.eventType === "click") {
      const src = String(e.metadata?.source || e.metadata?.utmSource || "direct");
      sources[src] = (sources[src] || 0) + 1;
    }
  }

  const views = byType.view || 0;
  const purchases = byType.purchase || 0;
  const addToCart = byType.add_to_cart || 0;
  const checkouts = byType.checkout_start || 0;

  const productIds = new Set(filtered.filter((e: any) => e.productId).map((e: any) => e.productId));
  const topProducts = (await getProducts({ sellerId: a.seller.id, limit: 50 })).products.filter((p: any) => productIds.has(p.id)).map((p: any) => {
    const ev = filtered.filter((e: any) => e.productId === p.id);
    return {
      productId: p.id, name: p.name,
      impressions: ev.filter((e: any) => e.eventType === "impression").length,
      views: ev.filter((e: any) => e.eventType === "view").length,
      addToCart: ev.filter((e: any) => e.eventType === "add_to_cart").length,
      purchases: ev.filter((e: any) => e.eventType === "purchase").length,
    };
  }).sort((a: any, b: any) => b.views - a.views).slice(0, 8);

  const campaignsWithMetrics = campaigns.map((c: any) => {
    const ce = filtered.filter((e: any) => e.campaignId === c.id);
    const cPurchases = ce.filter((e: any) => e.eventType === "purchase").length;
    let cRevenue = 0;
    for (const o of paidOrders) {
      if ((o.promotionCode || o.couponCode) && o.promotionCode === c.couponCode) {
        cRevenue += o.items.filter((i: any) => i.sellerId === a.seller.id).reduce((s: number, i: any) => s + i.price * i.qty, 0);
      }
    }
    return {
      id: c.id, name: c.name, status: c.status, type: c.type,
      impressions: ce.filter((e: any) => e.eventType === "impression").length,
      views: ce.filter((e: any) => e.eventType === "view").length,
      clicks: ce.filter((e: any) => e.eventType === "click").length,
      addToCart: ce.filter((e: any) => e.eventType === "add_to_cart").length,
      purchases: cPurchases,
      revenue: cRevenue,
      conversionRate: c.views ? Math.round((cPurchases / c.views) * 1000) / 10 : 0,
    };
  }).sort((a: any, b: any) => b.revenue - a.revenue);

  return ok({
    period: { from, to },
    events: { impressions: byType.impression || 0, views, clicks: byType.click || 0, addToCart, checkouts, purchases },
    conversionRate: views ? Math.round((purchases / views) * 1000) / 10 : 0,
    addToCartRate: views ? Math.round((addToCart / views) * 1000) / 10 : 0,
    checkoutRate: views ? Math.round((checkouts / views) * 1000) / 10 : 0,
    attributedRevenue, couponRevenue, redemptionRedemptions: redemptions.length, redemptionDiscount,
    trafficSources: Object.entries(sources).sort((x: any, y: any) => y[1] - x[1]).map(([source, count]) => ({ source, count })),
    topProducts,
    campaigns: campaignsWithMetrics,
  });
}
