"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useStore } from "@/components/StoreContext";
import ProductCard from "@/components/ProductCard";
export default function WishlistPage() {
  const { user, wishlist } = useStore();
  const [products, setProducts] = useState<any[]>([]); const [loading, setLoading] = useState(true);
  useEffect(() => { fetch("/api/products?limit=200").then(r => r.json()).then(j => setProducts(j.products || [])).finally(() => setLoading(false)); }, []);
  if (!user) return <main className="wrap"><div className="empty-state"><Heart size={40} color="#86868b" /><h2>Sign in to see your wishlist.</h2><p className="muted">Your saved items will be waiting here.</p><Link href="/auth/login?next=/wishlist" className="btn" style={{ marginTop: 16 }}>Sign in</Link></div></main>;
  const saved = products.filter(p => wishlist.includes(p.id));
  return (
    <main className="wrap-wide" style={{ paddingBottom: 90 }}>
      <div className="page-head"><h1>Your Wishlist</h1><p>{loading ? "Loading…" : `${saved.length} saved item${saved.length === 1 ? "" : "s"}`}</p></div>
      {loading ? <div className="skel" style={{ height: 320 }} /> : saved.length === 0 ? (
        <div className="empty-state"><Heart size={40} color="#86868b" /><h2>Nothing saved yet.</h2><p className="muted">Tap the heart on any product to keep it here.</p><Link href="/store" className="btn" style={{ marginTop: 16 }}>Discover products</Link></div>
      ) : <div className="grid-products">{saved.map((p: any) => <ProductCard key={p.id} p={p} />)}</div>}
    </main>
  );
}
