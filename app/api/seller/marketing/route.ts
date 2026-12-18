import { dbAll, dbPut, dbDelete } from "@/lib/db";
import { ensureSeed, getSellerForUser } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { uid } from "@/lib/pricing";
import { dispatchWebhook } from "@/lib/webhooks";
import { audit } from "@/lib/audit";

async function mySeller() {
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return { error: err("Seller access required.", 403) };
  const seller = await getSellerForUser(user.id);
  if (!seller) return { error: err("Seller profile not found.", 404) };
  return { user, seller };
}

const VALID_TYPES = ["flash_sale", "discount", "product_promo", "seasonal", "custom"];
const VALID_STATUSES = ["draft", "scheduled", "active", "completed", "archived"];

function normalizeCampaign(b: any, sellerId: string, existing?: any) {
  const type = VALID_TYPES.includes(b.type) ? b.type : "custom";
  let status = b.status;
  if (!VALID_STATUSES.includes(status)) status = "draft";
  const name = String(b.name || "").trim();
  if (!name) throw new Error("Campaign name is required.");
  const slug = String(b.slug || name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80) || "campaign";
  const startAt = b.startAt || null;
  const endAt = b.endAt || null;
  if (startAt && endAt && new Date(endAt).getTime() <= new Date(startAt).getTime()) {
    throw new Error("End date must be after start date.");
  }
  const discountType = b.discountType === "fixed" ? "fixed" : b.discountType === "percent" ? "percent" : null;
  const discountValue: number | null = discountType ? Math.round(Number(b.discountValue || 0)) : null;
  if (discountType) {
    if (discountValue == null || discountValue <= 0) throw new Error("Discount value must be greater than 0.");
    if (discountType === "percent" && discountValue > 90) throw new Error("Percent discount cannot exceed 90%.");
  }
  const couponCode = b.couponCode ? String(b.couponCode).trim().toUpperCase().replace(/\s+/g, "-") : null;
  const minOrder = b.minOrder ? Math.round(Number(b.minOrder)) : null;
  const maxDiscount = b.maxDiscount ? Math.round(Number(b.maxDiscount)) : null;
  const usageLimit = b.usageLimit ? Math.round(Number(b.usageLimit)) : null;
  const targetProducts = Array.isArray(b.targetProducts) ? b.targetProducts.map(String).slice(0, 200) : [];
  const targetCategories = Array.isArray(b.targetCategories) ? b.targetCategories.map(String).slice(0, 50) : [];
  const budget = b.budget ? Math.round(Number(b.budget)) : null;

  const rec: any = {
    id: existing?.id || uid("mc"),
    sellerId,
    name,
    slug,
    type,
    status,
    startAt,
    endAt,
    discountType,
    discountValue,
    couponCode,
    minOrder,
    maxDiscount,
    usageLimit,
    usedCount: existing?.usedCount ?? 0,
    targetProducts,
    targetCategories,
    budget,
    spent: existing?.spent ?? 0,
    impressions: existing?.impressions ?? 0,
    views: existing?.views ?? 0,
    conversions: existing?.conversions ?? 0,
    revenue: existing?.revenue ?? 0,
    createdAt: existing?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  return rec;
}

export async function GET() {
  await ensureSeed();
  const a = await mySeller();
  if ("error" in a) return a.error;
  const campaigns = (await dbAll("marketing_campaigns"))
    .filter((c: any) => c.sellerId === a.seller.id)
    .sort((x: any, y: any) => String(y.createdAt || "").localeCompare(String(x.createdAt || "")));
  return ok({ campaigns });
}

export async function POST(req: Request) {
  await ensureSeed();
  const a = await mySeller();
  if ("error" in a) return a.error;
  const b = await body(req);
  try {
    const rec = normalizeCampaign(b, a.seller.id);
    if (rec.status === "active" && !rec.startAt) rec.startAt = new Date().toISOString();
    await dbPut("marketing_campaigns", rec.id, rec);
    await audit(a.user.id, a.user.role, "seller.campaign_created", "marketing_campaign", rec.id, { name: rec.name, type: rec.type });
    if (rec.status === "active" || rec.status === "scheduled") {
      await dispatchWebhook("campaign.created", { campaign: rec, sellerId: a.seller.id }, a.seller.id);
    }
    return ok({ campaign: rec }, 201);
  } catch (e: any) {
    return err(e.message || "Invalid campaign.", 400);
  }
}

export async function DELETE(req: Request) {
  await ensureSeed();
  const a = await mySeller();
  if ("error" in a) return a.error;
  const id = new URL(req.url).searchParams.get("id") || "";
  const c = (await dbAll("marketing_campaigns")).find((x: any) => x.id === id && x.sellerId === a.seller.id);
  if (!c) return err("Campaign not found.", 404);
  await dbDelete("marketing_campaigns", id);
  await audit(a.user.id, a.user.role, "seller.campaign_deleted", "marketing_campaign", id, {});
  return ok({ done: true });
}
