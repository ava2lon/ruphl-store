import { dbAll } from "@/lib/db";
import { ensureSeed, getSellerForUser, getSettings } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok } from "@/lib/api";
export async function GET() {
  await ensureSeed(); const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return err("Seller access required.", 403);
  const seller = await getSellerForUser(user.id); if (!seller) return err("Seller profile not found.", 404);
  const settings = await getSettings(); const comm = Number(settings.commissionPercent ?? 10);
  const products = (await dbAll("products")).filter((p: any) => p.sellerId === seller.id);
  const allOrders = await dbAll("orders");
  const orders = allOrders.filter((o: any) => o.items.some((i: any) => i.sellerId === seller.id));
  const paid = orders.filter((o: any) => ["PROCESSING", "SHIPPED", "DELIVERED", "PAID"].includes(o.status));
  let gross = 0; const byProduct: Record<string, any> = {};
  for (const o of paid) for (const i of o.items.filter((x: any) => x.sellerId === seller.id)) {
    gross += i.price * i.qty;
    byProduct[i.productId] = byProduct[i.productId] || { productId: i.productId, name: i.name, units: 0, revenue: 0 };
    byProduct[i.productId].units += i.qty; byProduct[i.productId].revenue += i.price * i.qty;
  }
  const lowStock = products.flatMap((p: any) => (p.variants || []).filter((v: any) => v.stock <= 3).map((v: any) => ({ productId: p.id, slug: p.slug, name: p.name, variantLabel: v.label, stock: v.stock })));
  return ok({ seller, commissionPercent: comm, stats: { products: products.length, activeProducts: products.filter((p: any) => p.status === "ACTIVE").length, orders: orders.length, grossSales: gross, commission: Math.round(gross * comm / 100), payout: gross - Math.round(gross * comm / 100), lowStock: lowStock.length }, products, orders: orders.sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 20), productSales: Object.values(byProduct).sort((a: any, b: any) => b.revenue - a.revenue), lowStock });
}

export async function PATCH(req: Request) {
  const { dbPut } = await import("@/lib/db");
  const { body } = await import("@/lib/api");
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return err("Seller access required.", 403);
  const seller = await getSellerForUser(user.id); if (!seller) return err("Seller profile not found.", 404);
  const b = await body(req);
  const next = { ...seller, storeName: String(b.storeName || seller.storeName).trim() || seller.storeName, description: String(b.description ?? seller.description ?? "") };
  await dbPut("sellers", seller.id, next);
  return ok({ seller: next });
}
