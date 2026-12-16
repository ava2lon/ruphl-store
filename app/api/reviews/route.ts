import { dbAll, dbGet, dbPut } from "@/lib/db";
import { ensureSeed } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { uid } from "@/lib/pricing";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";

const PAID = ["PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "PAID", "PARTIALLY_REFUNDED"];

async function validImages(images: any): Promise<string[] | null> {
  if (images === undefined || images === null) return [];
  if (!Array.isArray(images) || images.length > 4) return null;
  const out: string[] = [];
  for (const im of images) {
    const s = String(im || "");
    if (/^https:\/\//.test(s) && s.length < 600) out.push(s);
    else if (/^data:image\/(png|jpeg|webp);base64,/.test(s) && s.length < 700_000) out.push(s);
    else return null;
  }
  return out;
}

export async function GET(req: Request) {
  await ensureSeed();
  const sp = new URL(req.url).searchParams;
  const u = await getSessionUser();
  if (sp.get("mine") === "1") {
    if (!u) return err("Sign in required.", 401);
    const mine = (await dbAll("reviews")).filter((r: any) => r.userId === u.id).sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return ok({ reviews: mine });
  }
  const productId = sp.get("productId") || "";
  const all = await dbAll("reviews");
  if (!productId) {
    if (u?.role !== "ADMIN") return err("productId is required.", 400);
    return ok({ reviews: all.sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 100) });
  }
  const list = all.filter((r: any) => r.productId === productId && r.status !== "hidden" && r.status !== "pending");
  return ok({ reviews: list.sort((a: any, b: any) => (b.helpfulVotes?.length || 0) - (a.helpfulVotes?.length || 0) || String(b.createdAt).localeCompare(String(a.createdAt))) });
}

export async function POST(req: Request) {
  await ensureSeed(); const u = await getSessionUser(); if (!u) return err("Sign in to write a review.", 401);
  const b = await body(req); const rating = Math.round(Number(b.rating || 0));
  if (!b.productId || rating < 1 || rating > 5 || !String(b.comment || "").trim()) return err("Rating (1–5) and a review are required.");
  const product = await dbGet("products", String(b.productId));
  if (!product || product.status !== "ACTIVE") return err("Product not found.", 404);
  const images = await validImages(b.images);
  if (!images) return err("Review images must be up to 4 images (URL or image upload).");
  const existing = (await dbAll("reviews")).find((r: any) => r.productId === product.id && r.userId === u.id && r.status !== "hidden");
  if (existing) return err("You have already reviewed this product. One review per product.", 409);
  const orders = await dbAll("orders");
  const verifiedPurchase = orders.some((o: any) => o.userId === u.id && PAID.includes(o.status) && (o.items || []).some((i: any) => i.productId === product.id));
  const r: any = {
    id: uid("r"), productId: product.id, userId: u.id, name: u.name, rating,
    comment: String(b.comment).trim().slice(0, 1000), images,
    verifiedPurchase, status: verifiedPurchase ? "visible" : "pending",
    helpfulVotes: [], reports: 0, sellerResponse: null,
    createdAt: new Date().toISOString(),
  };
  await dbPut("reviews", r.id, r);
  if (!verifiedPurchase) await notify({ audienceRole: "ADMIN", type: "review_update", title: "Review awaiting moderation", body: `${u.name} reviewed ${product.name} (unverified purchase). Approve it in Admin if appropriate.` });
  return ok({ review: r }, 201);
}

// Actions: vote (helpful), report, seller-response
export async function PATCH(req: Request) {
  await ensureSeed(); const u = await getSessionUser(); if (!u) return err("Sign in required.", 401);
  const b = await body(req);
  const r = await dbGet("reviews", String(b.id || ""));
  if (!r) return err("Review not found.", 404);
  if (b.action === "vote") {
    if (r.userId === u.id) return err("You cannot vote on your own review.");
    const votes: string[] = Array.isArray(r.helpfulVotes) ? r.helpfulVotes : [];
    const next = votes.includes(u.id) ? votes.filter(x => x !== u.id) : [...votes, u.id];
    const updated = { ...r, helpfulVotes: next };
    await dbPut("reviews", r.id, updated);
    return ok({ review: updated });
  }
  if (b.action === "report") {
    const reason = String(b.reason || "Inappropriate content").slice(0, 200);
    const updated = { ...r, reports: (r.reports || 0) + 1, reportReason: reason, status: r.status === "pending" ? "pending" : "reported" };
    await dbPut("reviews", r.id, updated);
    await audit(u.id, u.role, "review.reported", "review", r.id, { reason });
    return ok({ review: updated });
  }
  if (b.action === "seller-response") {
    const product = await dbGet("products", r.productId);
    const isOwner = product && await (async () => { const sellers = await dbAll("sellers"); const s = sellers.find((x: any) => x.id === product.sellerId); return s?.userId === u.id; })();
    if (!isOwner && u.role !== "ADMIN") return err("Only the product's seller can respond.", 403);
    const response = String(b.response || "").trim().slice(0, 1000);
    if (!response) return err("Response text is required.");
    const updated = { ...r, sellerResponse: { body: response, by: u.name, at: new Date().toISOString() } };
    await dbPut("reviews", r.id, updated);
    await audit(u.id, u.role, "review.seller_response", "review", r.id, {});
    return ok({ review: updated });
  }
  return err("Unknown action.");
}
