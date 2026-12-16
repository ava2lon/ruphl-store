"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, ShoppingBag, User, Menu, X, ChevronDown, ChevronRight } from "lucide-react";
import { useStore } from "./StoreContext";
import { formatNGN } from "@/lib/pricing";

export default function Nav() {
  const { cartCount, setCartOpen, user } = useStore();
  const [mega, setMega] = useState(false); const [search, setSearch] = useState(false); const [mobile, setMobile] = useState(false);
  const [cats, setCats] = useState<any[]>([]); const [q, setQ] = useState(""); const [sugg, setSugg] = useState<any[]>([]);
  const router = useRouter();
  useEffect(() => { fetch("/api/categories").then(r => r.json()).then(j => setCats(j.categories || [])).catch(() => {}); }, []);
  useEffect(() => {
    if (!q.trim()) return;
    const t = setTimeout(() => fetch("/api/products?q=" + encodeURIComponent(q) + "&limit=6").then(r => r.json()).then(j => setSugg(j.products || [])).catch(() => setSugg([])), 180);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setSearch(false); setMega(false); setMobile(false); } };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, []);
  const goSearch = () => { if (q.trim()) { router.push("/store?q=" + encodeURIComponent(q)); setSearch(false); setMobile(false); } };
  const accountHref = user ? (user.role === "ADMIN" ? "/admin" : user.role === "SELLER" ? "/seller" : "/account") : "/auth/login";
  return (
    <header className="topnav">
      <div className="topnav-inner">
        <button className="icon-btn nav-link" style={{ display: "none" }} aria-label="menu" />
        <Link href="/" className="brand" aria-label="RUPHL home">ruphl<b>.</b></Link>
        <Link href="/store" className="nav-link hide-m">Store</Link>
        <button className="nav-link hide-m" onMouseEnter={() => setMega(true)} onClick={() => setMega(!mega)} aria-haspopup="true" aria-expanded={mega}>Categories <ChevronDown size={13} /></button>
        <Link href="/store?filter=new" className="nav-link hide-m">New Arrivals</Link>
        <Link href="/store?filter=featured" className="nav-link hide-m">Featured</Link>
        <Link href="/store?filter=deals" className="nav-link hide-m" style={{ color: "#b64400" }}>Deals</Link>
        <div className="nav-icons">
          <button className="icon-btn" aria-label="Search" onClick={() => { setSearch(!search); setMega(false); }}>{search ? <X size={19} /> : <Search size={19} />}</button>
          <Link href={accountHref} className="icon-btn" aria-label={user ? "Account" : "Sign in"}><User size={19} /></Link>
          <button className="icon-btn" aria-label="Shopping bag" onClick={() => setCartOpen(true)}><ShoppingBag size={19} />{cartCount > 0 && <span className="bag-count">{cartCount}</span>}</button>
          <button className="icon-btn" style={{ display: "none" }} aria-label="Toggle menu" onClick={() => setMobile(!mobile)} id="mob-btn">{mobile ? <X size={20} /> : <Menu size={20} />}</button>
        </div>
        <style>{`@media(max-width:900px){#mob-btn{display:grid!important}}`}</style>
      </div>
      {mega && (
        <div className="mega" onMouseLeave={() => setMega(false)}>
          <div className="mega-inner">
            <div><h4>Shop by Category</h4>{cats.slice(0, 5).map((c: any) => <Link key={c.id} href={`/store?category=${c.slug}`} onClick={() => setMega(false)}>{c.name}</Link>)}</div>
            <div><h4>...continued</h4>{cats.slice(5).map((c: any) => <Link key={c.id} href={`/store?category=${c.slug}`} onClick={() => setMega(false)}>{c.name}</Link>)}</div>
            <div><h4>Featured</h4><Link href="/store?filter=featured" onClick={() => setMega(false)}>Featured products</Link><Link href="/store?filter=new" onClick={() => setMega(false)}>New arrivals</Link><Link href="/store?filter=deals" onClick={() => setMega(false)}>Deals &amp; offers</Link><Link href="/store?inStock=1" onClick={() => setMega(false)}>Available now</Link></div>
            <div><h4>Sell on RUPHL</h4><Link href="/auth/register?role=seller" onClick={() => setMega(false)}>Become a seller</Link><span className="mega-sub">Reach buyers across Nigeria</span><Link href="/seller" onClick={() => setMega(false)}>Seller dashboard</Link></div>
          </div>
        </div>
      )}
      {search && (
        <div className="search-panel"><div className="search-inner">
          <div className="search-field"><Search size={20} color="#86868b" /><input autoFocus value={q} placeholder="Search ruphl.store" aria-label="Search products" onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === "Enter" && goSearch()} /><button className="icon-btn" aria-label="Close search" onClick={() => setSearch(false)}><X size={18} /></button></div>
          {q.trim() && sugg.length > 0 ? sugg.map((p: any) => (
            <Link key={p.id} href={`/store/${p.slug}`} className="suggest-row" onClick={() => setSearch(false)}><img src={p.images?.[0]} alt="" loading="lazy" /><span><b>{p.name}</b><span>{p.brand} · {formatNGN(p.fromPrice ?? p.price)}</span></span></Link>
          )) : q.trim() ? <p className="muted small" style={{ padding: "14px 8px" }}>No suggestions — press Enter to search the full catalogue.</p> : null}
          <div className="quick-links"><span className="tiny muted">Quick links:</span>{["Phone", "Headphones", "Watch", "Laptop"].map(s => <button key={s} onClick={() => { setQ(s); router.push("/store?q=" + encodeURIComponent(s)); setSearch(false); }}>{s}</button>)}</div>
        </div></div>
      )}
      {mobile && (
        <nav className="mobile-panel" aria-label="Mobile">
          <Link href="/store" onClick={() => setMobile(false)}>Store <ChevronRight size={18} /></Link>
          <Link href="/store?filter=new" onClick={() => setMobile(false)}>New Arrivals <ChevronRight size={18} /></Link>
          <Link href="/store?filter=featured" onClick={() => setMobile(false)}>Featured <ChevronRight size={18} /></Link>
          <Link href="/store?filter=deals" onClick={() => setMobile(false)}>Deals <ChevronRight size={18} /></Link>
          {cats.map((c: any) => <Link key={c.id} href={`/store?category=${c.slug}`} onClick={() => setMobile(false)} style={{ fontSize: 16, fontWeight: 500 }}>{c.name} <ChevronRight size={16} /></Link>)}
          <Link href={accountHref} onClick={() => setMobile(false)}>Account <ChevronRight size={18} /></Link>
          {user?.role === "SELLER" && <Link href="/seller" onClick={() => setMobile(false)}>Seller Dashboard <ChevronRight size={18} /></Link>}
          {user?.role === "ADMIN" && <Link href="/admin" onClick={() => setMobile(false)}>Admin <ChevronRight size={18} /></Link>}
        </nav>
      )}
    </header>
  );
}
