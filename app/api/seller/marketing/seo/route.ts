import { dbAll, dbGet, dbPut, dbDelete } from "@/lib/db";
import { ensureSeed, getSellerForUser } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { uid } from "@/lib/pricing";
import { slugify } from "@/lib/pricing";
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
  const targetType = searchParams.get("targetType") || "product";
  const targetId = searchParams.get("targetId") || "";
  let list = (await dbAll("seo_settings")).filter((s: any) => s.sellerId === a.seller.id && s.targetType === targetType);
  if (targetId) list = list.filter((s: any) => s.targetId === targetId);
  return ok({ seo: list.sort((x: any, y: any) => String(y.updatedAt || "").localeCompare(String(x.updatedAt || ""))) });
}

export async function POST(req: Request) {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const b = await body(req);
  const targetType = String(b.targetType || "product");
  const targetId = String(b.targetId || "").trim();
  if (!targetId) return err("targetId is required.", 400);
  const title = String(b.title || "").trim().slice(0, 160);
  const description = String(b.description || "").trim().slice(0, 300);
  if (!title) return err("SEO title is required.", 400);

  const existing = (await dbAll("seo_settings")).find((s: any) => s.sellerId === a.seller.id && s.targetType === targetType && s.targetId === targetId);
  const rec: any = {
    id: existing?.id || uid("seo"), sellerId: a.seller.id, targetType, targetId,
    title, description, ogImage: b.ogImage || null,
    noindex: Boolean(b.noindex), canonicalUrl: b.canonicalUrl || null,
    updatedAt: new Date().toISOString(),
    ...(!existing ? { createdAt: new Date().toISOString() } : {})
  };
  await dbPut("seo_settings", rec.id, rec);
  await audit(a.user.id, a.user.role, "seller.seo_updated", "seo_settings", rec.id, { targetType, targetId });
  return ok({ seo: rec }, existing ? 200 : 201);
}

export async function PATCH(req: Request) {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const b = await body(req);
  const id = String(b.id || "").trim();
  if (!id) return err("SEO id is required.", 400);
  const rec = await dbGet("seo_settings", id);
  if (!rec || rec.sellerId !== a.seller.id) return err("SEO settings not found.", 404);
  const updated: any = { ...rec, updatedAt: new Date().toISOString() };
  for (const k of ["title", "description", "ogImage", "canonicalUrl"]) if (b[k] !== undefined) updated[k] = b[k] === null ? null : String(b[k]).slice(k === "title" ? 160 : 300);
  if (b.noindex !== undefined) updated.noindex = Boolean(b.noindex);
  await dbPut("seo_settings", id, updated);
  await audit(a.user.id, a.user.role, "seller.seo_updated", "seo_settings", id, { targetType: rec.targetType, targetId: rec.targetId });
  return ok({ seo: updated });
}

export async function DELETE(req: Request) {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const id = new URL(req.url).searchParams.get("id") || "";
  const rec = await dbGet("seo_settings", id);
  if (!rec || rec.sellerId !== a.seller.id) return err("SEO settings not found.", 404);
  await dbDelete("seo_settings", id);
  await audit(a.user.id, a.user.role, "seller.seo_deleted", "seo_settings", id, {});
  return ok({ done: true });
}
