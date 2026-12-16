"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, ShoppingBag, User, Menu, X, ChevronDown, ChevronRight, ArrowUpRight, Package, Heart, Settings, Store as StoreIcon, ShieldCheck, LogOut } from "lucide-react";
import { useStore } from "./StoreContext";
import { formatNGN } from "@/lib/pricing";

export default function Nav() {
  const { cartCount, setCartOpen, user, logout } = useStore();
  const [mega, setMega] = useState(false); const [search, setSearch] = useState(false); const [mobile, setMobile] = useState(false); const [acct, setAcct] = useState(false);
  const [cats, setCats] = useState<any[]>([]); const [q, setQ] = useState(""); const [sugg, setSugg] = useState<any[]>([]);
  const [popular, setPopular] = useState<string[]>([]);
  const router = useRouter();
  useEffect(() => { fetch("/api/categories").then(r => r.json()).then(j => setCats(j.categories || [])).catch(() => {}); }, []);
  useEffect(() => {
    if (!q.trim()) { if (search) fetch("/api/search/suggest?q=").then(r => r.json()).then(j => setPopular(j.popular || [])).catch(() => {}); return; }
    const t = setTimeout(() => fetch("/api/search/suggest?q=" + encodeURIComponent(q)).then(r => r.json()).then(j => { setSugg(j.products || []); setPopular(j.popular || []); }).catch(() => setSugg([])), 180);
    return () => clearTimeout(t);
  }, [q, search]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setSearch(false); setMega(false); setMobile(false); setAcct(false); } };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, []);
  const closeAll = () => { setMega(false); setSearch(false); setMobile(false); setAcct(false); };
  const goSearch = () => { if (q.trim()) { router.push("/store?q=" + encodeURIComponent(q)); closeAll(); } };
  const quickLinks = [
    { label: "New Arrivals", href: "/store?filter=new" }, { label: "Featured", href: "/store?filter=featured" },
    { label: "Deals & Offers", href: "/store?filter=deals" }, { label: "Ruphl One", href: "/store/ruphl-one" },
    { label: "Arc Book 14", href: "/store/arc-book-14" }, { label: "Auralite Pro", href: "/store/auralite-pro" },
  ];
  return (
    <header className="topnav">
      <div className="topnav-inner">
        <Link href="/" className="brand" aria-label="RUPHL home" onClick={closeAll}>ruphl<b>.</b></Link>
        <Link href="/store" className="nav-link hide-m" onClick={closeAll}>Store</Link>
        <button className="nav-link hide-m" onMouseEnter={() => { setMega(true); setAcct(false); }} onClick={() => setMega(!mega)} aria-haspopup="true" aria-expanded={mega}>Categories <ChevronDown size={13} /></button>
        <Link href="/store?filter=new" className="nav-link hide-m" onClick={closeAll}>New Arrivals</Link>
        <Link href="/store?filter=featured" className="nav-link hide-m" onClick={closeAll}>Featured</Link>
        <Link href="/store?filter=deals" className="nav-link hide-m" style={{ color: "#b64400" }} onClick={closeAll}>Deals</Link>
        <div className="nav-icons">
          <button className="icon-btn" aria-label="Search" aria-expanded={search} onClick={() => { setSearch(!search); setMega(false); setAcct(false); }}>{search ? <X size={19} /> : <Search size={19} />}</button>
          <div className="acct-wrap">
            <button className="icon-btn" aria-label={user ? "Account menu" : "Sign in"} aria-expanded={acct} onClick={() => { setAcct(!acct); setMega(false); setSearch(false); }}><User size={19} /></button>
            {acct && (
              <div className="acct-menu" role="menu">
                {user ? <>
                  <h4>{user.name}</h4><p className="acct-sub">{user.email}</p>
                  <Link href="/account" onClick={closeAll} role="menuitem"><Package size={17} /> Your Orders</Link>
                  <Link href="/wishlist" onClick={closeAll} role="menuitem"><Heart size={17} /> Wishlist</Link>
                  <Link href="/account" onClick={closeAll} role="menuitem"><Settings size={17} /> Account Settings</Link>
                  {user.role === "SELLER" && <Link href="/seller" onClick={closeAll} role="menuitem"><StoreIcon size={17} /> Seller Dashboard</Link>}
                  {user.role === "ADMIN" && <Link href="/admin" onClick={closeAll} role="menuitem"><ShieldCheck size={17} /> Admin Dashboard</Link>}
                  <hr />
                  <button onClick={async () => { closeAll(); await logout(); router.push("/"); }}><LogOut size={17} /> Sign Out</button>
                </> : <>
                  <h4>Your Account</h4><p className="acct-sub">Sign in for orders, wishlist and faster checkout.</p>
                  <Link href="/auth/login" onClick={closeAll} role="menuitem"><User size={17} /> Sign In</Link>
                  <Link href="/auth/register" onClick={closeAll} role="menuitem"><ChevronRight size={17} /> Create Account</Link>
                  <Link href="/auth/register?role=seller" onClick={closeAll} role="menuitem"><StoreIcon size={17} /> Become a Seller</Link>
                </>}
              </div>
            )}
          </div>
          <button className="icon-btn" aria-label="Shopping bag" onClick={() => { closeAll(); setCartOpen(true); }}><ShoppingBag size={19} />{cartCount > 0 && <span className="bag-count">{cartCount}</span>}</button>
          <button className="icon-btn" style={{ display: "none" }} aria-label="Toggle menu" aria-expanded={mobile} onClick={() => setMobile(!mobile)} id="mob-btn">{mobile ? <X size={20} /> : <Menu size={20} />}</button>
        </div>
        <style>{`@media(max-width:900px){#mob-btn{display:grid!important}}`}</style>
      </div>
      {mega && (
        <div className="mega" onMouseLeave={() => setMega(false)}>
          <div className="mega-inner">
            <div><h4>Shop by Category</h4>{cats.slice(0, 5).map((c: any) => <Link key={c.id} href={`/store?category=${c.slug}`} onClick={closeAll}>{c.name}</Link>)}</div>
            <div><h4>...continued</h4>{cats.slice(5).map((c: any) => <Link key={c.id} href={`/store?category=${c.slug}`} onClick={closeAll}>{c.name}</Link>)}</div>
            <div><h4>Featured</h4><Link href="/store?filter=featured" onClick={closeAll}>Featured products</Link><Link href="/store?filter=new" onClick={closeAll}>New arrivals</Link><Link href="/store?filter=deals" onClick={closeAll}>Deals &amp; offers</Link><Link href="/store?inStock=1" onClick={closeAll}>Available now</Link></div>
            <div><h4>Sell on RUPHL</h4><Link href="/auth/register?role=seller" onClick={closeAll}>Become a seller</Link><span className="mega-sub">Reach buyers across Nigeria</span><Link href="/seller" onClick={closeAll}>Seller dashboard</Link></div>
          </div>
        </div>
      )}
      {search && (
        <div className="search-panel"><div className="search-inner">
          <div className="search-field"><Search size={20} color="#86868b" /><input autoFocus value={q} placeholder="Search ruphl.store" aria-label="Search products" onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === "Enter" && goSearch()} /><button className="icon-btn" aria-label="Close search" onClick={() => setSearch(false)}><X size={18} /></button></div>
          {q.trim() && sugg.length > 0 ? sugg.map((p: any) => (
            <Link key={p.id} href={`/store/${p.slug}`} className="suggest-row" onClick={closeAll}><img src={(p.images?.[0] || "").replace("w=1200", "w=200")} alt="" loading="lazy" /><span><b>{p.name}</b><span>{p.brand} · {formatNGN(p.fromPrice ?? p.price)}</span></span></Link>
          )) : q.trim() ? <p className="muted small" style={{ padding: "14px 8px" }}>No suggestions yet — press Enter to search the full catalogue for “{q.trim()}”.</p> : (<>
            {popular.length > 0 && (<><p className="ql-title">Popular searches</p>{popular.map(term => <button key={term} className="ql-row" onClick={() => { setQ(term); }}>{term}</button>)}</>)}
            <p className="ql-title">Quick Links</p>
            {quickLinks.map(l => <Link key={l.label} href={l.href} className="ql-row" onClick={closeAll}><ArrowUpRight size={16} color="#86868b" /> {l.label}</Link>)}
          </>)}
          {q.trim() && <button className="ql-row" onClick={goSearch}><Search size={16} color="#86868b" /> Search for “{q.trim()}”</button>}
        </div></div>
      )}
      {mobile && (
        <nav className="mobile-panel" aria-label="Mobile">
          <Link href="/store" onClick={closeAll}>Store <ChevronRight size={20} /></Link>
          <Link href="/store?filter=new" onClick={closeAll}>New Arrivals <ChevronRight size={20} /></Link>
          <Link href="/store?filter=featured" onClick={closeAll}>Featured <ChevronRight size={20} /></Link>
          <Link href="/store?filter=deals" onClick={closeAll}>Deals <ChevronRight size={20} /></Link>
          <p className="ql-title" style={{ marginTop: 18 }}>Categories</p>
          {cats.map((c: any) => <Link key={c.id} href={`/store?category=${c.slug}`} className="m-cat" onClick={closeAll}>{c.name} <ChevronRight size={16} style={{ float: "right", marginTop: 3 }} /></Link>)}
          <p className="ql-title" style={{ marginTop: 18 }}>Account</p>
          {user ? <>
            <Link href="/account" className="m-cat" onClick={closeAll}>Your Orders <ChevronRight size={16} style={{ float: "right", marginTop: 3 }} /></Link>
            <Link href="/wishlist" className="m-cat" onClick={closeAll}>Wishlist <ChevronRight size={16} style={{ float: "right", marginTop: 3 }} /></Link>
            {user.role === "SELLER" && <Link href="/seller" className="m-cat" onClick={closeAll}>Seller Dashboard <ChevronRight size={16} style={{ float: "right", marginTop: 3 }} /></Link>}
            {user.role === "ADMIN" && <Link href="/admin" className="m-cat" onClick={closeAll}>Admin <ChevronRight size={16} style={{ float: "right", marginTop: 3 }} /></Link>}
            <button className="m-cat" style={{ display: "block", width: "100%", textAlign: "left", background: "none", border: 0, borderBottom: "1px solid var(--line-soft)", fontFamily: "inherit" }} onClick={async () => { closeAll(); await logout(); }}>Sign Out</button>
          </> : <>
            <Link href="/auth/login" className="m-cat" onClick={closeAll}>Sign In <ChevronRight size={16} style={{ float: "right", marginTop: 3 }} /></Link>
            <Link href="/auth/register" className="m-cat" onClick={closeAll}>Create Account <ChevronRight size={16} style={{ float: "right", marginTop: 3 }} /></Link>
            <Link href="/auth/register?role=seller" className="m-cat" onClick={closeAll}>Become a Seller <ChevronRight size={16} style={{ float: "right", marginTop: 3 }} /></Link>
          </>}
        </nav>
      )}
    </header>
  );
}
