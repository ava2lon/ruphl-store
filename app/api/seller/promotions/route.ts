import { dbAll, dbPut, dbDelete } from "@/lib/db";
import { ensureSeed, getSellerForUser, validatePromotionInput } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { uid } from "@/lib/pricing";
import { audit } from "@/lib/audit";
import { dispatchWebhook } from "@/lib/webhooks";

async function mySeller() {
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return { error: err("Seller access required.", 403) };
  const seller = await getSellerForUser(user.id);
  if (!seller) return { error: err("Seller profile not found.", 404) };
  return { user, seller };
}

function normalizePromotion(p: any) {
  return {
    id: p.id, kind: "promotion", code: p.code, type: p.type, value: p.value,
    value2: p.value2, maxDiscount: p.max_discount_kobo, minOrder: p.min_order_kobo,
    startsAt: p.starts_at, endsAt: p.ends_at, usageLimit: p.usage_limit,
    perUserLimit: p.per_user_limit, firstOrderOnly: p.first_order_only,
    scopeCategory: p.scope_category, scopeProductIds: p.scope_product_ids || [],
    isActive: p.is_active !== false, usedCount: p.redeemed_count || 0,
    createdAt: p.createdAt, updatedAt: p.updatedAt, sellerId: p.sellerId
  };
}
function normalizeCoupon(c: any) {
  return {
    id: c.id, kind: "coupon", code: c.code, type: c.type, value: c.value,
    maxDiscount: c.maxDiscount, minOrder: c.minOrder, expiresAt: c.expires_at,
    usageLimit: c.usage_limit, scopeCategory: c.scope_category,
    scopeProductIds: c.scope_product_ids || [], firstOrderOnly: c.first_order_only,
    perUserLimit: c.per_user_limit, isActive: c.active !== false,
    usedCount: c.used_count || 0, createdAt: c.created_at, sellerId: c.sellerId
  };
}

export async function GET() {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const coupons = (await dbAll("coupons")).filter((c: any) => c.sellerId === a.seller.id).map(normalizeCoupon);
  const promotions = (await dbAll("promotions")).filter((p: any) => p.sellerId === a.seller.id).map(normalizePromotion);
  return ok({ promotions: [...coupons, ...promotions].sort((x: any, y: any) => String(y.createdAt || "").localeCompare(String(x.createdAt || ""))) });
}

export async function POST(req: Request) {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const b = await body(req);
  const kind = String(b.kind || "").toLowerCase();

  // -------- New-style promotion (all discount types) --------
  if (kind === "promotion" || ["bogo", "bundle", "minimum_order", "flash_sale"].includes(b.type) || b.startsAt || b.endsAt) {
    const validated = await validatePromotionInput(b, a.seller.id);
    if ("error" in validated) return err(validated.error, 400);
    const promotion: any = {
      id: uid("prm"), sellerId: a.seller.id,
      code: validated.code, type: validated.type, value: validated.value,
      value2: validated.value2, max_discount_kobo: validated.maxDiscount,
      min_order_kobo: validated.minOrder, starts_at: validated.startsAt,
      ends_at: validated.endsAt, usage_limit: validated.usageLimit,
      per_user_limit: validated.perUserLimit, first_order_only: validated.firstOrderOnly,
      scope_category: validated.scopeCategory, scope_product_ids: validated.scopeProductIds,
      is_active: validated.isActive, redeemed_count: 0,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
    };
    await dbPut("promotions", promotion.id, promotion);
    await audit(a.user.id, a.user.role, "seller.promotion_created", "promotion", promotion.id, { code: promotion.code, type: promotion.type });
    await dispatchWebhook("promotion.created", { promotion: normalizePromotion(promotion), sellerId: a.seller.id }, a.seller.id);
    return ok({ promotion: normalizePromotion(promotion) }, 201);
  }

  // -------- Legacy coupon (percent / fixed) — existing contract preserved --------
  const code = String(b.code || "").trim().toUpperCase().replace(/\s+/g, "-");
  const type = b.type === "fixed" ? "fixed" : "percent";
  const value = Math.round(Number(b.value || 0));
  if (!code || code.length < 3 || !(value > 0) || (type === "percent" && value > 90)) return err("Enter a code (3+ characters) and a valid value (percent 1–90).");
  if ((await dbAll("coupons")).some((c: any) => String(c.code).toUpperCase() === code)) return err("A coupon with this code already exists.", 409);
  const existingPromo = (await dbAll("promotions")).find((p: any) => p.sellerId === a.seller.id && String(p.code).toUpperCase() === code);
  if (existingPromo) return err("A promotion with this code already exists.", 409);
  const coupon: any = {
    id: uid("cpn"), code, type, value,
    maxDiscount: b.maxDiscount ? Math.round(Number(b.maxDiscount)) : null,
    expires_at: b.expiresAt || null, usage_limit: b.usageLimit ? Math.round(Number(b.usageLimit)) : null,
    min_order_kobo: b.minOrder ? Math.round(Number(b.minOrder)) : null,
    scope_category: b.scopeCategory ? String(b.scopeCategory) : null,
    scope_product_ids: Array.isArray(b.scopeProductIds) ? b.scopeProductIds.map(String).slice(0, 100) : [],
    first_order_only: Boolean(b.firstOrderOnly), per_user_limit: b.perUserLimit ? Math.round(Number(b.perUserLimit)) : null,
    used_count: 0, active: true, sellerId: a.seller.id,
    created_at: new Date().toISOString(), updated_at: new Date().toISOString()
  };
  await dbPut("coupons", coupon.id, coupon);
  await audit(a.user.id, a.user.role, "seller.promotion_created", "coupon", coupon.id, { code });
  return ok({ promotion: normalizeCoupon(coupon) }, 201);
}

