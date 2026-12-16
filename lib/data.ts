import { dbAll, dbGet, dbPut, type Rec } from "./db";
import { seedCategories, seedProducts, seedReviews, seedSellers, seedSettings, seedUsers } from "./seed";
import { shippingFor, formatNGN } from "./pricing";

let seeded = false;
export async function ensureSeed() {
  if (seeded) return;
  const cats = await dbAll("categories");
  if (!cats.length) {
    for (const c of seedCategories) await dbPut("categories", c.id, c);
    if (process.env.SEED_DEMO !== "false") { for (const u of seedUsers) await dbPut("users", u.id, u); for (const s of seedSellers) await dbPut("sellers", s.id, s); }
    for (const p of seedProducts) await dbPut("products", p.id, { ...p, createdAt: new Date().toISOString() });
    for (const r of seedReviews) await dbPut("reviews", r.id, r);
    await dbPut("settings", "main", seedSettings);
  }
  seeded = true;
}
export const publicUser = (u: Rec) => ({ id: u.id, name: u.name, email: u.email, role: u.role, phone: u.phone || "", address: u.address || null, wishlist: u.wishlist || [], createdAt: u.createdAt });
export async function getCategories() { await ensureSeed(); return (await dbAll("categories")).filter((c: any) => c.active !== false).sort((a: any, b: any) => a.name.localeCompare(b.name)); }
export async function getAllCategories() { await ensureSeed(); return await dbAll("categories"); }
export async function getSettings() { await ensureSeed(); return (await dbGet("settings", "main")) || seedSettings; }
export async function getSellerForUser(userId: string) { await ensureSeed(); const ss = await dbAll("sellers"); return ss.find((s: any) => s.userId === userId) || null; }
export async function getSellers() { await ensureSeed(); return await dbAll("sellers"); }
export function variantPrice(p: any, v: any) { return p.price + (v?.modifier || 0); }
export async function reviewsFor(productId: string) { await ensureSeed(); const r = (await dbAll("reviews")).filter((x: any) => x.productId === productId); return r.sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt))); }
export async function ratingFor(productId: string) { const r = await reviewsFor(productId); if (!r.length) return { avg: 0, count: 0 }; return { avg: Math.round((r.reduce((s: number, x: any) => s + x.rating, 0) / r.length) * 10) / 10, count: r.length }; }
export async function enrichProduct(p: any) { const r = await ratingFor(p.id); const seller = (await getSellers()).find((s: any) => s.id === p.sellerId); const from = Math.min(...(p.variants || [{ modifier: 0 }]).map((v: any) => p.price + (v.modifier || 0))); const totalStock = (p.variants || []).reduce((s: number, v: any) => s + (v.stock || 0), 0); return { ...p, rating: r.avg, reviewsCount: r.count, fromPrice: from, totalStock, sellerName: seller?.storeName || "RUPHL", sellerSlug: seller?.slug || "" }; }
export async function getProducts(opts: { category?: string; q?: string; brand?: string; maxPrice?: number; inStock?: boolean; sort?: string; featured?: boolean; isNew?: boolean; deals?: boolean; sellerId?: string; status?: string; limit?: number; offset?: number } = {}) {
  await ensureSeed();
  let list = (await dbAll("products")).filter((p: any) => (opts.status ? p.status === opts.status : p.status === "ACTIVE"));
  if (opts.sellerId) list = list.filter((p: any) => p.sellerId === opts.sellerId);
  if (opts.category) list = list.filter((p: any) => p.category === opts.category);
  if (opts.featured) list = list.filter((p: any) => p.featured);
  if (opts.isNew) list = list.filter((p: any) => p.isNew);
  if (opts.deals) list = list.filter((p: any) => p.compareAt && p.compareAt > p.price);
  if (opts.brand) list = list.filter((p: any) => p.brand === opts.brand);
  if (opts.maxPrice) { const mp = opts.maxPrice; list = list.filter((p: any) => p.price <= mp); }
  if (opts.q) { const q = opts.q.toLowerCase(); list = list.filter((p: any) => [p.name, p.brand, p.tagline, p.description, p.category].join(" ").toLowerCase().includes(q)); }
  if (opts.inStock) list = list.filter((p: any) => (p.variants || []).some((v: any) => v.stock > 0));
  const sort = opts.sort || "featured";
  if (sort === "price-asc") list.sort((a: any, b: any) => a.price - b.price);
  else if (sort === "price-desc") list.sort((a: any, b: any) => b.price - a.price);
  else if (sort === "rating") list = await (async () => { const en = await Promise.all(list.map(enrichProduct)); return en.sort((a: any, b: any) => b.rating - a.rating); })();
  else if (sort === "newest") list.sort((a: any, b: any) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  else list.sort((a: any, b: any) => Number(b.featured || false) - Number(a.featured || false));
  const total = list.length;
  const page = list.slice(opts.offset || 0, opts.limit ? (opts.offset || 0) + opts.limit : undefined);
  const enriched = await Promise.all(page.map(enrichProduct));
  return { products: enriched, total };
}
export async function getProductBySlug(slug: string) { await ensureSeed(); const p = (await dbAll("products")).find((x: any) => x.slug === slug); return p ? enrichProduct(p) : null; }
export async function getProductById(id: string) { await ensureSeed(); const p = await dbGet("products", id); return p ? enrichProduct(p) : null; }
export async function brands() { const { products } = await getProducts({ limit: 500 }); return [...new Set(products.map((p: any) => p.brand))].sort(); }
// ---- Cart (server-side, keyed by user id or guest cookie) ----
export async function getCart(ownerKey: string) {
  await ensureSeed();
  const cart = (await dbGet("carts", ownerKey)) || { id: ownerKey, ownerKey, items: [] };
  const items = [];
  for (const it of cart.items || []) {
    const p = await dbGet("products", it.productId); if (!p) continue;
    const v = (p.variants || []).find((x: any) => x.id === it.variantId) || p.variants?.[0]; if (!v) continue;
    const price = variantPrice(p, v); items.push({ productId: p.id, slug: p.slug, name: p.name, image: p.images?.[0] || "", variantId: v.id, variantLabel: v.label, colorName: v.colorName, hex: v.hex, price, qty: it.qty, stock: v.stock, sellerId: p.sellerId });
  }
  const subtotal = items.reduce((s: number, i: any) => s + i.price * i.qty, 0);
  return { ownerKey, items, subtotal, count: items.reduce((s: number, i: any) => s + i.qty, 0) };
}
export async function saveCart(ownerKey: string, items: { productId: string; variantId: string; qty: number }[]) {
  await dbPut("carts", ownerKey, { id: ownerKey, ownerKey, items, updatedAt: new Date().toISOString() });
  return getCart(ownerKey);
}
export async function clearCart(ownerKey: string) { await saveCart(ownerKey, []); }
// ---- Orders ----
export async function markOrderPaid(order: any, provider: string, reference: string) {
  if (order.status === "PAID" || order.status === "PROCESSING" || order.status === "SHIPPED" || order.status === "DELIVERED") return order;
  // Decrement stock once payment is verified by the provider.
  for (const it of order.items) {
    const p = await dbGet("products", it.productId); if (!p) continue;
    p.variants = (p.variants || []).map((v: any) => v.id === it.variantId ? { ...v, stock: Math.max(0, (v.stock || 0) - it.qty) } : v);
    await dbPut("products", p.id, p);
  }
  const updated = { ...order, status: "PROCESSING", payment: { ...(order.payment || {}), provider, reference, status: "paid", paidAt: new Date().toISOString() }, timeline: [...(order.timeline || []), { status: "PROCESSING", at: new Date().toISOString(), note: `Payment verified via ${provider}` }] };
  await dbPut("orders", updated.id, updated); return updated;
}
export { shippingFor, formatNGN };
