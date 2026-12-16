"use client";
import Link from "next/link";
import { ShoppingBag, ArrowRight, Trash2 } from "lucide-react";
import { useStore } from "@/components/StoreContext";
import { formatNGN, shippingFor, FREE_SHIPPING_THRESHOLD } from "@/lib/pricing";
export default function BagPage() {
  const { cart, subtotal, updateQty, removeItem, cartCount } = useStore();
  const shipping = shippingFor(subtotal);
  if (!cart.length) return <main className="wrap"><div className="empty-state"><ShoppingBag size={44} color="#86868b" /><h2>Your bag is empty.</h2><p className="muted">When you add products, they’ll show up here.</p><Link href="/store" className="btn" style={{ marginTop: 16 }}>Start shopping</Link></div></main>;
  return (
    <main className="wrap-wide" style={{ paddingBottom: 90 }}>
      <div className="page-head"><h1>Review your bag</h1><p>{cartCount} item{cartCount > 1 ? "s" : ""} · {subtotal >= FREE_SHIPPING_THRESHOLD ? "You’ve earned free standard delivery." : `Add ${formatNGN(FREE_SHIPPING_THRESHOLD - subtotal)} more for free standard delivery.`}</p></div>
      <div className="checkout-grid">
        <div>
          {cart.map((i: any) => (
            <div key={i.productId + i.variantId} className="cart-row" style={{ alignItems: "center" }}>
              <Link href={`/store/${i.slug}`}><img src={i.image} alt="" style={{ width: 96, height: 96 }} /></Link>
              <div style={{ flex: 1 }}><h4 style={{ fontSize: 16 }}>{i.name}</h4><p>{i.variantLabel} · {formatNGN(i.price)} each</p>
                <span className="mini-qty"><button aria-label="Decrease quantity" onClick={() => updateQty(i.productId, i.variantId, i.qty - 1)}>−</button><b>{i.qty}</b><button aria-label="Increase quantity" onClick={() => updateQty(i.productId, i.variantId, i.qty + 1)}>+</button></span></div>
              <div style={{ textAlign: "right" }}><b>{formatNGN(i.price * i.qty)}</b><br /><button onClick={() => removeItem(i.productId, i.variantId)} style={{ border: 0, background: "none", color: "var(--blue)", fontSize: 13, marginTop: 8, display: "inline-flex", gap: 5, alignItems: "center" }}><Trash2 size={14} /> Remove</button></div>
            </div>
          ))}
          <Link href="/store" className="chevron-link" style={{ marginTop: 18 }}>Continue shopping</Link>
        </div>
        <aside className="summary">
          <h2 style={{ marginTop: 0, fontSize: 21 }}>Order Summary</h2>
          <div className="row-between" style={{ padding: "7px 0" }}><span className="muted">Subtotal</span><span>{formatNGN(subtotal)}</span></div>
          <div className="row-between" style={{ padding: "7px 0" }}><span className="muted">Delivery (est. standard)</span><span>{shipping === 0 ? "Free" : formatNGN(shipping)}</span></div>
          <div className="row-between" style={{ padding: "12px 0", borderTop: "1px solid var(--line)", marginTop: 8 }}><b>Estimated total</b><b>{formatNGN(subtotal + shipping)}</b></div>
          <Link href="/checkout" className="btn" style={{ width: "100%", marginTop: 12 }}>Check Out <ArrowRight size={16} /></Link>
          <p className="tiny muted" style={{ marginTop: 14, lineHeight: 1.55 }}>Secure payment with Paystack or Flutterwave. Shipping method and final total confirmed at checkout.</p>
        </aside>
      </div>
    </main>
  );
}
