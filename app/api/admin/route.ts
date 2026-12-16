import { dbAll, dbGet, dbPut, dbDelete } from "@/lib/db";
import { ensureSeed, getSettings } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
async function adminOnly() { const u = await getSessionUser(); return u?.role === "ADMIN" ? u : null; }
export async function GET() {
  await ensureSeed(); const u = await adminOnly(); if (!u) return err("Admin access required.", 403);
  const [users, sellers, products, orders, reviews, categories, settings] = await Promise.all([dbAll("users"), dbAll("sellers"), dbAll("products"), dbAll("orders"), dbAll("reviews"), dbAll("categories"), getSettings()]);
  const paid = orders.filter((o: any) => ["PROCESSING", "SHIPPED", "DELIVERED", "PAID"].includes(o.status));
  const gross = paid.reduce((s: number, o: any) => s + o.total, 0);
  return ok({
    stats: { users: users.length, sellers: sellers.length, pendingSellers: sellers.filter((s: any) => s.status === "PENDING").length, products: products.length, pendingProducts: products.filter((p: any) => p.status === "PENDING_REVIEW").length, orders: orders.length, gross, commissionEarned: Math.round(gross * Number(settings.commissionPercent || 10) / 100), reviews: reviews.length },
    users: users.map((x: any) => ({ id: x.id, name: x.name, email: x.email, role: x.role, createdAt: x.createdAt })),
    sellers, products, orders: orders.sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt))), categories, settings,
  });
}
export async function POST(req: Request) {
  await ensureSeed(); const u = await adminOnly(); if (!u) return err("Admin access required.", 403);
  const b = await body(req); const action = String(b.action || "");
  if (action === "approve-seller" || action === "reject-seller") {
    const s = await dbGet("sellers", String(b.id)); if (!s) return err("Seller not found.", 404);
    await dbPut("sellers", s.id, { ...s, status: action === "approve-seller" ? "APPROVED" : "REJECTED" }); return ok({ done: true });
  }
  if (action === "set-product-status") {
    const p = await dbGet("products", String(b.id)); if (!p) return err("Product not found.", 404);
    await dbPut("products", p.id, { ...p, status: String(b.status || "ACTIVE") }); return ok({ done: true });
  }
  if (action === "delete-product") { await dbDelete("products", String(b.id)); return ok({ done: true }); }
  if (action === "set-role") {
    if (b.id === u.id) return err("You cannot change your own role.");
    const usr = await dbGet("users", String(b.id)); if (!usr) return err("User not found.", 404);
    if (!["BUYER", "SELLER", "ADMIN"].includes(b.role)) return err("Invalid role.");
    await dbPut("users", usr.id, { ...usr, role: b.role }); return ok({ done: true });
  }
  if (action === "delete-user") {
    if (b.id === u.id) return err("You cannot delete your own account.");
    await dbDelete("users", String(b.id)); return ok({ done: true });
  }
  if (action === "set-commission") {
    const pct = Math.min(90, Math.max(0, Number(b.commissionPercent || 0)));
    const s = await getSettings(); await dbPut("settings", "main", { ...s, commissionPercent: pct }); return ok({ done: true, commissionPercent: pct });
  }
  return err("Unknown action.");
}
