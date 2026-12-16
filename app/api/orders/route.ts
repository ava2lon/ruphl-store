import { dbAll, dbGet, dbPut } from "@/lib/db";
import { ensureSeed, getCart, clearCart, getSettings, couponDiscount, redeemCoupon } from "@/lib/data";
import { audit } from "@/lib/audit";
import { getSessionUser, getGuestId } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { uid } from "@/lib/pricing";
import { buildSuborders } from "@/lib/finance";
import { shippingFeeFor, estimatedDelivery } from "@/lib/shipping";
import { notifyOrderEvent } from "@/lib/notify";
import { loyaltyConfig, getLoyaltyProfile, spendForOrder, pointsDiscountFor } from "@/lib/loyalty";
import { recordEvent } from "@/lib/discovery";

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
  // Idempotency: a retried checkout with the same key returns the original order.
  const idemKey = String(b.idempotencyKey || "").slice(0, 80);
  if (idemKey) {
    const ownerGuess = user?.id || ("guest:" + String(b.email || "").trim().toLowerCase());
    const existing = (await dbAll("orders")).find((o: any) => o.idempotencyKey === idemKey && o.userId === ownerGuess);
    if (existing) return ok({ order: existing, duplicate: true });
  }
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
    items.push({ productId: p.id, slug: p.slug, name: p.name, image: p.images?.[0] || "", variantId: v.id, variantLabel: v.label, price: p.price + (v.modifier || 0), qty: it.qty, sellerId: p.sellerId || "", category: p.category || "" });
  }
  const subtotal = items.reduce((s: number, i: any) => s + i.price * i.qty, 0);
  const couponCode = String(b.couponCode || "").trim().toUpperCase();
  const cd = await couponDiscount(couponCode, subtotal, { items, userId: user?.id });
  if (cd.error) return err(cd.error);
  const discount = cd.discount || 0;
  // Loyalty redemption: validated server-side against the ledger balance.
  const settings0 = await getSettings();
  const lcfg = loyaltyConfig(settings0);
  let pointsToRedeem = 0, pointsDiscount = 0;
  if (b.pointsToRedeem && user?.id) {
    pointsToRedeem = Math.max(0, Math.round(Number(b.pointsToRedeem) || 0));
    if (pointsToRedeem > 0) {
      const profile = await getLoyaltyProfile(user.id, settings0);
      if (!profile || profile.points < pointsToRedeem) return err("Not enough reward points for this redemption.");
      pointsDiscount = pointsDiscountFor(pointsToRedeem, lcfg, Math.max(0, subtotal - discount));
      if (pointsDiscount <= 0) { pointsToRedeem = 0; }
    }
  }
  const settings = await getSettings();
  const method = ["standard", "express", "pickup"].includes(b.shippingMethod) ? b.shippingMethod : "standard";
  const { fee: shipping, freeShipping } = shippingFeeFor(subtotal - discount - pointsDiscount, method, addr.state ? String(addr.state) : undefined, settings);
  const estimate = estimatedDelivery(method);
  const provider = b.provider === "flutterwave" ? "flutterwave" : "paystack";
  const id = uid("ord");
  const order: any = {
    id, userId: user?.id || ("guest:" + email), userName: user?.name || addr.fullName, email,
    items, subtotal, discount, couponCode: discount ? couponCode : undefined, pointsDiscount, loyaltyPointsSpent: pointsToRedeem, shipping, total: subtotal - discount - pointsDiscount + shipping, currency: "NGN", status: "PENDING_PAYMENT",
    suborders: buildSuborders(items, settings), shipments: [], idempotencyKey: idemKey || undefined, refundedTotal: 0,
    shippingBreakdown: { method, fee: shipping, freeShipping, estimatedFrom: estimate.from, estimatedTo: estimate.to, estimateLabel: estimate.label },
    shippingMethod: method, address: { fullName: addr.fullName, phone: addr.phone || "", line1: addr.line1, line2: addr.line2 || "", city: addr.city, state: addr.state || "", country: addr.country || "Nigeria" },
    payment: { provider, reference: "RPH-" + id.slice(-10).toUpperCase() + "-" + Date.now().toString(36).toUpperCase(), status: "pending" },
    tracking: "Not shipped yet", timeline: [{ status: "PENDING_PAYMENT", at: new Date().toISOString(), note: "Order created — awaiting payment" }], createdAt: new Date().toISOString(),
  };
  await dbPut("orders", id, order);
  await redeemCoupon(cd.coupon);
  if (pointsToRedeem > 0 && user) await spendForOrder(user.id, pointsToRedeem, id, settings);
  await recordEvent({ type: "checkout_start", userId: user?.id || "", sessionId: "" }).catch(() => {});
  await audit(user?.id || null, user?.role, "order.created", "order", id, { total: order.total, discount, sellers: order.suborders.map((g: any) => g.sellerId) });
  await notifyOrderEvent(order, "order_confirmation", `Order ${id.slice(0, 12)}… created — awaiting payment`, `Order ${id} totals NGN ${order.total.toLocaleString("en-NG")}${discount ? ` (including your NGN ${discount.toLocaleString("en-NG")} coupon discount)` : ""}. Complete payment to confirm; sellers are notified as soon as payment is verified.`, { emailBuyer: true, notifySellers: true });
  await clearCart(key);
  return ok({ order }, 201);
}
