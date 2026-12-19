import { dbAll, dbGet, dbPut, type Rec } from "./db";
import { earnForPaidOrder } from "./loyalty";
import { shippingFor, formatNGN, uid } from "./pricing";
import { recordMovement } from "./inventory";
import { recordCommissionsForOrder } from "./finance";
import { notifyOrderEvent } from "./notify";
import { emitOrderEvent, emitFulfilmentEvent } from "./webhooks";

let seeded = false;
export async function ensureSeed() {
  if (seeded) return;
  // No automatic mock-data seeding. Collections are initialized by administrators
  // through the admin dashboard; products, sellers, users, reviews and settings
  // are created via real registration, onboarding and product-submission flows.
  seeded = true;
}
export const publicUser = (u: Rec) => ({ id: u.id, name: u.name, email: u.email, role: u.role, emailVerified: Boolean(u.emailVerified), phone: u.phone || "", address: u.address || null, wishlist: u.wishlist || [], referralCode: u.referralCode || "", loyaltyPoints: u.loyaltyPoints || 0, createdAt: u.createdAt });
export async function getCategories() { await ensureSeed(); return (await dbAll("categories")).filter((c: any) => c.active !== false).sort((a: any, b: any) => a.name.localeCompare(b.name)); }
export async function getAllCategories() { await ensureSeed(); return await dbAll("categories"); }
export async function getSettings() { await ensureSeed(); return (await dbGet("settings", "main")) || null; }
export async function getSellerForUser(userId: string) { await ensureSeed(); const ss = await dbAll("sellers"); return ss.find((s: any) => s.userId === userId) || null; }
export async function getSellers() { await ensureSeed(); return await dbAll("sellers"); }
export function variantPrice(p: any, v: any) { return p.price + (v?.modifier || 0); }
export async function reviewsFor(productId: string) { await ensureSeed(); const r = (await dbAll("reviews")).filter((x: any) => x.productId === productId && x.status !== "hidden" && x.status !== "pending"); return r.sort((a: any, b: any) => ((b.helpfulVotes?.length || 0) - (a.helpfulVotes?.length || 0)) || String(b.createdAt).localeCompare(String(a.createdAt))); }
export async function ratingFor(productId: string) { const r = await reviewsFor(productId); if (!r.length) return { avg: 0, count: 0 }; return { avg: Math.round((r.reduce((s: number, x: any) => s + x.rating, 0) / r.length) * 10) / 10, count: r.length }; }
export async function enrichProduct(p: any) { const r = await ratingFor(p.id); const seller = (await getSellers()).find((s: any) => s.id === p.sellerId); const from = Math.min(...(p.variants || [{ modifier: 0 }]).map((v: any) => p.price + (v.modifier || 0))); const totalStock = p.productType === "digital" ? 1_000_000 : (p.variants || []).reduce((s: number, v: any) => s + (v.stock || 0), 0); return { ...p, rating: r.avg, reviewsCount: r.count, fromPrice: from, totalStock, sellerName: seller?.storeName || "RUPHL", sellerSlug: seller?.slug || "" }; }
export async function getProducts(opts: { category?: string; q?: string; brand?: string; maxPrice?: number; inStock?: boolean; sort?: string; featured?: boolean; isNew?: boolean; deals?: boolean; sellerId?: string; status?: string; productType?: string; limit?: number; offset?: number } = {}) {
  await ensureSeed();
  let list = (await dbAll("products")).filter((p: any) => (opts.status ? p.status === opts.status : p.status === "ACTIVE"));
  if (opts.sellerId) list = list.filter((p: any) => p.sellerId === opts.sellerId);
  if (opts.category) list = list.filter((p: any) => p.category === opts.category);
  if (opts.featured) list = list.filter((p: any) => p.featured);
  if (opts.isNew) list = list.filter((p: any) => p.isNew);
  if (opts.deals) list = list.filter((p: any) => p.compareAt && p.compareAt > p.price);
  if (opts.brand) list = list.filter((p: any) => p.brand === opts.brand);
  if (opts.productType) list = list.filter((p: any) => p.productType === opts.productType);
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
  const offset = opts.offset || 0;
  const limit = opts.limit || total;
  return { products: list.slice(offset, offset + limit), total };
}

