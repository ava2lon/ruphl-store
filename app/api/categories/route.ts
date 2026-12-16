import { getCategories, getAllCategories } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { dbPut } from "@/lib/db";
import { err, ok, body } from "@/lib/api";
import { uid, slugify } from "@/lib/pricing";
export async function GET() { return ok({ categories: await getCategories() }); }
export async function POST(req: Request) {
  const user = await getSessionUser(); if (!user || user.role !== "ADMIN") return err("Admin only.", 403);
  const b = await body(req); const name = String(b.name || "").trim(); if (!name) return err("Name required.");
  const c = { id: uid("c"), slug: slugify(name) + "-" + uid("").slice(0, 4), name, tagline: String(b.tagline || ""), image: String(b.image || "https://images.unsplash.com/photo-1441986300917-64674bd600d8?q=80&w=900&auto=format&fit=crop"), active: true };
  await dbPut("categories", c.id, c); return ok({ category: c }, 201);
}
export async function PATCH(req: Request) {
  const user = await getSessionUser(); if (!user || user.role !== "ADMIN") return err("Admin only.", 403);
  const b = await body(req); const all = await getAllCategories(); const c = all.find((x: any) => x.id === b.id); if (!c) return err("Category not found.", 404);
  const next = { ...c, ...b }; await dbPut("categories", c.id, next); return ok({ category: next });
}
