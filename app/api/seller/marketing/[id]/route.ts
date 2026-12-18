import { dbAll, dbPut, dbDelete } from "@/lib/db";
import { ensureSeed, getSellerForUser } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { audit } from "@/lib/audit";
import { dispatchWebhook } from "@/lib/webhooks";

async function mySeller() {
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return { error: err("Seller access required.", 403) };
  const seller = await getSellerForUser(user.id);
  if (!seller) return { error: err("Seller profile not found.", 404) };
  return { user, seller };
}

const VALID_STATUSES = ["draft", "scheduled", "active", "completed", "archived"];

export async function GET(req: Request) {
  await ensureSeed();
  const a = await mySeller();
  if ("error" in a) return a.error;
  const id = new URL(req.url).pathname.split("/").pop() || "";
  const c = (await dbAll("marketing_campaigns")).find((x: any) => x.id === id && x.sellerId === a.seller.id);
  if (!c) return err("Campaign not found.", 404);
  return ok({ campaign: c });
}

export async function PATCH(req: Request) {
  await ensureSeed();
  const a = await mySeller();
  if ("error" in a) return a.error;
  const id = new URL(req.url).pathname.split("/").pop() || "";
  const all = await dbAll("marketing_campaigns");
  const existing = all.find((x: any) => x.id === id && x.sellerId === a.seller.id);
  if (!existing) return err("Campaign not found.", 404);
  const b = await body(req);
  const merged: any = { ...existing, id: existing.id, sellerId: existing.sellerId, createdAt: existing.createdAt, usedCount: existing.usedCount, spent: existing.spent, impressions: existing.impressions, views: existing.views, conversions: existing.conversions, revenue: existing.revenue };
  const editable = ["name", "slug", "type", "status", "startAt", "endAt", "discountType", "discountValue", "couponCode", "minOrder", "maxDiscount", "usageLimit", "targetProducts", "targetCategories", "budget"];
  for (const k of editable) if (k in b) merged[k] = b[k];
  if (merged.name) merged.name = String(merged.name).trim();
  if (!merged.name) return err("Campaign name is required.", 400);
  if (VALID_STATUSES.indexOf(merged.status) === -1) merged.status = "draft";
  if (merged.startAt && merged.endAt && new Date(merged.endAt).getTime() <= new Date(merged.startAt).getTime()) {
    return err("End date must be after start date.", 400);
  }
  if (merged.discountType === "percent" && Number(merged.discountValue || 0) > 90) return err("Percent discount cannot exceed 90%.", 400);
  if (merged.couponCode) merged.couponCode = String(merged.couponCode).trim().toUpperCase().replace(/\s+/g, "-");
  if (merged.slug) {
    merged.slug = String(merged.slug).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 80);
    const dup = all.find((x: any) => x.id !== id && x.sellerId === a.seller.id && String(x.slug).toLowerCase() === merged.slug);
    if (dup) return err("A campaign with this slug already exists.", 409);
  }
  merged.updatedAt = new Date().toISOString();
  if (merged.status === "active" && !merged.startAt) merged.startAt = new Date().toISOString();
  await dbPut("marketing_campaigns", id, merged);
  await audit(a.user.id, a.user.role, "seller.campaign_updated", "marketing_campaign", id, { changes: b });
  if (merged.status !== existing.status) {
    if (merged.status === "active") {
      await dispatchWebhook("campaign.created", { campaign: merged, sellerId: a.seller.id }, a.seller.id);
    } else if (merged.status === "completed") {
      await dispatchWebhook("campaign.completed", { campaign: merged, sellerId: a.seller.id }, a.seller.id);
    }
  }
  return ok({ campaign: merged });
}

export async function DELETE(req: Request) {
  await ensureSeed();
  const a = await mySeller();
  if ("error" in a) return a.error;
  const id = new URL(req.url).pathname.split("/").pop() || "";
  const c = (await dbAll("marketing_campaigns")).find((x: any) => x.id === id && x.sellerId === a.seller.id);
  if (!c) return err("Campaign not found.", 404);
  await dbDelete("marketing_campaigns", id);
  await audit(a.user.id, a.user.role, "seller.campaign_deleted", "marketing_campaign", id, {});
  return ok({ done: true });
}