export async function getProductBySlug(slug: string) { await ensureSeed(); const all = await dbAll("products"); return all.find((p: any) => p.slug === slug); }

// ---- Cart (guest + user) ----
export async function getCart(ownerKey: string) {
  await ensureSeed();
  const cart = await dbGet("carts", ownerKey);
  if (!cart) return { items: [], subtotal: 0, count: 0 };
  const items = await Promise.all((cart.items || []).map(async (i: any) => {
    const p = await dbGet("products", i.productId); if (!p) return null;
    const v = (p.variants || []).find((vv: any) => vv.id === i.variantId);
    return { productId: p.id, variantId: i.variantId, name: p.name, brand: p.brand, image: p.images?.[0], price: variantPrice(p, v), qty: i.qty, sellerId: p.sellerId, category: p.category, slug: p.slug };
  }));
  const valid = items.filter(Boolean);
  return { ownerKey, items: valid, subtotal: valid.reduce((s: number, i: any) => s + i.price * i.qty, 0), count: valid.reduce((s: number, i: any) => s + i.qty, 0) };
}
export async function saveCart(ownerKey: string, items: { productId: string; variantId: string; qty: number }[]) {
  await dbPut("carts", ownerKey, { id: ownerKey, ownerKey, items, updatedAt: new Date().toISOString() });
  return getCart(ownerKey);
}
export async function clearCart(ownerKey: string) { await saveCart(ownerKey, []); }

