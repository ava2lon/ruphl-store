import { dbAll, dbPut } from "@/lib/db";
import { ensureSeed, getSellerForUser, getProductBySlug, getSettings } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { uid } from "@/lib/pricing";
import { audit } from "@/lib/audit";

const PLATFORMS = ["whatsapp", "facebook", "instagram", "x", "telegram"];

async function mySeller() {
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return { error: err("Seller access required.", 403) };
  const seller = await getSellerForUser(user.id);
  if (!seller) return { error: err("Seller profile not found.", 404) };
  return { user, seller };
}

function shareUrl(platform: string, url: string, text?: string): string {
  const encodedUrl = encodeURIComponent(url);
  const encodedText = text ? encodeURIComponent(text) : "";
  switch (platform) {
    case "whatsapp": return `https://wa.me/?text=${encodedText ? encodedText + "%20" : ""}${encodedUrl}`;
    case "facebook": return `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`;
    case "instagram": return `https://www.instagram.com/`;
    case "x": return `https://x.com/intent/tweet?url=${encodedUrl}&text=${encodedText}`;
    case "telegram": return `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`;
    default: return url;
  }
}

export async function GET(req: Request) {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const { searchParams } = new URL(req.url);
  let shares = (await dbAll("social_shares")).filter((s: any) => s.sellerId === a.seller.id);
  const product = searchParams.get("productId");
  const platform = searchParams.get("platform");
  if (product) shares = shares.filter((s: any) => s.productId === product);
  if (platform && PLATFORMS.includes(platform)) shares = shares.filter((s: any) => s.platform === platform);
  shares.sort((x: any, y: any) => String(y.createdAt || "").localeCompare(String(x.createdAt || "")));
  return ok({ shares, platforms: PLATFORMS });
}

export async function POST(req: Request) {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const b = await body(req);
  const platform = b.platform;
  if (!platform || !PLATFORMS.includes(platform)) return err("Platform must be one of: " + PLATFORMS.join(", "), 400);
  const productId = String(b.productId || "");
  if (!productId) return err("productId is required.", 400);

  const settings = await getSettings();
  const base = process.env.NEXT_PUBLIC_SITE_URL || (settings ? "" : "") || "https://ruphl-store.vercel.app";
  const product = await getProductBySlug(productId) || ((await dbAll("products")).find((p: any) => p.id === productId));
  if (!product) return err("Product not found.", 404);
  if (product.sellerId !== a.seller.id) return err("You can only share your own products.", 403);

  const code = String(b.refCode || b.couponCode || "").trim().toUpperCase() || "";
  const utmSource = b.utmSource || platform;
  const utmMedium = "social";
  const utmCampaign = String(b.campaignId || "organic").slice(0, 80);
  const sep = product.slug.includes("?") ? "&" : "?";
  const trackingUrl = `${base}/store/${product.slug}${sep}ref=${code || "direct"}&utm_source=${utmSource}&utm_medium=${utmMedium}&utm_campaign=${encodeURIComponent(utmCampaign)}`.replace(/ref=&/, "ref=direct&");

  const message = String(b.message || "").trim() || product.name;
  const fullText = code ? `${message} — use code ${code} ` : message;

  const rec: any = {
    id: uid("ss"), sellerId: a.seller.id, productId: product.id, productSlug: product.slug,
    platform, message: fullText, trackingUrl, refCode: code || null, campaignId: b.campaignId || null,
    clicked: 0, createdAt: new Date().toISOString()
  };
  await dbPut("social_shares", rec.id, rec);
  await audit(a.user.id, a.user.role, "seller.social_share_created", "social_share", rec.id, { platform, productId: product.id, campaignId: b.campaignId });

  return ok({
    share: rec,
    url: shareUrl(platform, trackingUrl, fullText),
    text: fullText,
    note: platform === "instagram" ? "Instagram does not support third-party auto-publishing. Copy the caption and share manually." : undefined,
  }, 201);
}
