"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, CreditCard, Truck, Store as StoreIcon, Zap, Download, ShieldCheck } from "lucide-react";
import { useStore } from "@/components/StoreContext";
import { formatNGN, shippingFor } from "@/lib/pricing";
import { NIGERIAN_STATES, estimatedDelivery } from "@/lib/shipping";
export default function CheckoutPage() {
  const { cart, subtotal, user, refresh, showToast } = useStore(); const router = useRouter();
  const [addr, setAddr] = useState({ fullName: "", email: "", phone: "", line1: "", line2: "", city: "", state: "", country: "Nigeria" });
  const [method, setMethod] = useState("standard"); const [provider, setProvider] = useState("paystack"); const [coupon, setCoupon] = useState("");
  const [points, setPoints] = useState(""); const [pointsBal, setPointsBal] = useState(0);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false); const [note, setNote] = useState("");
  const [syncedFor, setSyncedFor] = useState("");
  const [idempotencyKey] = useState(() => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `ck_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`));
  if (user && syncedFor !== user.id) {
    setSyncedFor(user.id);
    setAddr(a => ({ ...a, fullName: user.address?.fullName || user.name || a.fullName, email: user.email || a.email, phone: user.address?.phone || user.phone || "", line1: user.address?.line1 || "", line2: user.address?.line2 || "", city: user.address?.city || "", state: user.address?.state || "", country: user.address?.country || "Nigeria" }));
  }
  const hasPhysical = cart.some((i: any) => i.productType === "physical");
  const hasDigital = cart.some((i: any) => i.productType === "digital");
  const shipping = useMemo(() => shippingFor(subtotal, method), [subtotal, method]);
  useEffect(() => { if (user) fetch("/api/loyalty").then(r => r.json()).then(j => setPointsBal(j.loyalty?.points || 0)).catch(() => {}); }, [user?.id]); // eslint-disable-line
  const pointsValue = Math.min(subtotal, Math.max(0, Math.round(Number(points) || 0)));
  const set = (k: string) => (e: any) => setAddr({ ...addr, [k]: e.target.value });
  if (!cart.length && !busy && !note) return <main className="wrap"><div className="empty-state"><h2>Your bag is empty.</h2><p className="muted">Add something you love first.</p><Link href="/store" className="btn" style={{ marginTop: 14 }}>Continue shopping</Link></div></main>;
  async function placeOrder(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setNote("");
    const shippingAddress = hasPhysical ? addr : { fullName: user?.name || "", email: addr.email, phone: "", line1: "", line2: "", city: "", state: "", country: "Nigeria" };
    const r = await fetch("/api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ address: shippingAddress, email: addr.email, shippingMethod: hasPhysical ? method : "none", provider, couponCode: coupon.trim() || undefined, idempotencyKey, pointsToRedeem: Math.max(0, Math.round(Number(points) || 0)) || undefined }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setBusy(false); setError(j.error || "Could not create your order."); return; }
    const orderId = j.order.id;
    const pr = await fetch(`/api/payments/${provider}/initialize`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId }) });
    const pj = await pr.json().catch(() => ({}));
    if (pr.ok && pj.authorization_url) { await refresh(); location.href = pj.authorization_url; return; }
    setBusy(false); setNote(pj.error || `Order ${orderId} saved as pending payment. ${user ? "You can pay later from your account." : "Sign in with the same email to pay later."}`);
    await refresh(); showToast("Order created — payment pending");
  }
  return (
    <main className="wrap-wide" style={{ paddingBottom: 90 }}>
      <div className="page-head"><h1><Lock size={26} style={{ verticalAlign: -3 }} /> Checkout</h1><p>All payments are processed securely by Paystack or Flutterwave. RUPHL never stores card details.</p></div>
      {error && <div className="err" role="alert">{error}</div>}
      {note && <div className="ok-box" role="status">{note} <Link href={user ? "/account" : "/auth/login"} style={{ textDecoration: "underline" }}>View your orders</Link></div>}
      <form onSubmit={placeOrder}>
        <div className="checkout-grid">
          <div>
            {!hasDigital && <div className="cart-type"><span className="chip physical"><Truck size={14} /> Physical goods — shipping required</span></div>}
            {hasDigital && !hasPhysical && <div className="cart-type"><span className="chip digital"><Download size={14} /> Digital goods — instant download after payment</span></div>}
            {hasPhysical && hasDigital && <div className="cart-type"><span className="chip mixed"><Truck size={14} /> <Download size={14} /> Mixed cart — physical + digital</span></div>}
            {hasPhysical && (
              <>
                <h2 style={{ fontSize: 21 }}>Delivery address</h2>
                {!user && <p className="small muted">Checking out as a guest — or <Link href="/auth/login?next=/checkout" className="chevron-link" style={{ fontSize: 13 }}>sign in</Link> for faster checkout and order tracking.</p>}
                <div className="form-2">
                  <div className="field-block"><label>Full name</label><input className="input" required value={addr.fullName} onChange={set("fullName")} autoComplete="name" /></div>
                  <div className="field-block"><label>Email</label><input className="input" required type="email" value={addr.email} onChange={set("email")} autoComplete="email" /></div>
                </div>
                <div className="field-block"><label>Phone</label><input className="input" value={addr.phone} onChange={set("phone")} autoComplete="tel" /></div>
                <div className="form-2">
                  <div className="field-block"><label>Address line 1</label><input className="input" required value={addr.line1} onChange={set("line1")} autoComplete="address-line1" /></div>
                  <div className="field-block"><label>Address line 2</label><input className="input" value={addr.line2} onChange={set("line2")} autoComplete="address-line2" /></div>
                </div>
                <div className="form-2">
                  <div className="field-block"><label>City</label><input className="input" required value={addr.city} onChange={set("city")} autoComplete="address-level2" /></div>
                  <div className="field-block"><label>State</label><select className="input" required value={addr.state} onChange={set("state")}><option value="">Select state…</option>{NIGERIAN_STATES.map(st => <option key={st} value={st}>{st}</option>)}</select></div>
                </div>
                <div className="field-block"><label>Country</label><input className="input" value={addr.country} onChange={set("country")} /></div>
              </>
            )}
            {hasPhysical && (
              <>
                <h2 style={{ fontSize: 21, marginTop: 30 }}>Delivery method</h2>
                {[{ id: "standard", icon: <Truck size={20} />, t: "Standard delivery", d: shippingFor(subtotal, "standard") === 0 ? "Free · 2–4 business days" : `${formatNGN(2500)} · 2–4 business days · Free over ₦100,000` },
                { id: "express", icon: <Zap size={20} />, t: "Express delivery", d: `${formatNGN(6500)} · Next business day (Lagos & Abuja)` },
                { id: "pickup", icon: <StoreIcon size={20} />, t: "Pick up in store", d: "Free · Lagos collection point, ready in 24h" }].map(o => (
                  <button type="button" key={o.id} className={`pay-opt ${method === o.id ? "on" : ""}`} onClick={() => setMethod(o.id)} aria-pressed={method === o.id}>{o.icon}<span><b style={{ display: "block", fontSize: 15 }}>{o.t}</b><span className="muted small">{o.d}</span></span></button>
                ))}
                <p className="small muted" style={{ marginTop: 8 }}>Estimated delivery for {method === "pickup" ? "pickup" : method + " delivery"}: <b>{estimatedDelivery(method).label}</b>.</p>
              </>
            )}
            {!hasPhysical && (
              <div className="panel no-shipping">
                <ShieldCheck size={24} style={{ color: "var(--green)" }} />
                <h3 style={{ margin: "8px 0 4px" }}>No shipping required</h3>
                <p className="muted small">Your digital products will be available for secure download immediately after payment is verified.</p>
              </div>
            )}
            <h2 style={{ fontSize: 21, marginTop: hasPhysical ? 30 : 0 }}>Payment</h2>
            <p className="small muted" style={{ marginTop: -6 }}>You’ll be redirected to your payment provider to complete payment securely. Your order is only confirmed once payment is verified.</p>
            <button type="button" className={`pay-opt ${provider === "paystack" ? "on" : ""}`} onClick={() => setProvider("paystack")} aria-pressed={provider === "paystack"}><CreditCard size={20} /><span><b style={{ display: "block", fontSize: 15 }}>Paystack</b><span className="muted small">Card, bank transfer &amp; USSD (Nigeria)</span></span></button>
            <button type="button" className={`pay-opt ${provider === "flutterwave" ? "on" : ""}`} onClick={() => setProvider("flutterwave")} aria-pressed={provider === "flutterwave"}><CreditCard size={20} /><span><b style={{ display: "block", fontSize: 15 }}>Flutterwave</b><span className="muted small">Card &amp; mobile money (international)</span></span></button>
          </div>
          <aside className="summary">
            <h2 style={{ marginTop: 0, fontSize: 19 }}>Order summary</h2>
            {cart.map((i: any) => <div key={i.productId + i.variantId} className="row-between small" style={{ padding: "7px 0", gap: 10 }}><span>{i.name} <span className="muted">× {i.qty}</span> {i.productType === "digital" && <span className="badge badge-digital" style={{ fontSize: 10, padding: "1px 6px", marginLeft: 6 }}>Digital</span>}</span><span>{formatNGN(i.price * i.qty)}</span></div>)}
            <div className="row-between" style={{ padding: "8px 0" }}><span className="muted">Subtotal</span><span>{formatNGN(subtotal)}</span></div>
            {hasPhysical && <div className="row-between" style={{ padding: "8px 0" }}><span className="muted">Delivery</span><span>{shipping === 0 ? "Free" : formatNGN(shipping)}</span></div>}
            {!hasPhysical && <div className="row-between" style={{ padding: "8px 0" }}><span className="muted">Delivery</span><span className="muted">Free (digital)</span></div>}
            <div className="field-block" style={{ marginTop: 10 }}><label htmlFor="coupon">Coupon code <span className="hint">(optional — validated when your order is placed)</span></label><input id="coupon" className="input" value={coupon} onChange={e => setCoupon(e.target.value)} placeholder="e.g. WELCOME10" autoComplete="off" /></div>
            {user && <div className="field-block" style={{ marginTop: 10 }}><label htmlFor="points">Reward points <span className="hint">(balance: {pointsBal} pts = {formatNGN(pointsBal)} — applied when your order is placed)</span></label><input id="points" className="input" type="number" min="0" max={pointsBal} value={points} onChange={e => setPoints(e.target.value)} placeholder="0" /></div>}
            {pointsValue > 0 && <div className="row-between" style={{ padding: "8px 0" }}><span className="muted">Points</span><span>−{formatNGN(pointsValue)}</span></div>}
            <div className="row-between" style={{ padding: "12px 0", borderTop: "1px solid var(--line)" }}><b>Total</b><b>{formatNGN(Math.max(0, subtotal - pointsValue) + (hasPhysical ? shipping : 0))}</b></div>
            <button className="btn" style={{ width: "100%", padding: "15px 22px", fontSize: 16 }} disabled={busy}>{busy ? "Processing…" : `Pay ${formatNGN(Math.max(0, subtotal - pointsValue) + (hasPhysical ? shipping : 0))}`}</button>
            <p className="tiny muted" style={{ marginTop: 12, lineHeight: 1.6 }}>By placing this order you agree to RUPHL’s terms. If the payment provider is not yet configured on this deployment, your order will be saved as <b>pending payment</b> — no charge is made.</p>
          </aside>
        </div>
      </form>
    </main>
  );
}
