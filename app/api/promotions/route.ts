import { dbAll } from "@/lib/db";
import { ensureSeed, validatePromotion } from "@/lib/data";
import { err, ok } from "@/lib/api";

export async function GET(req: Request) {
  await ensureSeed();
  const { searchParams } = new URL(req.url);
  const code = String(searchParams.get("code") || "");
  if (code) {
    const v = await validatePromotion(code);
    if (!v.ok || !v.promotion) return err(v.error || "Promotion not found.", 404);
    const p = v.promotion;
    return ok({ ok: true, promotion: {
      code: p.code, type: p.type, value: p.value, value2: p.value2,
      minOrder: p.min_order_kobo, maxDiscount: p.max_discount_kobo,
      startsAt: p.starts_at, endsAt: p.ends_at,
      scopeCategory: p.scope_category, scopeProductIds: p.scope_product_ids || [],
    } });
  }
  const now = Date.now();
  const list = (await dbAll("promotions"))
    .filter((p: any) => p.is_active !== false
      && (!p.starts_at || new Date(p.starts_at).getTime() <= now)
      && (!p.ends_at || new Date(p.ends_at).getTime() >= now))
    .map((p: any) => ({
      code: p.code, type: p.type, value: p.value, sellerId: p.sellerId,
      minOrder: p.min_order_kobo, maxDiscount: p.max_discount_kobo,
      startsAt: p.starts_at, endsAt: p.ends_at,
      scopeCategory: p.scope_category, scopeProductIds: p.scope_product_ids || [],
    }))
    .sort((a: any, b: any) => String(b.startsAt || "").localeCompare(String(a.startsAt || "")));
  return ok({ promotions: list });
}
