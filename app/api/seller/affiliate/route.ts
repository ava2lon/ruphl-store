import { dbAll, dbGet, dbPut } from "@/lib/db";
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

export async function GET(req: Request) {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const { searchParams } = new URL(req.url);
  const kind = searchParams.get("kind") || "all";

  const program = (await dbAll("affiliate_programs")).find((p: any) => p.sellerId === a.seller.id);
  const links = (await dbAll("affiliate_links")).filter((l: any) => l.sellerId === a.seller.id)
    .sort((x: any, y: any) => String(y.createdAt || "").localeCompare(String(x.createdAt || "")))
    .map((l: any) => ({ id: l.id, code: l.code, urlSlug: l.url_slug, targetUrl: l.target_url, affiliateId: l.affiliate_id, clicks: l.clicks || 0, conversions: l.conversions || 0, commissionOwedKobo: l.commission_owed_kobo || 0, isActive: l.is_active !== false, expiresAt: l.expires_at, createdAt: l.created_at }));
  const conversions = (await dbAll("affiliate_conversions")).filter((c: any) => c.sellerId === a.seller.id)
    .sort((x: any, y: any) => String(y.createdAt || "").localeCompare(String(x.createdAt || "")))
    .map((c: any) => ({ id: c.id, linkId: c.link_id, orderId: c.order_id, attributedKobo: c.attributed_kobo || 0, commissionKobo: c.commission_kobo || 0, status: c.status, paidAt: c.paid_at, createdAt: c.created_at }));

  const pendingCommission = conversions.filter((c: any) => c.status === "pending").reduce((s: number, c: any) => s + c.commissionKobo, 0);
  const approvedCommission = conversions.filter((c: any) => c.status === "approved").reduce((s: number, c: any) => s + c.commissionKobo, 0);
  const paidCommission = conversions.filter((c: any) => c.status === "paid").reduce((s: number, c: any) => s + c.commissionKobo, 0);

  if (kind === "program") return ok({ program });
  if (kind === "links") return ok({ links });
  if (kind === "conversions") return ok({ conversions });
  return ok({ program, links, conversions, summary: { pendingCommission, approvedCommission, paidCommission, totalCommission: pendingCommission + approvedCommission + paidCommission } });
}

