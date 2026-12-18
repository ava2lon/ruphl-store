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

export async function GET() {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const segments = (await dbAll("customer_segments")).filter((s: any) => s.sellerId === a.seller.id)
    .sort((x: any, y: any) => String(y.createdAt || "").localeCompare(String(x.createdAt || "")))
    .map((s: any) => ({ id: s.id, name: s.name, rule: s.rule, memberCount: s.member_count || 0, isDynamic: s.is_dynamic !== false, createdAt: s.created_at, updatedAt: s.updated_at, sellerId: s.sellerId }));
  return ok({ segments });
}

export async function POST(req: Request) {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const b = await body(req);
  const name = String(b.name || "").trim().slice(0, 120);
  const rule = b.rule && typeof b.rule === "object" ? b.rule : {};
  const isDynamic = b.isDynamic !== false;
  if (!name) return err("Segment name is required.", 400);
  const rec: any = {
    id: uid("seg"), sellerId: a.seller.id, name, rule,
    member_count: 0, is_dynamic: isDynamic,
    created_at: new Date().toISOString(), updated_at: new Date().toISOString()
  };
  await dbPut("customer_segments", rec.id, rec);
  await audit(a.user.id, a.user.role, "seller.segment_created", "customer_segment", rec.id, { name });
  return ok({ segment: rec }, 201);
}

export async function PATCH(req: Request) {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const b = await body(req);
  const id = String(b.id || "");
  const segment = await dbGet("customer_segments", id);
  if (!segment || segment.sellerId !== a.seller.id) return err("Segment not found.", 404);
  const updated: any = { ...segment, updated_at: new Date().toISOString() };
  if (b.name !== undefined) updated.name = String(b.name).trim().slice(0, 120) || segment.name;
  if (b.rule !== undefined) updated.rule = b.rule;
  if (b.isDynamic !== undefined) updated.is_dynamic = Boolean(b.isDynamic);
  await dbPut("customer_segments", id, updated);
  await audit(a.user.id, a.user.role, "seller.segment_updated", "customer_segment", id, { changes: b });
  return ok({ segment: updated });
}

export async function DELETE(req: Request) {
  await ensureSeed(); const a = await mySeller(); if ("error" in a) return a.error;
  const id = new URL(req.url).searchParams.get("id") || "";
  const segment = await dbGet("customer_segments", id);
  if (!segment || segment.sellerId !== a.seller.id) return err("Segment not found.", 404);
  await dbPut("customer_segments", id, { ...segment, name: "[archived] " + segment.name, is_dynamic: false, updated_at: new Date().toISOString() });
  await audit(a.user.id, a.user.role, "seller.segment_archived", "customer_segment", id, {});
  return ok({ done: true });
}
