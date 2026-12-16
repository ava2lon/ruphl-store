import { dbAll } from "@/lib/db";
import { ensureSeed, getSellerForUser } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err } from "@/lib/api";
import { sellerBalances } from "@/lib/finance";

const esc = (v: any) => `"${String(v ?? "").replaceAll('"', '""')}"`;

export async function GET(req: Request) {
  await ensureSeed();
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return err("Seller access required.", 403);
  const seller = await getSellerForUser(user.id);
  if (!seller) return err("Seller profile not found.", 404);
  const kind = new URL(req.url).searchParams.get("kind") || "orders";
  let csv = "", name = "ruphl-seller-export.csv";
  if (kind === "products") {
    const products = (await dbAll("products")).filter((p: any) => p.sellerId === seller.id);
    const reviews = await dbAll("reviews");
    const rows: any[][] = [["Product", "Brand", "Category", "Price NGN", "Status", "Units in stock", "Reviews", "Avg rating"]];
    for (const p of products) {
      const rs = reviews.filter((r: any) => r.productId === p.id && r.status !== "hidden" && r.status !== "pending");
      const avg = rs.length ? (rs.reduce((s: number, r: any) => s + r.rating, 0) / rs.length).toFixed(1) : "";
      rows.push([p.name, p.brand, p.category, p.price, p.status, (p.variants || []).reduce((s: number, v: any) => s + (v.stock || 0), 0), rs.length, avg]);
    }
    csv = rows.map(r => r.map(esc).join(",")).join("\n"); name = "ruphl-products.csv";
  } else {
    const orders = (await dbAll("orders")).filter((o: any) => (o.items || []).some((i: any) => i.sellerId === seller.id));
    const rows: any[][] = [["Order", "Date", "Buyer", "Items (yours)", "Your subtotal NGN", "Status"]];
    for (const o of orders.sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt)))) {
      const mine = o.items.filter((i: any) => i.sellerId === seller.id);
      rows.push([o.id, o.createdAt, o.userName || o.email, mine.map((i: any) => `${i.name} x${i.qty}`).join("; "), mine.reduce((s: number, i: any) => s + i.price * i.qty, 0), o.status]);
    }
    const b = await sellerBalances(seller.id);
    rows.push([], ["Available balance NGN", b.availableBalance], ["Pending balance NGN", b.pendingBalance], ["Paid out NGN", b.paidOut]);
    csv = rows.map(r => r.map(esc).join(",")).join("\n"); name = "ruphl-orders.csv";
  }
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"` } });
}