// ---- Orders, payments ledger, coupons, seller sub-orders ----
export async function recordPayment(provider: string, reference: string, order: any, status: string) {
  const id = `${provider}_${String(reference || order.payment?.reference || order.id).replace(/[^A-Za-z0-9_-]/g, "")}`;
  const rec = { id, provider, reference: reference || order.payment?.reference || "", orderId: order.id, amount: order.total, currency: order.currency || "NGN", status, updatedAt: new Date().toISOString() };
  await dbPut("payments", id, rec);
  return rec;
}
export function subordersFor(items: any[], commissionPercent: number) {
  const groups: Record<string, any> = {};
  for (const it of items) {
    const key = it.sellerId || "";
    if (!groups[key]) groups[key] = { sellerId: key, items: [], subtotal: 0, status: "PENDING_PAYMENT", commissionPercent, commission: 0, trackingCode: "", carrier: "" };
    groups[key].items.push(it); groups[key].subtotal += it.price * it.qty;
  }
  return Object.values(groups).map((g: any) => ({ ...g, commission: Math.round(g.subtotal * commissionPercent / 100) }));
}
export async function couponDiscount(code: string, subtotal: number, opts: { items?: any[]; userId?: string } = {}): Promise<{ discount: number; coupon?: any; error?: string; eligibleSubtotal?: number }> {
  const clean = String(code || "").trim().toUpperCase();
  if (!clean) return { discount: 0 };
  const c = (await dbAll("coupons")).find((x: any) => String(x.code).toUpperCase() === clean && x.active !== false);
  if (!c) return { discount: 0, error: "Coupon code is not valid." };
  if (c.expiresAt && Date.now() > new Date(c.expiresAt).getTime()) return { discount: 0, error: "This coupon has expired." };
  if (c.usageLimit && (c.usedCount || 0) >= Number(c.usageLimit)) return { discount: 0, error: "This coupon is no longer available." };
  if (c.minOrder && subtotal < Number(c.minOrder)) return { discount: 0, error: `This coupon requires a minimum order of NGN ${Number(c.minOrder).toLocaleString("en-NG")}.` };
  let eligible = subtotal;
  const items = opts.items || [];
  if (items.length && (c.scopeCategory || c.scopeSellerId || (Array.isArray(c.scopeProductIds) && c.scopeProductIds.length))) {
    eligible = items.filter((i: any) =>
      (!c.scopeCategory || i.category === c.scopeCategory) &&
      (!c.scopeSellerId || i.sellerId === c.scopeSellerId) &&
      (!Array.isArray(c.scopeProductIds) || !c.scopeProductIds.length || c.scopeProductIds.includes(i.productId))
    ).reduce((sum: number, i: any) => sum + i.price * i.qty, 0);
    if (eligible <= 0) return { discount: 0, error: "This coupon does not apply to the items in your bag." };
  }
  if (opts.userId) {
    const userOrders = (await dbAll("orders")).filter((o: any) => o.userId === opts.userId);
    const paidUserOrders = userOrders.filter((o: any) => ["PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "PAID", "PARTIALLY_REFUNDED"].includes(o.status));
    if (c.firstOrderOnly && paidUserOrders.length > 0) return { discount: 0, error: "This coupon is for first orders only." };
    if (c.perUserLimit) {
      const usedByUser = userOrders.filter((o: any) => o.couponCode === clean).length;
      if (usedByUser >= Number(c.perUserLimit)) return { discount: 0, error: "You have already used this coupon." };
    }
  }
  const raw = c.type === "fixed" ? Math.min(Number(c.value) || 0, eligible) : Math.round(eligible * Number(c.value || 0) / 100);
  const discount = c.maxDiscount ? Math.min(raw, Number(c.maxDiscount)) : raw;
  return { discount: Math.max(0, discount), coupon: c, eligibleSubtotal: eligible };
}
export async function redeemCoupon(coupon: any) {
  if (!coupon) return;
  await dbPut("coupons", coupon.id, { ...coupon, usedCount: (coupon.usedCount || 0) + 1 });
}
export async function markOrderPaid(order: any, provider: string, reference: string) {
  if (order.status === "PAID" || order.status === "PROCESSING" || order.status === "SHIPPED" || order.status === "DELIVERED") return order;
  const hasPhysical = order.items.some((it: any) => (it.productType || "physical") === "physical");
  const hasDigital = order.items.some((it: any) => (it.productType || "physical") === "digital");

  // Only decrement stock for physical items
  for (const it of order.items) {
    if ((it.productType || "physical") === "physical") {
      const p = await dbGet("products", it.productId); if (!p) continue;
      const before = (p.variants || []).find((v: any) => v.id === it.variantId)?.stock || 0;
      const after = Math.max(0, before - it.qty);
      p.variants = (p.variants || []).map((v: any) => v.id === it.variantId ? { ...v, stock: after } : v);
      await dbPut("products", p.id, p);
      await recordMovement({ productId: p.id, variantId: it.variantId, sellerId: it.sellerId || p.sellerId, delta: after - before, stockBefore: before, stockAfter: after, reason: "ORDER_PAID", refId: order.id });
    }
  }

  await recordPayment(provider, reference, order, "paid");

  const fulfilments = order.fulfilments || order.items.map((it: any) => ({
    id: uid("ful_"),
    productId: it.productId,
    variantId: it.variantId,
    productType: it.productType,
    qty: it.qty,
    status: (it.productType || "physical") === "digital" ? "READY_FOR_DOWNLOAD" : "PENDING_FULFILMENT",
    trackingNumber: null,
    carrier: null,
    shippedAt: null,
    deliveredAt: null,
    downloadUrl: null,
    downloadExpiresAt: (it.productType || "physical") === "digital" ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() : null,
    downloadsRemaining: (it.productType || "physical") === "digital" ? it.downloadLimit : null,
    createdAt: new Date().toISOString(),
  }));

  // Emit fulfilment.created webhooks for sellers
  for (const it of order.items) {
    const f = fulfilments.find((x: any) => x.productId === it.productId && x.variantId === it.variantId);
    if (f) {
      try { await emitFulfilmentEvent("fulfilment.created", f, order, it.sellerId || ""); } catch { /* webhook never blocks payment confirmation */ }
    }
  }

  const updated = { ...order, status: "PROCESSING", suborders: (order.suborders || subordersFor(order.items, 0)).map((g: any) => g.status === "PENDING_PAYMENT" ? { ...g, status: "PROCESSING" } : g), payment: { ...(order.payment || {}), provider, reference, status: "paid", paidAt: new Date().toISOString() }, timeline: [...(order.timeline || []), { status: "PROCESSING", at: new Date().toISOString(), note: `Payment verified via ${provider}` }], fulfilments, requiresShipping: hasPhysical };
  await dbPut("orders", updated.id, updated);
  await recordCommissionsForOrder(updated);
  try { await earnForPaidOrder(updated, await getSettings()); } catch { /* points never block payment confirmation */ }
  await notifyOrderEvent(updated, "payment_success", `Payment confirmed — order ${updated.id.slice(0, 12)}…`, `Your payment for order ${updated.id} was verified. Your seller(s) will prepare your items for dispatch.`, { emailBuyer: true });

  for (const sub of updated.suborders || []) {
    if (sub.sellerId && sub.status === "PROCESSING") {
      await emitOrderEvent("order.paid", updated, sub.sellerId);
    }
  }

  return updated;
}



// ---------- Promotion engine (seller marketing centre) ----------
// Server-side discount calculation and validation. Promotions live in the
// "promotions" JSONB collection; every promotion is scoped to one seller.

export async function listPromotionsForSeller(sellerId: string, opts: { activeOnly?: boolean } = {}) {
  await ensureSeed();
  const now = Date.now();
  let list = (await dbAll("promotions")).filter((p: any) => p.sellerId === sellerId);
  if (opts.activeOnly) {
    list = list.filter((p: any) => p.is_active !== false
      && (!p.starts_at || new Date(p.starts_at).getTime() <= now)
      && (!p.ends_at || new Date(p.ends_at).getTime() >= now));
  }
  return list.sort((a: any, b: any) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
}

export async function getPromotion(id: string) {
  await ensureSeed();
  return (await dbAll("promotions")).find((p: any) => p.id === id) || null;
}

export async function getPromotionByCode(code: string) {
  await ensureSeed();
  const clean = String(code || "").trim().toUpperCase();
  return (await dbAll("promotions")).find((p: any) => String(p.code).toUpperCase() === clean) || null;
}

/** Public-facing promotion validation (storefront / bag preview). Never reveals seller-internal limits beyond what the code itself states. */
export async function validatePromotion(code: string, opts: { sellerId?: string; userId?: string } = {}) {
  const clean = String(code || "").trim().toUpperCase();
  if (!clean) return { ok: false, error: "Enter a promotion code." };
  const now = Date.now();
  const c = (await dbAll("promotions")).find((x: any) => String(x.code).toUpperCase() === clean && x.is_active !== false && (!opts.sellerId || x.sellerId === opts.sellerId));
  if (!c) return { ok: false, error: "Promotion code is not valid." };
  if (c.starts_at && now < new Date(c.starts_at).getTime()) return { ok: false, error: "This promotion has not started yet." };
  if (c.ends_at && now > new Date(c.ends_at).getTime()) return { ok: false, error: "This promotion has expired." };
  if (c.usage_limit && (c.redeemed_count || 0) >= Number(c.usage_limit)) return { ok: false, error: "This promotion has reached its usage limit." };
  return { ok: true, promotion: c };
}

function promotionMatchesScope(p: any, item: any): boolean {
  if (p.scope_category && String(item.category || "") !== String(p.scope_category)) return false;
  if (Array.isArray(p.scope_product_ids) && p.scope_product_ids.length && !p.scope_product_ids.includes(String(item.productId || ""))) return false;
  return true;
}

/**
 * Server-side discount calculation for a promotion.
 * Returns the discount in kobo plus a per-item breakdown (used for BOGO free units).
 * All validation happens here; the client is never trusted.
 */
export async function applyPromotion(promotion: any, subtotal: number, items: any[], opts: { userId?: string } = {}): Promise<{ discount: number; promotion?: any; error?: string; eligibleSubtotal?: number; discountByItem: { productId: string; variantId: string; kobo: number }[] }> {
  const result: any = { discount: 0, discountByItem: [], eligibleSubtotal: subtotal };
  if (!promotion) return result;
  if (promotion.is_active === false) { result.error = "This promotion is not active."; return result; }
  const now = Date.now();
  if (promotion.starts_at && now < new Date(promotion.starts_at).getTime()) { result.error = "This promotion has not started yet."; return result; }
  if (promotion.ends_at && now > new Date(promotion.ends_at).getTime()) { result.error = "This promotion has expired."; return result; }
  if (promotion.usage_limit && (promotion.redeemed_count || 0) >= Number(promotion.usage_limit)) { result.error = "This promotion has reached its usage limit."; return result; }
  if (promotion.min_order_kobo && subtotal < Number(promotion.min_order_kobo)) { result.error = "This promotion requires a minimum order of " + formatNGN(Number(promotion.min_order_kobo)) + "."; return result; }

  const scoped = (items || []).filter((i: any) => promotionMatchesScope(promotion, i));
  const eligibleSubtotal = scoped.reduce((s: number, i: any) => s + Math.round(Number(i.price || 0)) * Math.max(1, Math.round(Number(i.qty || 0))), 0);
  result.eligibleSubtotal = eligibleSubtotal;
  if (eligibleSubtotal <= 0) { result.error = "This promotion does not apply to the items in your bag."; return result; }

  if (opts.userId) {
    const userOrders = (await dbAll("orders")).filter((o: any) => o.userId === opts.userId);
    const paidUserOrders = userOrders.filter((o: any) => ["PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "PAID", "PARTIALLY_REFUNDED"].includes(o.status));
    if (promotion.first_order_only && paidUserOrders.length > 0) { result.error = "This promotion is for first orders only."; return result; }
    if (promotion.per_user_limit) {
      const usedByUser = userOrders.filter((o: any) => String(o.promotionCode || "").toUpperCase() === String(promotion.code).toUpperCase()).length;
      if (usedByUser >= Number(promotion.per_user_limit)) { result.error = "You have already used this promotion."; return result; }
    }
  }

  const type = promotion.type;
  let raw = 0;
  if (type === "percent" || type === "flash_sale") {
    raw = Math.round(eligibleSubtotal * (Number(promotion.value || 0) / 100));
  } else if (type === "fixed" || type === "minimum_order") {
    raw = Math.min(Number(promotion.value || 0), eligibleSubtotal);
  } else if (type === "bogo") {
    const buy = Math.max(1, Math.round(Number(promotion.value || 1)));
    const get = Math.max(0, Math.round(Number(promotion.value2 || 0)));
    if (get > 0) {
      const groups = new Map<string, any[]>();
      for (const it of scoped) {
        const key = String(it.productId) + "|" + String(it.variantId);
        let g = groups.get(key);
        if (!g) { g = []; groups.set(key, g); }
        for (let n = 0; n < Math.max(1, Math.round(Number(it.qty || 0))); n++) g.push(it);
      }
      for (const g of groups.values()) {
        g.sort((a: any, b: any) => Math.round(Number(a.price || 0)) - Math.round(Number(b.price || 0)));
        const free = Math.floor(g.length / buy) * get;
        for (let n = 0; n < free && n < g.length; n++) {
          const it = g[n];
          const kobo = Math.round(Number(it.price || 0));
          result.discountByItem.push({ productId: String(it.productId), variantId: String(it.variantId), kobo });
          raw += kobo;
        }
      }
    }
  } else if (type === "bundle") {
    const threshold = Math.max(1, Math.round(Number(promotion.value || 1)));
    const pct = Number(promotion.value2 || 0);
    const scopedQty = scoped.reduce((s: number, i: any) => s + Math.max(1, Math.round(Number(i.qty || 0))), 0);
    if (scopedQty >= threshold && pct > 0) raw = Math.round(eligibleSubtotal * pct / 100);
  }

  const capped = promotion.max_discount_kobo ? Math.min(raw, Number(promotion.max_discount_kobo)) : raw;
  const discount = Math.max(0, Math.min(capped, eligibleSubtotal));
  return { discount, promotion, eligibleSubtotal, discountByItem: result.discountByItem };
}

export async function redeemPromotion(promotion: any, orderId: string, userId: string, discountKobo: number) {
  if (!promotion) return;
  await dbPut("promotions", promotion.id, { ...promotion, redeemed_count: (promotion.redeemed_count || 0) + 1 });
  await dbPut("promotion_redemptions", uid("pr"), {
    id: uid("pr"), promotionId: promotion.id, orderId, userId: userId || "",
    discountKobo: Math.max(0, Math.round(Number(discountKobo) || 0)),
    createdAt: new Date().toISOString()
  });
}

/** Validate a proposed promotion before create/update. Returns { ok } or { error }. */
type PromotionInput = { ok: true; code: string; type: string; value: number; value2: number; startsAt: string | null; endsAt: string | null; minOrder: number | null; maxDiscount: number | null; usageLimit: number | null; perUserLimit: number | null; firstOrderOnly: boolean; scopeCategory: string | null; scopeProductIds: string[]; isActive: boolean } | { error: string };
export async function validatePromotionInput(b: any, sellerId: string, existing?: any): Promise<PromotionInput> {
  const code = String(b.code || "").trim().toUpperCase().replace(/s+/g, "-");
  if (!code || code.length < 3) return { error: "Enter a code (3+ characters)." };
  const type = ["percent", "fixed", "bogo", "bundle", "minimum_order", "flash_sale"].includes(b.type) ? b.type : "percent";
  const value = Math.round(Number(b.value || 0));
  if (!(value > 0)) return { error: "Enter a valid discount value." };
  if (type === "percent" && (value > 90 || value < 1)) return { error: "Percent discount must be between 1 and 90." };
  if (type === "bogo" && !(Math.round(Number(b.value2 || 0)) > 0)) return { error: "Buy-one-get-one requires a free quantity." };
  if (type === "bundle" && !(Math.round(Number(b.value2 || 0)) > 0)) return { error: "Bundle discounts require a bundle discount percentage." };
  const startsAt = b.startsAt || null;
  const endsAt = b.endsAt || null;
  if (startsAt && endsAt && new Date(endsAt).getTime() <= new Date(startsAt).getTime()) return { error: "Expiry date must be after the start date." };
  if (endsAt && new Date(endsAt).getTime() <= Date.now()) return { error: "Expiry date must be in the future." };
  const minOrder = b.minOrder ? Math.round(Number(b.minOrder)) : null;
  const maxDiscount = b.maxDiscount ? Math.round(Number(b.maxDiscount)) : null;
  const usageLimit = b.usageLimit ? Math.round(Number(b.usageLimit)) : null;
  const perUserLimit = b.perUserLimit ? Math.round(Number(b.perUserLimit)) : null;
  const scopeCategory = b.scopeCategory ? String(b.scopeCategory) : null;
  const scopeProductIds = Array.isArray(b.scopeProductIds) ? b.scopeProductIds.map(String).slice(0, 200) : [];

  const all = await dbAll("promotions");
  const dup = all.find((x: any) => x.sellerId === sellerId && String(x.code).toUpperCase() === code && x.id !== (existing?.id || ""));
  if (dup) return { error: "A promotion with this code already exists." };

  // Conflict prevention: a seller cannot run overlapping flash sales on the same product.
  if (type === "flash_sale") {
    for (const x of all) {
      if (x.sellerId !== sellerId || x.type !== "flash_sale" || x.id === (existing?.id || "")) continue;
      if (!startsAt || !endsAt || !x.starts_at || !x.ends_at) continue;
      const aStart = new Date(startsAt).getTime(), aEnd = new Date(endsAt).getTime();
      const bStart = new Date(x.starts_at).getTime(), bEnd = new Date(x.ends_at).getTime();
      const overlap = aStart < bEnd && bStart < aEnd;
      const sharedProduct = scopeProductIds.some((id: string) => (Array.isArray(x.scope_product_ids) && x.scope_product_ids.includes(id)));
      if (overlap && sharedProduct) return { error: "This flash sale overlaps an active flash sale on the same product." };
    }
  }

  return { ok: true, code, type, value, value2: Math.round(Number(b.value2 || 0)), startsAt, endsAt, minOrder, maxDiscount, usageLimit, perUserLimit, firstOrderOnly: Boolean(b.firstOrderOnly), scopeCategory, scopeProductIds, isActive: Boolean(b.isActive !== false) };
}

export { shippingFor, formatNGN };

// Export uniqueSlug from products
export { uniqueSlug } from "./products";

// ---- Brand utilities ----
export async function getBrands() {
  await ensureSeed();
  const products = await dbAll("products");
  const brands = new Set<string>();
  for (const p of products) {
    if (p.brand) brands.add(p.brand);
  }
  return Array.from(brands).sort();
}
