import { dbAll, dbGet, dbPut } from "@/lib/db";
import { ensureSeed, getCart, clearCart, getSettings, couponDiscount, redeemCoupon, subordersFor } from "@/lib/data";
import { audit } from "@/lib/audit";
import { getSessionUser, getGuestId } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { uid, shippingFor } from "@/lib/pricing";

export async function GET(req: Request) {
  await ensureSeed();
  const user = await getSessionUser(); if (!user) return err("Sign in required.", 401);
  const sp = new URL(req.url).searchParams;
  let orders = await dbAll("orders");
  if (user.role === "ADMIN") { /* all */ }
  else if (user.role === "SELLER") {
    const { getSellerForUser } = await import("@/lib/data"); const s = await getSellerForUser(user.id);
    orders = s ? orders.filter((o: any) => o.items.some((i: any) => i.sellerId === s.id)) : [];
  } else orders = orders.filter((o: any) => o.userId === user.id);
  if (sp.get("status")) orders = orders.filter((o: any) => o.status === sp.get("status"));
  orders.sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return ok({ orders });
}
export async function POST(req: Request) {
  await ensureSeed();
  const b = await body(req);
  const user = await getSessionUser();
  const key = user ? "user:" + user.id : "guest:" + await getGuestId();
  const cart = await getCart(key);
  if (!cart.items.length) return err("Your bag is empty.");
  const addr = b.address || {};
  if (!addr.fullName || !addr.line1 || !addr.city) return err("Delivery name, address and city are required.");
  const email = String((user?.email) || b.email || "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return err("A valid email is required for payment and order updates.");
  // Re-price and re-validate every line server-side — never trust client prices.
  const items = [];
  for (const it of cart.items) {
    const p = await dbGet("products", it.productId); if (!p || p.status !== "ACTIVE") return err(`"${it.name}" is no longer available.`, 409);
    const v = (p.variants || []).find((x: any) => x.id === it.variantId); if (!v) return err(`Option for "${it.name}" is unavailable.`, 409);
    if (it.qty > v.stock) return err(`Only ${v.stock} available for "${it.name}".`, 409);
    items.push({ productId: p.id, slug: p.slug, name: p.name, image: p.images?.[0] || "", variantId: v.id, variantLabel: v.label, price: p.price + (v.modifier || 0), qty: it.qty, sellerId: p.sellerId || "" });
  }
  const subtotal = items.reduce((s: number, i: any) => s + i.price * i.qty, 0);
  const couponCode = String(b.couponCode || "").trim().toUpperCase();
  const cd = await couponDiscount(couponCode, subtotal);
  if (cd.error) return err(cd.error);
  const discount = cd.discount || 0;
  const settings = await getSettings();
  const commissionPercent = Number(settings.commissionPercent ?? 10);
  const method = ["standard", "express", "pickup"].includes(b.shippingMethod) ? b.shippingMethod : "standard";
  const shipping = shippingFor(subtotal, method);
  const provider = b.provider === "flutterwave" ? "flutterwave" : "paystack";
  const id = uid("ord");
  const order: any = {
    id, userId: user?.id || ("guest:" + email), userName: user?.name || addr.fullName, email,
    items, subtotal, discount, couponCode: discount ? couponCode : undefined, shipping, total: subtotal - discount + shipping, currency: "NGN", status: "PENDING_PAYMENT",
    suborders: subordersFor(items, commissionPercent), shipments: [],
    shippingMethod: method, address: { fullName: addr.fullName, phone: addr.phone || "", line1: addr.line1, line2: addr.line2 || "", city: addr.city, state: addr.state || "", country: addr.country || "Nigeria" },
    payment: { provider, reference: "RPH-" + id.slice(-10).toUpperCase() + "-" + Date.now().toString(36).toUpperCase(), status: "pending" },
    tracking: "Not shipped yet", timeline: [{ status: "PENDING_PAYMENT", at: new Date().toISOString(), note: "Order created — awaiting payment" }], createdAt: new Date().toISOString(),
  };
  await dbPut("orders", id, order);
  await redeemCoupon(cd.coupon);
  await audit(user?.id || null, user?.role, "order.created", "order", id, { total: order.total, discount, sellers: order.suborders.map((g: any) => g.sellerId) });
  await clearCart(key);
  return ok({ order }, 201);
}
