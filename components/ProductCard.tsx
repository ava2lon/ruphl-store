"use client";
import Link from "next/link";
import { Heart, ShoppingBag } from "lucide-react";
import { useStore } from "./StoreContext";
import { formatNGN } from "@/lib/pricing";
export function Stars({ rating, count }: { rating?: number; count?: number }) {
  const r = Math.round((rating || 0) * 2) / 2;
  return <span className="stars" aria-label={`Rated ${rating || 0} out of 5`}>{"★".repeat(Math.floor(r))}{r % 1 ? "½" : ""}<span className="n" style={{ marginLeft: 6 }}>{rating ? `${rating} (${count})` : "New"}</span></span>;
}
export default function ProductCard({ p }: { p: any }) {
  const { addToBag, wishlist, toggleWish } = useStore();
  const saved = wishlist.includes(p.id);
  const from = p.fromPrice ?? p.price;
  const discount = p.compareAt ? Math.round((1 - p.price / p.compareAt) * 100) : 0;
  const inStock = (p.totalStock ?? p.variants?.reduce((s: number, v: any) => s + v.stock, 0) ?? 0) > 0;
  return (
    <article className="p-card">
      <div className="imgwrap">
        <Link href={`/store/${p.slug}`} aria-label={p.name}><img src={p.images?.[0]} alt={p.name} loading="lazy" /></Link>
        {p.isNew && <span className="badge">New</span>}
        {!p.isNew && discount > 0 && <span className="badge badge-sale">Save {formatNGN(p.compareAt - p.price)}</span>}
        <button className={`wish-btn ${saved ? "active" : ""}`} aria-label={saved ? "Remove from wishlist" : "Save to wishlist"} onClick={() => toggleWish(p.id)}><Heart size={17} fill={saved ? "currentColor" : "none"} /></button>
      </div>
      <div className="p-info">
        <p className="brandline">{p.brand}</p>
        <h3><Link href={`/store/${p.slug}`}>{p.name}</Link></h3>
        <p className="tagline">{p.tagline}</p>
        <div style={{ marginBottom: 8 }}><Stars rating={p.rating} count={p.reviewsCount} /></div>
        {p.variants?.length > 1 && <div className="dots">{p.variants.slice(0, 5).map((v: any) => <i key={v.id} style={{ background: v.hex }} title={v.colorName} />)}</div>}
        <p style={{ margin: 0 }}>{p.compareAt && <span className="was">{formatNGN(p.compareAt)}</span>}<span className="now">{formatNGN(from)}</span></p>
        <p className="per">or {formatNGN(Math.round(from / 12))}/mo. for 12 mo.</p>
        <button className="btn btn-sm" disabled={!inStock} onClick={() => addToBag(p.id)} style={{ width: "100%" }}><ShoppingBag size={15} /> {inStock ? "Add to Bag" : "Out of Stock"}</button>
      </div>
    </article>
  );
}
