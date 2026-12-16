// Product discovery: scored search, related/trending/best-seller ranking,
// collections, personalized recommendations and privacy-conscious events.
import { dbAll, dbPut } from "./db";
import { ensureSeed, enrichProduct, getProducts } from "./data";
import { uid } from "./pricing";

export const EVENT_TYPES = ["product_view", "search", "add_to_cart", "checkout_start", "purchase"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export async function recordEvent(e: { type: EventType | string; userId?: string; productId?: string; q?: string; sessionId?: string }) {
  if (!(EVENT_TYPES as readonly string[]).includes(e.type)) return null;
  const rec: any = { id: uid("ev"), type: e.type, userId: e.userId || "", productId: e.productId || "", q: String(e.q || "").trim().toLowerCase().slice(0, 80), sessionId: String(e.sessionId || "").slice(0, 64), createdAt: new Date().toISOString() };
  await dbPut("events", rec.id, rec);
  return rec;
}

async function activeProducts() {
  await ensureSeed();
  return (await dbAll("products")).filter((p: any) => p.status === "ACTIVE");
}

function scoreProduct(p: any, tokens: string[], phrase: string) {
  const name = String(p.name || "").toLowerCase(), brand = String(p.brand || "").toLowerCase(), cat = String(p.category || "").toLowerCase(), tag = String(p.tagline || "").toLowerCase(), desc = String(p.description || "").toLowerCase();
  let s = 0;
  if (phrase && name === phrase) s += 40;
  if (phrase && name.includes(phrase)) s += 15;
  for (const t of tokens) {
    if (name.startsWith(t)) s += 12; else if (name.includes(t)) s += 8;
    if (brand === t) s += 10; else if (brand.includes(t)) s += 6;
    if (cat === t) s += 6; else if (cat.includes(t)) s += 3;
    if (tag.includes(t)) s += 3;
    if (desc.includes(t)) s += 1;
  }
  return s;
}

export async function searchProducts(q: string, limit = 12) {
  const phrase = String(q || "").trim().toLowerCase();
  if (!phrase) return [];
  const tokens = phrase.split(/\s+/).filter(Boolean);
  const all = await activeProducts();
  const scored = all.map((p: any) => ({ p, s: scoreProduct(p, tokens, phrase) })).filter((x: any) => x.s > 0)
    .sort((a: any, b: any) => b.s - a.s || Number(b.p.featured || false) - Number(a.p.featured || false) || String(a.p.name).localeCompare(String(b.p.name)));
  const page = scored.slice(0, limit).map((x: any) => x.p);
  return Promise.all(page.map(enrichProduct));
}

export async function popularSearches(limit = 8) {
  const evs = (await dbAll("events")).filter((e: any) => e.type === "search" && e.q);
  const counts: Record<string, number> = {};
  for (const e of evs) counts[e.q] = (counts[e.q] || 0) + 1;
  return Object.entries(counts).sort((a: any, b: any) => b[1] - a[1]).slice(0, limit).map(([q]) => q);
}

export async function relatedProducts(product: any, limit = 8) {
  const all = (await activeProducts()).filter((p: any) => p.id !== product.id);
  const scored = all.map((p: any) => {
    let s = 0;
    if (p.category === product.category) s += 10;
    if (p.brand === product.brand) s += 6;
    if (p.sellerId === product.sellerId) s += 2;
    const base = Math.max(1, Number(product.price || 1));
    s += Math.max(0, 5 - Math.abs(Math.log(Math.max(1, Number(p.price || 1)) / base)) * 2);
    if (p.featured) s += 1;
    return { p, s };
  }).sort((a: any, b: any) => b.s - a.s);
  return Promise.all(scored.slice(0, limit).map((x: any) => x.p).map(enrichProduct));
}

async function salesQtyByProduct() {
  const orders = await dbAll("orders");
  const paid = orders.filter((o: any) => ["PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "PAID"].includes(o.status));
  const m: Record<string, number> = {};
  for (const o of paid) for (const i of o.items || []) m[i.productId] = (m[i.productId] || 0) + (i.qty || 0);
  return m;
}

export async function bestSellers(limit = 12) {
  const sales = await salesQtyByProduct();
  const all = await activeProducts();
  const sorted = all.sort((a: any, b: any) => (sales[b.id] || 0) - (sales[a.id] || 0) || Number(b.featured || false) - Number(a.featured || false));
  return Promise.all(sorted.slice(0, limit).map(enrichProduct));
}

export async function trendingProducts(limit = 12) {
  const since = Date.now() - 30 * 24 * 3600 * 1000;
  const evs = (await dbAll("events")).filter((e: any) => e.createdAt && new Date(e.createdAt).getTime() >= since && e.productId);
  const views: Record<string, number> = {}, carts: Record<string, number> = {};
  for (const e of evs) { if (e.type === "product_view") views[e.productId] = (views[e.productId] || 0) + 1; if (e.type === "add_to_cart") carts[e.productId] = (carts[e.productId] || 0) + 2; }
  const sales = await salesQtyByProduct();
  const all = await activeProducts();
  const scored = all.map((p: any) => ({ p, s: (views[p.id] || 0) + (carts[p.id] || 0) + (sales[p.id] || 0) * 3 }))
    .sort((a: any, b: any) => b.s - a.s || Number(b.p.featured || false) - Number(a.p.featured || false));
  const top = scored.some((x: any) => x.s > 0) ? scored.filter((x: any) => x.s > 0) : scored;
  return Promise.all(top.slice(0, limit).map((x: any) => x.p).map(enrichProduct));
}

export async function recommendedForUser(user: any, limit = 12) {
  if (!user?.id) return trendingProducts(limit);
  const [orders, events, all] = await Promise.all([dbAll("orders"), dbAll("events"), activeProducts()]);
  const affinity: Record<string, number> = {};
  const purchased = new Set<string>();
  for (const o of orders.filter((x: any) => x.userId === user.id)) for (const i of o.items || []) { affinity[i.category || ""] = (affinity[i.category || ""] || 0) + 3; purchased.add(i.productId); }
  for (const pid of user.wishlist || []) { const p = all.find((x: any) => x.id === pid); if (p) affinity[p.category] = (affinity[p.category] || 0) + 2; }
  for (const e of events.filter((x: any) => x.userId === user.id && x.productId)) { const p = all.find((x: any) => x.id === e.productId); if (p) affinity[p.category] = (affinity[p.category] || 0) + 1; }
  const scored = all.filter((p: any) => !purchased.has(p.id)).map((p: any) => ({ p, s: (affinity[p.category] || 0) * 10 + (p.featured ? 2 : 0) + (p.isNew ? 1 : 0) }))
    .sort((a: any, b: any) => b.s - a.s);
  const picks = scored.some((x: any) => x.s > 0) ? scored.filter((x: any) => x.s > 0) : scored;
  return Promise.all(picks.slice(0, limit).map((x: any) => x.p).map(enrichProduct));
}

export async function recentlyViewed(userId: string, limit = 12) {
  if (!userId) return [];
  const evs = (await dbAll("events")).filter((e: any) => e.userId === userId && e.type === "product_view" && e.productId)
    .sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const seen = [...new Set(evs.map((e: any) => e.productId))].slice(0, limit);
  const all = await activeProducts();
  const out = [];
  for (const id of seen) { const p = all.find((x: any) => x.id === id); if (p) out.push(await enrichProduct(p)); }
  return out;
}

// ---- Curated collections (admin-managed, no code changes) ----
export async function listCollections() {
  await ensureSeed();
  return (await dbAll("collections")).filter((c: any) => c.active !== false).sort((a: any, b: any) => (a.sort || 99) - (b.sort || 99));
}

export async function resolveCollection(col: any, limit = 24) {
  const rule = col.rule || {};
  if (rule.kind === "manual" && Array.isArray(rule.productIds)) {
    const all = await activeProducts();
    const byId = new Map(all.map((p: any) => [p.id, p]));
    const picked = rule.productIds.map((id: string) => byId.get(id)).filter(Boolean).slice(0, limit);
    return Promise.all(picked.map(enrichProduct));
  }
  if (rule.kind === "trending") return trendingProducts(limit);
  if (rule.kind === "best-sellers") return bestSellers(limit);
  if (rule.kind === "recommended") return trendingProducts(limit);
  const { products } = await getProducts({
    category: rule.category || undefined, brand: rule.brand || undefined,
    maxPrice: rule.maxPrice ? Number(rule.maxPrice) : undefined,
    featured: !!rule.featured, isNew: !!rule.isNew, deals: !!rule.deals,
    sort: rule.sort || undefined, limit, offset: 0,
  });
  return products;
}

export function cleanCollectionRule(r: any) {
  const kinds = ["manual", "trending", "best-sellers", "recommended", "filter"];
  const kind = kinds.includes(r?.kind) ? r.kind : "filter";
  return {
    kind,
    productIds: Array.isArray(r?.productIds) ? r.productIds.map(String).slice(0, 200) : undefined,
    category: r?.category ? String(r.category) : undefined,
    brand: r?.brand ? String(r.brand) : undefined,
    maxPrice: r?.maxPrice ? Math.max(0, Math.round(Number(r.maxPrice) || 0)) : undefined,
    featured: r?.featured ? true : undefined, isNew: r?.isNew ? true : undefined, deals: r?.deals ? true : undefined,
    sort: ["price-asc", "price-desc", "rating", "newest"].includes(r?.sort) ? r.sort : undefined,
  };
}
