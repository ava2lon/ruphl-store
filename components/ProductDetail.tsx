"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Truck, Store as StoreIcon, RotateCcw, ShieldCheck, Star } from "lucide-react";
import { useStore } from "./StoreContext";
import { formatNGN, shippingFor } from "@/lib/pricing";
import ProductCard, { Stars } from "./ProductCard";

export default function ProductDetail({ p, reviews, related, categoryName }: { p: any; reviews: any[]; related: any[]; categoryName?: string }) {
  const { addToBag, user, showToast, toggleWish, wishlist } = useStore();
  const router = useRouter();
  const variants = p.variants || [];
  const firstIn = variants.find((v: any) => v.stock > 0) || variants[0];
  const [variant, setVariant] = useState<any>(firstIn);
  const [qty, setQty] = useState(1); const [imgIdx, setImgIdx] = useState(0);
  const [rating, setRating] = useState(5); const [comment, setComment] = useState(""); const [posting, setPosting] = useState(false);
  const price = variant ? p.price + (variant.modifier || 0) : p.price;
  const colors = useMemo(() => { const m = new Map(); variants.forEach((v: any) => { if (!m.has(v.colorName)) m.set(v.colorName, v); }); return [...m.values()]; }, [variants]);
  const ship = shippingFor(price * qty);
  async function submitReview() {
    if (!comment.trim()) { showToast("Write a few words about the product"); return; }
    setPosting(true);
    const r = await fetch("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId: p.id, rating, comment }) });
    const j = await r.json().catch(() => ({})); setPosting(false);
    if (!r.ok) { showToast(j.error || "Could not post review"); return; }
    setComment(""); showToast("Thanks — review posted"); router.refresh();
  }
  return (
    <div className="wrap-wide">
      <div className="detail-grid">
        <div>
          <div className="gallery-main"><img src={p.images?.[imgIdx] || p.images?.[0]} alt={p.name} key={imgIdx} /></div>
          {p.images?.length > 1 && <div className="thumbs">{p.images.map((im: string, i: number) => <button key={i} className={i === imgIdx ? "on" : ""} onClick={() => setImgIdx(i)} aria-label={`View image ${i + 1}`}><img src={im.replace("w=1200", "w=300")} alt="" loading="lazy" /></button>)}</div>}
          {p.specs?.length > 0 && (<><h2 style={{ fontSize: 24, marginTop: 40 }}>Tech Specs</h2><table className="spec-table"><tbody>{p.specs.map((s: any, i: number) => <tr key={i}><td>{s.k}</td><td>{s.v}</td></tr>)}</tbody></table></>)}
        </div>
        <div className="detail-copy">
          <p className="eyebrow" style={{ color: "#b64400", fontWeight: 700, fontSize: 13, margin: "0 0 8px" }}>{p.isNew ? "New" : p.compareAt ? "Limited offer" : ""}</p>
          <h1>{p.name}</h1>
          <p className="tagline">{p.tagline}</p>
          <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 8 }}><Stars rating={p.rating} count={p.reviewsCount} /><span className="tiny muted">Sold by {p.sellerName}</span></div>
          <p style={{ margin: "10px 0 2px" }}>{p.compareAt && variant?.modifier === 0 && <span style={{ color: "var(--faint)", textDecoration: "line-through", marginRight: 8 }}>{formatNGN(p.compareAt + (variant?.modifier || 0))}</span>}<span style={{ fontSize: 26, fontWeight: 700 }}>{formatNGN(price)}</span></p>
          <p className="muted small" style={{ marginTop: 0 }}>or {formatNGN(Math.round(price / 12))}/mo. for 12 mo. · {variant?.sku}</p>

          {colors.length > 1 && (<><p className="opt-label">Finish — <span>{variant?.colorName}</span></p>
            <div className="color-row" role="radiogroup" aria-label="Colour">{colors.map((v: any) => <button key={v.id} className={`swatch ${variant?.colorName === v.colorName ? "on" : ""}`} onClick={() => setVariant(v)} aria-label={v.colorName} title={v.colorName}><i style={{ background: v.hex }} /></button>)}</div></>)}

          {variants.length > 1 && (<><p className="opt-label">Configuration</p>
            <div className="variant-grid">{variants.map((v: any) => (
              <button key={v.id} className={`variant ${variant?.id === v.id ? "on" : ""}`} disabled={v.stock === 0} onClick={() => { setVariant(v); setQty(q => Math.min(q, Math.max(1, v.stock))); }} aria-pressed={variant?.id === v.id}>
                <b>{v.label}</b><span>{v.stock > 0 ? `${v.stock} available` : "Out of stock"}</span><span className="vprice">{v.modifier ? (v.modifier > 0 ? "+" : "−") + formatNGN(Math.abs(v.modifier)).replace("NGN", "").trim() : ""} {v.modifier ? formatNGN(p.price + v.modifier) : formatNGN(p.price)}</span>
              </button>))}</div></>)}

          <p className="opt-label" style={{ marginBottom: 10 }}>Quantity</p>
          <div className="qty"><button aria-label="Decrease quantity" onClick={() => setQty(Math.max(1, qty - 1))}>−</button><b>{qty}</b><button aria-label="Increase quantity" onClick={() => setQty(Math.min(variant?.stock || 1, qty + 1))}>+</button></div>
          {variant && <p className="small" style={{ marginTop: 10, color: variant.stock > 0 ? "var(--green)" : "var(--red)", fontWeight: 600 }}>{variant.stock > 0 ? (variant.stock <= 3 ? `Low stock — only ${variant.stock} left` : "In stock, ready to ship") : "Out of stock for this option"}</p>}

          <div style={{ display: "flex", flexDirection: "column", gap: 11, marginTop: 22 }}>
            <button className="btn" disabled={!variant || variant.stock === 0} onClick={() => addToBag(p.id, variant?.id, qty, true)} style={{ padding: "15px 22px", fontSize: 16 }}>Add to Bag</button>
            <button className="btn btn-dark" disabled={!variant || variant.stock === 0} onClick={async () => { if (await addToBag(p.id, variant?.id, qty, false)) location.href = "/checkout"; }} style={{ padding: "15px 22px", fontSize: 16 }}>Buy Now</button>
            <button className="btn btn-outline" onClick={() => toggleWish(p.id)}>{wishlist.includes(p.id) ? "Saved to Wishlist" : "Add to Wishlist"}</button>
          </div>

          <div className="info-card" style={{ marginTop: 26 }}>
            <p style={{ display: "flex", gap: 10, margin: "0 0 8px" }}><Truck size={18} style={{ flexShrink: 0 }} /><span><b>Free delivery</b> on this item{ship === 0 ? " — applied" : ` when your bag reaches ${formatNGN(100000)}`}. Standard delivery in 2–4 business days after payment is verified.</span></p>
            <p style={{ display: "flex", gap: 10, margin: "0 0 8px" }}><StoreIcon size={18} style={{ flexShrink: 0 }} /><span>Pickup available in Lagos — choose at checkout.</span></p>
            <p style={{ display: "flex", gap: 10, margin: "0 0 8px" }}><RotateCcw size={18} style={{ flexShrink: 0 }} /><span>7-day returns on eligible items in original condition.</span></p>
            <p style={{ display: "flex", gap: 10, margin: 0 }}><ShieldCheck size={18} style={{ flexShrink: 0 }} /><span>Sold by <b>{p.sellerName}</b> · Secure payment by Paystack or Flutterwave.</span></p>
          </div>
          {p.description && <><h2 style={{ fontSize: 24, marginTop: 34 }}>About {p.name}</h2><p style={{ color: "var(--muted)", lineHeight: 1.65, fontSize: 16 }}>{p.description}</p></>}
        </div>
      </div>

      <section style={{ paddingBottom: 70, maxWidth: 760 }}>
        <h2 style={{ fontSize: 28, marginBottom: 4 }}>Reviews</h2>
        <p style={{ marginBottom: 8 }}><Stars rating={p.rating} count={p.reviewsCount} /> <span className="muted small">based on {p.reviewsCount} review{p.reviewsCount === 1 ? "" : "s"}</span></p>
        {reviews.length === 0 ? <p className="muted">No reviews yet. Be the first to share your experience.</p> : reviews.map((r: any) => (
          <div className="review" key={r.id}><div className="review-head"><span className="avatar">{(r.name || "R")[0]}</span><b style={{ color: "var(--ink)" }}>{r.name}</b><Stars rating={r.rating} /><span>{new Date(r.createdAt).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}</span></div><p>{r.comment}</p></div>
        ))}
        <div className="panel" style={{ marginTop: 26 }}>
          <h3 style={{ marginTop: 0 }}>Write a review</h3>
          {user ? (<>
            <div style={{ display: "flex", gap: 4, marginBottom: 14 }} role="radiogroup" aria-label="Your rating">{[1, 2, 3, 4, 5].map(n => <button key={n} onClick={() => setRating(n)} aria-label={`${n} star${n > 1 ? "s" : ""}`} style={{ border: 0, background: "none", padding: 2 }}><Star size={26} color="#f5a623" fill={n <= rating ? "#f5a623" : "none"} /></button>)}</div>
            <textarea className="input" rows={3} placeholder="What did you think of this product?" value={comment} onChange={e => setComment(e.target.value)} aria-label="Your review" />
            <button className="btn" style={{ marginTop: 14 }} disabled={posting} onClick={submitReview}>{posting ? "Posting…" : "Post review"}</button>
          </>) : <p className="small"><Link href={"/auth/login?next=" + encodeURIComponent(`/store/${p.slug}`)} className="chevron-link" style={{ fontSize: 14 }}>Sign in to write a review</Link></p>}
        </div>
      </section>

      {related.length > 0 && (
        <section style={{ paddingBottom: 80 }}>
          <h2 style={{ fontSize: 28 }}>You may also like{categoryName ? ` — ${categoryName}` : ""}</h2>
          <div className="grid-products" style={{ marginTop: 22 }}>{related.slice(0, 3).map((r: any) => <ProductCard key={r.id} p={r} />)}</div>
        </section>
      )}
    </div>
  );
}