export async function PATCH(req: Request) {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const b = await body(req);
  const id = String(b.id || "").trim();
  if (!id) return err("Promotion id is required.", 400);

  const promotion = (await dbAll("promotions")).find((x: any) => x.id === id && x.sellerId === a.seller.id);
  if (promotion) {
    const validated = await validatePromotionInput({ ...promotion, ...b }, a.seller.id, promotion);
    if ("error" in validated) return err(validated.error, 400);
    const updated: any = {
      ...promotion,
      code: validated.code, type: validated.type, value: validated.value,
      value2: validated.value2, max_discount_kobo: validated.maxDiscount,
      min_order_kobo: validated.minOrder, starts_at: validated.startsAt,
      ends_at: validated.endsAt, usage_limit: validated.usageLimit,
      per_user_limit: validated.perUserLimit, first_order_only: validated.firstOrderOnly,
      scope_category: validated.scopeCategory, scope_product_ids: validated.scopeProductIds,
      is_active: validated.isActive, updatedAt: new Date().toISOString()
    };
    await dbPut("promotions", id, updated);
    await audit(a.user.id, a.user.role, "seller.promotion_updated", "promotion", id, { changes: b });
    return ok({ promotion: normalizePromotion(updated) });
  }

  const coupon = (await dbAll("coupons")).find((x: any) => x.id === id && x.sellerId === a.seller.id);
  if (!coupon) return err("Promotion not found.", 404);
  const code = String(b.code || coupon.code).trim().toUpperCase().replace(/\s+/g, "-");
  const type = b.type === "fixed" ? "fixed" : "percent";
  const value = Math.round(Number(b.value || coupon.value));
  if (!code || code.length < 3 || !(value > 0) || (type === "percent" && value > 90)) return err("Enter a code (3+ characters) and a valid value (percent 1–90).");
  const dup = (await dbAll("coupons")).some((c: any) => c.id !== id && String(c.code).toUpperCase() === code);
  if (dup) return err("A coupon with this code already exists.", 409);
  const updated: any = {
    ...coupon, code, type, value,
    maxDiscount: b.maxDiscount !== undefined ? (b.maxDiscount ? Math.round(Number(b.maxDiscount)) : null) : coupon.maxDiscount,
    expires_at: b.expiresAt !== undefined ? b.expiresAt : coupon.expires_at,
    usage_limit: b.usageLimit !== undefined ? (b.usageLimit ? Math.round(Number(b.usageLimit)) : null) : coupon.usage_limit,
    min_order_kobo: b.minOrder !== undefined ? (b.minOrder ? Math.round(Number(b.minOrder)) : null) : coupon.min_order_kobo,
    scope_category: b.scopeCategory !== undefined ? String(b.scopeCategory) : coupon.scope_category,
    scope_product_ids: b.scopeProductIds !== undefined ? b.scopeProductIds.map(String).slice(0, 100) : coupon.scope_product_ids,
    first_order_only: b.firstOrderOnly !== undefined ? Boolean(b.firstOrderOnly) : coupon.first_order_only,
    per_user_limit: b.perUserLimit !== undefined ? Math.round(Number(b.perUserLimit)) : coupon.per_user_limit,
    active: b.isActive !== undefined ? Boolean(b.isActive) : coupon.active,
    updated_at: new Date().toISOString()
  };
  await dbPut("coupons", id, updated);
  await audit(a.user.id, a.user.role, "seller.promotion_updated", "coupon", id, { changes: b });
  return ok({ promotion: normalizeCoupon(updated) });
}

export async function DELETE(req: Request) {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const id = new URL(req.url).searchParams.get("id") || "";
  const promotion = (await dbAll("promotions")).find((x: any) => x.id === id && x.sellerId === a.seller.id);
  if (promotion) {
    await dbDelete("promotions", id);
    await audit(a.user.id, a.user.role, "seller.promotion_deleted", "promotion", id, { code: promotion.code });
    return ok({ done: true });
  }
  const coupon = (await dbAll("coupons")).find((x: any) => x.id === id && x.sellerId === a.seller.id);
  if (!coupon) return err("Promotion not found.", 404);
  await dbDelete("coupons", id);
  await audit(a.user.id, a.user.role, "seller.promotion_deleted", "coupon", id, { code: coupon.code });
  return ok({ done: true });
}