export async function POST(req: Request) {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const b = await body(req);
  const action = String(b.action || "");

  if (action === "create-program") {
    const name = String(b.name || "Affiliate Programme").trim().slice(0, 120);
    const commissionPercent = Math.min(100, Math.max(0, Number(b.commissionPercent || 5)));
    const commissionKoboFlat = Math.max(0, Math.round(Number(b.commissionKoboFlat || 0)));
    const cookieDays = Math.min(365, Math.max(1, Math.round(Number(b.cookieDays || 30))));
    const minPayoutKobo = Math.max(0, Math.round(Number(b.minPayoutKobo || 0)));
    const terms = String(b.terms || "").slice(0, 2000);
    const existing = (await dbAll("affiliate_programs")).find((p: any) => p.sellerId === a.seller.id);
    if (existing) {
      await dbPut("affiliate_programs", existing.id, { ...existing, name, commission_percent: commissionPercent, commission_kobo_flat: commissionKoboFlat, cookie_days: cookieDays, min_payout_kobo: minPayoutKobo, terms, updated_at: new Date().toISOString() });
      await audit(a.user.id, a.user.role, "seller.affiliate_program_updated", "affiliate_program", existing.id, {});
      return ok({ program: { ...existing, name, commission_percent: commissionPercent, commission_kobo_flat: commissionKoboFlat, cookie_days: cookieDays, min_payout_kobo: minPayoutKobo, terms } });
    }
    const rec: any = {
      id: uid("afp"), sellerId: a.seller.id, name, commission_percent: commissionPercent,
      commission_kobo_flat: commissionKoboFlat, cookie_days: cookieDays, min_payout_kobo: minPayoutKobo,
      is_active: true, terms,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString()
    };
    await dbPut("affiliate_programs", rec.id, rec);
    await audit(a.user.id, a.user.role, "seller.affiliate_program_created", "affiliate_program", rec.id, {});
    return ok({ program: rec }, 201);
  }

  if (action === "create-link") {
    const program = (await dbAll("affiliate_programs")).find((p: any) => p.sellerId === a.seller.id);
    if (!program) return err("Create an affiliate programme first.", 400);
    const code = String(b.code || "").trim().toUpperCase().replace(/\s+/g, "-");
    const urlSlug = String(b.urlSlug || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const targetUrl = String(b.targetUrl || "").trim();
    if (!code || code.length < 3) return err("Referral code must be 3+ characters.", 400);
    if (!urlSlug) return err("URL slug is required.", 400);
    if (!/^https?:\/\//.test(targetUrl) && targetUrl) return err("targetUrl must be an http(s) URL.", 400);
    const allLinks = await dbAll("affiliate_links");
    if (allLinks.some((l: any) => l.sellerId === a.seller.id && String(l.code).toUpperCase() === code)) return err("Referral code already exists.", 409);
    if (allLinks.some((l: any) => l.sellerId === a.seller.id && l.url_slug === urlSlug)) return err("URL slug already exists.", 409);
    const rec: any = {
      id: uid("afl"), programId: program.id, sellerId: a.seller.id, affiliateId: b.affiliateId || null,
      code, url_slug: urlSlug, target_url: targetUrl, clicks: 0, conversions: 0,
      commission_owed_kobo: 0, is_active: true, expires_at: b.expiresAt || null,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString()
    };
    await dbPut("affiliate_links", rec.id, rec);
    await audit(a.user.id, a.user.role, "seller.affiliate_link_created", "affiliate_link", rec.id, { code, urlSlug });
    return ok({ link: { ...rec, link: `${process.env.NEXT_PUBLIC_SITE_URL || "https://ruphl-store.vercel.app"}/r/${urlSlug}` } }, 201);
  }

  if (action === "approve-conversion" || action === "pay-conversion" || action === "reverse-conversion") {
    const id = String(b.id || "");
    const conversion = (await dbAll("affiliate_conversions")).find((c: any) => c.id === id && c.sellerId === a.seller.id);
    if (!conversion) return err("Conversion not found.", 404);
    const nextStatus = action === "approve-conversion" ? "approved" : action === "pay-conversion" ? "paid" : "reversed";
    if (conversion.status !== "pending" && nextStatus === "approved") return err("Only pending conversions can be approved.", 400);
    const updated: any = { ...conversion, status: nextStatus, ...(nextStatus === "paid" ? { paid_at: new Date().toISOString() } : {}) };
    await dbPut("affiliate_conversions", id, updated);
    if (nextStatus === "approved") {
      const link = await dbGet("affiliate_links", conversion.link_id);
      if (link) await dbPut("affiliate_links", link.id, { ...link, commission_owed_kobo: (link.commission_owed_kobo || 0) + conversion.commission_kobo });
    }
    await audit(a.user.id, a.user.role, "seller.affiliate_conversion_" + action.split("-")[0], "affiliate_conversion", id, { status: nextStatus });
    return ok({ conversion: updated });
  }

  return err("Unknown action. Use: create-program, create-link, approve-conversion, pay-conversion, reverse-conversion.", 400);
}

export async function DELETE(req: Request) {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const id = new URL(req.url).searchParams.get("id") || "";
  const link = (await dbAll("affiliate_links")).find((l: any) => l.id === id && l.sellerId === a.seller.id);
  if (!link) return err("Link not found.", 404);
  await dbPut("affiliate_links", id, { ...link, is_active: false, updated_at: new Date().toISOString() });
  await audit(a.user.id, a.user.role, "seller.affiliate_link_deactivated", "affiliate_link", id, {});
  return ok({ done: true });
}
