"use client";
import Link from "next/link";
import { X, ArrowRight, ShoppingBag } from "lucide-react";
import { useStore } from "./StoreContext";
import { formatNGN, shippingFor, FREE_SHIPPING_THRESHOLD } from "@/lib/pricing";
export default function CartDrawer() {
  const { cartOpen, setCartOpen, cart, subtotal, updateQty, removeItem, cartCount } = useStore();
  if (!cartOpen) return null;
  const shipping = shippingFor(subtotal);
  return (
    <div className="backdrop" onClick={() => setCartOpen(false)} role="dialog" aria-modal="true" aria-label="Shopping bag">
      <aside className="drawer" onClick={e => e.stopPropagation()}>
        <div className="drawer-head"><div><h2>Your Bag</h2><p className="muted small" style={{ margin: "5px 0 0" }}>{cartCount ? `${cartCount} item${cartCount > 1 ? "s" : ""} · Free delivery over ₦100,000` : "Your bag is empty."}</p></div><button className="icon-btn" aria-label="Close bag" onClick={() => setCartOpen(false)}><X /></button></div>
        {cart.length === 0 ? (
          <div className="empty-state" style={{ flex: 1 }}><ShoppingBag size={40} color="#86868b" /><h2>Your bag is empty.</h2><p className="muted">Beautiful things are waiting.</p><Link href="/store" className="btn" onClick={() => setCartOpen(false)} style={{ marginTop: 14 }}>Start shopping</Link></div>
        ) : <>
          <div className="drawer-items">
            {cart.map((i: any) => (
              <div className="cart-row" key={i.productId + i.variantId}>
                <Link href={`/store/${i.slug}`} onClick={() => setCartOpen(false)}><img src={i.image} alt="" /></Link>
                <div style={{ flex: 1 }}>
                  <h4>{i.name}</h4><p>{i.variantLabel}</p>
                  <div className="row-between" style={{ fontSize: 13 }}>
                    <span className="mini-qty"><button aria-label="Decrease quantity" onClick={() => updateQty(i.productId, i.variantId, i.qty - 1)}>−</button><b>{i.qty}</b><button aria-label="Increase quantity" onClick={() => updateQty(i.productId, i.variantId, i.qty + 1)}>+</button></span>
                    <b>{formatNGN(i.price * i.qty)}</b>
                  </div>
                  <button onClick={() => removeItem(i.productId, i.variantId)} style={{ border: 0, background: "none", color: "var(--blue)", fontSize: 12, padding: "8px 0 0" }}>Remove</button>
                </div>
              </div>
            ))}
          </div>
          <div className="drawer-foot">
            {subtotal < FREE_SHIPPING_THRESHOLD
              ? <p className="small" style={{ margin: 0 }}>You’re <b>{formatNGN(FREE_SHIPPING_THRESHOLD - subtotal)}</b> away from free standard delivery.</p>
              : <p className="small" style={{ margin: 0, color: "var(--green)", fontWeight: 600 }}>You’ve unlocked free standard delivery.</p>}
            <div className="ship-track" aria-hidden="true"><div className="ship-fill" style={{ width: `${Math.min(100, Math.round(subtotal / FREE_SHIPPING_THRESHOLD * 100))}%` }} /></div>
            <div className="row-between" style={{ marginTop: 8 }}><span className="muted">Subtotal</span><b>{formatNGN(subtotal)}</b></div>
            <div className="row-between" style={{ marginTop: 6 }}><span className="muted">Delivery</span><span>{shipping === 0 ? "Free" : formatNGN(shipping)}</span></div>
            <p className="tiny muted" style={{ margin: "12px 0 16px", lineHeight: 1.5 }}>Taxes calculated at checkout. Secure payment by Paystack or Flutterwave.</p>
            <Link href="/checkout" className="btn" style={{ width: "100%" }} onClick={() => setCartOpen(false)}>Check Out <ArrowRight size={16} /></Link>
            <Link href="/bag" className="btn btn-outline" style={{ width: "100%", marginTop: 9 }} onClick={() => setCartOpen(false)}>Review Bag</Link>
          </div>
        </>}
      </aside>
    </div>
  );
}
