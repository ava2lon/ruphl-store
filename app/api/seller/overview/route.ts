import { dbAll } from "@/lib/db";
import { ensureSeed, getSellerForUser, getSettings } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { listMovements } from "@/lib/inventory";
import { sellerBalances, maskBankProfile } from "@/lib/finance";
import { dbAll as dbAllPayouts } from "@/lib/db";
import { audit } from "@/lib/audit";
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
  const monthlyRevenue: { month: string; revenue: number; units: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(); d.setMonth(d.getMonth() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    let revenue = 0, units = 0;
    for (const o of paid) if (String(o.createdAt).startsWith(key)) for (const it of o.items.filter((x: any) => x.sellerId === seller.id)) { revenue += it.price * it.qty; units += it.qty; }
    monthlyRevenue.push({ month: key, revenue, units });
  }
  const byStatus: Record<string, number> = {};
  for (const o of orders) byStatus[o.status] = (byStatus[o.status] || 0) + 1;
  const movements = await listMovements({ sellerId: seller.id, limit: 20 });
  const balances = await sellerBalances(seller.id);
  const payouts = (await dbAllPayouts("payouts")).filter((x: any) => x.sellerId === seller.id).sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 20);
  return ok({ seller: { ...seller, payoutBank: maskBankProfile(seller) }, balances, payouts, commissionPercent: comm, stats: { products: products.length, activeProducts: products.filter((p: any) => p.status === "ACTIVE").length, orders: orders.length, grossSales: gross, commission: Math.round(gross * comm / 100), payout: gross - Math.round(gross * comm / 100), lowStock: lowStock.length, byStatus }, products, orders: orders.sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 20), productSales: Object.values(byProduct).sort((a: any, b: any) => b.revenue - a.revenue), lowStock, monthlyRevenue, movements });
}

export async function PATCH(req: Request) {
  const { dbPut } = await import("@/lib/db");
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return err("Seller access required.", 403);
  const seller = await getSellerForUser(user.id); if (!seller) return err("Seller profile not found.", 404);
  const b = await body(req);
  const next = { ...seller, storeName: String(b.storeName || seller.storeName).trim() || seller.storeName, description: String(b.description ?? seller.description ?? "") };
  await dbPut("sellers", seller.id, next);
  await audit(user.id, user.role, "seller.profile_updated", "seller", seller.id, {});
  return ok({ seller: next });
}
