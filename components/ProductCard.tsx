"use client";
import Link from "next/link";
import { Heart, Truck, Download } from "lucide-react";
import { useStore } from "./StoreContext";
import { formatNGN } from "@/lib/pricing";
export function Stars({ rating, count }: { rating?: number; count?: number }) {
  const r = Math.round((rating || 0) * 2) / 2;
  return <span className="stars" aria-label={`Rated ${rating || 0} out of 5`}>{"★".repeat(Math.floor(r))}{r % 1 ? "½" : ""}<span className="n" style={{ marginLeft: 6 }}>{rating ? `${rating} (${count})` : "New"}</span></span>;
}
const sized = (url: string, w: number) => (url || "").replace("w=1200", `w=${w}`);
export default function ProductCard({ p }: { p: any }) {
  const { addToBag, wishlist, toggleWish } = useStore();
  const saved = wishlist.includes(p.id);
  const from = p.fromPrice ?? p.price;
  const discount = p.compareAt ? Math.round((1 - p.price / p.compareAt) * 100) : 0;
  const inStock = (p.totalStock ?? p.variants?.reduce((s: number, v: any) => s + v.stock, 0) ?? 0) > 0;
  const isDigital = p.productType === "digital";
  return (
    <article className="p-card">
      <div className="imgwrap">
        <Link href={`/store/${p.slug}`} aria-label={p.name}><img src={sized(p.images?.[0], 800)} alt={p.name} loading="lazy" decoding="async" /></Link>
        {discount > 0 && <span className="badge badge-sale">Save {formatNGN(p.compareAt - p.price)}</span>}
        {p.activePromotion && <span className="badge badge-promo">Promo{' '}{p.activePromotion.discountType === "percent" ? p.activePromotion.value + '%' : ''}</span>}
        {isDigital && <span className="badge badge-digital"><Download size={11} /> Digital</span>}
        {!isDigital && <span className="badge badge-physical"><Truck size={11} /> Shipped</span>}
        <button className={`wish-btn ${saved ? "active" : ""}`} aria-label={saved ? "Remove from wishlist" : "Save to wishlist"} onClick={() => toggleWish(p.id)}><Heart size={17} fill={saved ? "currentColor" : "none"} /></button>
      </div>
      <div className="p-info">
        {p.isNew && <p className="new-label">New</p>}
        <h3><Link href={`/store/${p.slug}`}>{p.name}</Link></h3>
        <p className="tagline p-tagline">{p.tagline}</p>
        <div style={{ margin: "2px 0 4px" }}><Stars rating={p.rating} count={p.reviewsCount} /></div>
        {p.variants?.length > 1 && <div className="dots">{p.variants.slice(0, 5).map((v: any) => <i key={v.id} style={{ background: v.hex }} title={v.colorName} />)}</div>}
        <div className="price-row">
          <div>
            <p style={{ margin: 0 }}>{p.compareAt && <span className="was" style={{ display: "block", marginBottom: 1 }}>{formatNGN(p.compareAt)}</span>}<span className="now">{formatNGN(from)}</span></p>
            <p className="per" style={{ margin: "2px 0 0" }}>or {formatNGN(Math.round(from / 12))}/mo. for 12 mo.</p>
          </div>
          <button className="buy-pill" disabled={!inStock} aria-label={inStock ? `Add ${p.name} to bag` : `${p.name} out of stock`} onClick={() => addToBag(p.id)}>{inStock ? "Buy" : "Sold out"}</button>
        </div>
        <p className="tiny muted" style={{ marginTop: 4 }}>{isDigital ? "Secure download after payment" : "Ships to your address"}</p>
      </div>
    </article>
  );
}
