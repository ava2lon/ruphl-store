import { dbAll, dbPut, dbDelete } from "@/lib/db";
import { ensureSeed, getSellerForUser } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { uid } from "@/lib/pricing";
import { audit } from "@/lib/audit";

async function mySeller() {
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return { error: err("Seller access required.", 403) };
  const seller = await getSellerForUser(user.id);
  if (!seller) return { error: err("Seller profile not found.", 404) };
  return { user, seller };
}

export async function GET() {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const promos = (await dbAll("coupons")).filter((c: any) => c.sellerId === a.seller.id).sort((x: any, y: any) => String(y.createdAt).localeCompare(String(x.createdAt)));
  return ok({ promotions: promos });
}

export async function POST(req: Request) {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const b = await body(req);
  const code = String(b.code || "").trim().toUpperCase().replace(/\s+/g, "-");
  const type = b.type === "fixed" ? "fixed" : "percent";
  const value = Math.round(Number(b.value || 0));
  if (!code || code.length < 3 || !(value > 0) || (type === "percent" && value > 90)) return err("Enter a code (3+ characters) and a valid value (percent 1–90).");
  if ((await dbAll("coupons")).some((c: any) => String(c.code).toUpperCase() === code)) return err("A coupon with this code already exists.", 409);
  const coupon: any = {
    id: uid("cpn"), code, type, value,
    maxDiscount: b.maxDiscount ? Math.round(Number(b.maxDiscount)) : null,
    expiresAt: b.expiresAt || null, usageLimit: b.usageLimit ? Math.round(Number(b.usageLimit)) : null,
    minOrder: b.minOrder ? Math.round(Number(b.minOrder)) : null,
    scopeSellerId: a.seller.id, sellerId: a.seller.id,
    scopeCategory: b.scopeCategory ? String(b.scopeCategory) : null,
    scopeProductIds: Array.isArray(b.scopeProductIds) ? b.scopeProductIds.map(String).slice(0, 100) : null,
    usedCount: 0, active: true, createdAt: new Date().toISOString(),
  };
  await dbPut("coupons", coupon.id, coupon);
  await audit(a.user.id, a.user.role, "seller.promotion_created", "coupon", coupon.id, { code });
  return ok({ promotion: coupon }, 201);
}

export async function DELETE(req: Request) {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const id = new URL(req.url).searchParams.get("id") || "";
  const c = (await dbAll("coupons")).find((x: any) => x.id === id && x.sellerId === a.seller.id);
  if (!c) return err("Promotion not found.", 404);
  await dbDelete("coupons", id);
  await audit(a.user.id, a.user.role, "seller.promotion_deleted", "coupon", id, {});
  return ok({ done: true });
}
