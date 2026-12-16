"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, Heart, Menu, Search, ShoppingBag, X } from "lucide-react";

type Product = { id: number; name: string; category: string; price: number; note: string; tone: string; label: string };
const products: Product[] = [
  { id: 1, name: "The everyday essential", category: "Essentials", price: 28500, note: "Thoughtfully chosen for daily use", tone: "sand", label: "01" },
  { id: 2, name: "A little more considered", category: "Living", price: 42000, note: "Simple form. Useful by design.", tone: "blue", label: "02" },
  { id: 3, name: "Made to move with you", category: "Lifestyle", price: 36500, note: "An everyday companion", tone: "olive", label: "03" },
  { id: 4, name: "The finishing touch", category: "Accessories", price: 19500, note: "Small detail, lasting value", tone: "rose", label: "04" }
];
const money = (n: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(n);

export default function Home() {
  const [cart, setCart] = useState<number[]>([]);
  const [active, setActive] = useState("All");
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [saved, setSaved] = useState<number[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const categories = ["All", "Essentials", "Living", "Lifestyle", "Accessories"];
  const visible = useMemo(() => products.filter(p => (active === "All" || p.category === active) && (p.name.toLowerCase().includes(query.toLowerCase()) || p.category.toLowerCase().includes(query.toLowerCase()))), [active, query]);
  const cartProducts = cart.map(id => products.find(p => p.id === id)!).filter(Boolean);
  const total = cartProducts.reduce((sum, p) => sum + p.price, 0);
  const add = (id: number) => { setCart(old => [...old, id]); setNotice("Added to your bag"); window.setTimeout(() => setNotice(""), 2200); };

  return <main>
    <div className="announcement">A MORE CONSIDERED WAY TO SHOP <span>—</span> BETTER CHOICES. GREATER VALUE.</div>
    <header className="nav">
      <a className="wordmark" href="#" aria-label="Ruphl home">ruphl<span>.</span></a>
      <nav className={menuOpen ? "nav-links open" : "nav-links"}>
        <a href="#collection" onClick={() => setMenuOpen(false)}>Shop</a><a href="#story" onClick={() => setMenuOpen(false)}>Our story</a><a href="#values" onClick={() => setMenuOpen(false)}>Our promise</a>
      </nav>
      <div className="nav-actions">
        <button className="icon-button" aria-label="Search products" onClick={() => setSearchOpen(!searchOpen)}><Search size={19}/></button>
        <button className="bag-button" onClick={() => setCartOpen(true)}><ShoppingBag size={19}/> <span>Bag ({cart.length})</span></button>
        <button className="mobile-menu" aria-label="Toggle menu" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X/> : <Menu/>}</button>
      </div>
    </header>
    {searchOpen && <div className="search-bar"><Search size={18}/><input autoFocus placeholder="Search the collection" value={query} onChange={e => setQuery(e.target.value)}/><button onClick={() => {setSearchOpen(false);setQuery("");}} aria-label="Close search"><X size={18}/></button></div>}
    <section className="hero">
      <div className="hero-copy"><p className="eyebrow">THE RUPHL EDIT · 001</p><h1>Good things.<br/><em>Chosen well.</em></h1><p className="hero-text">Everyday finds, thoughtfully selected. Discover useful pieces, considered details and better value — all in one place.</p><a className="primary-link" href="#collection">Explore the collection <ArrowUpRight size={16}/></a><div className="hero-foot"><span>01 / THE NEW EDIT</span><span>MADE FOR EVERYDAY LIVING</span></div></div>
      <div className="hero-art"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-sculpture"><div className="sculpture-top"/><div className="sculpture-body"/><div className="sculpture-base"/></div><div className="art-caption"><span>THE ART OF CHOOSING WELL</span><span>EST. RUPHL</span></div><div className="art-index">R.</div></div>
    </section>
    <section className="values" id="values"><div><span className="value-number">01</span><p>Thoughtful selection</p></div><div><span className="value-number">02</span><p>Everyday usefulness</p></div><div><span className="value-number">03</span><p>Value that makes sense</p></div></section>
    <section className="collection section-wrap" id="collection">
      <div className="section-heading"><div><p className="eyebrow">THE COLLECTION</p><h2>Find your <em>everyday.</em></h2></div><p>A small edit of useful things.<br/>More to discover soon.</p></div>
      <div className="filters">{categories.map(c => <button key={c} className={active === c ? "filter active" : "filter"} onClick={() => setActive(c)}>{c}</button>)}</div>
      <div className="product-grid">{visible.map(p => <article className="product-card" key={p.id}><div className={"product-visual " + p.tone}><span className="product-label">RUPHL / {p.label}</span><div className="product-shape"><span>{p.label}</span></div><button className={saved.includes(p.id) ? "save saved" : "save"} aria-label="Save item" onClick={() => setSaved(old => old.includes(p.id) ? old.filter(x => x !== p.id) : [...old, p.id])}><Heart size={18} fill={saved.includes(p.id) ? "currentColor" : "none"}/></button><span className="visual-caption">A CONSIDERED FIND</span></div><div className="product-info"><div><p className="product-category">{p.category}</p><h3>{p.name}</h3><p className="product-note">{p.note}</p></div><strong>{money(p.price)}</strong></div><button className="add-button" onClick={() => add(p.id)}>Add to bag <ArrowUpRight size={15}/></button></article>)}</div>
      {visible.length === 0 && <p className="empty">No items match that search. Try another term.</p>}
      <p className="placeholder-note">Product names, descriptions and prices shown are demonstration content and will be replaced with your real catalogue.</p>
    </section>
    <section className="story" id="story"><div className="story-mark">r<span>.</span></div><div className="story-copy"><p className="eyebrow">A NOTE FROM RUPHL</p><h2>Less noise.<br/><em>Better choices.</em></h2><p>We believe shopping should feel considered. Ruphl brings together useful, well-chosen finds with an emphasis on everyday value — so you can spend less time searching and more time enjoying what you choose.</p><a href="#collection" className="text-link">Discover the edit <ArrowRight size={16}/></a></div></section>
    <footer><a className="wordmark" href="#">ruphl<span>.</span></a><p>BETTER CHOICES. GREATER VALUE.</p><div><a href="#collection">Shop</a><a href="#story">Our story</a><a href="mailto:hello@ruphl.com">Contact</a></div><small>© {new Date().getFullYear()} Ruphl. All rights reserved.</small></footer>
    {notice && <div className="toast">{notice}</div>}
    {cartOpen && <div className="drawer-backdrop" onClick={() => setCartOpen(false)}><aside className="cart-drawer" onClick={e => e.stopPropagation()}><div className="drawer-head"><div><p className="eyebrow">YOUR SELECTION</p><h2>Your bag <span>({cart.length})</span></h2></div><button className="icon-button" onClick={() => setCartOpen(false)} aria-label="Close bag"><X/></button></div>{cartProducts.length ? <><div className="cart-items">{cartProducts.map((p,i) => <div className="cart-row" key={i}><div className={"cart-thumb " + p.tone}>{p.label}</div><div className="cart-detail"><strong>{p.name}</strong><span>{money(p.price)}</span><button onClick={() => setCart(old => old.filter((_,index) => index !== i))}>Remove</button></div></div>)}</div><div className="cart-total"><span>Subtotal</span><strong>{money(total)}</strong></div><p className="checkout-note">Checkout will be enabled after secure payment and order processing are connected.</p><button className="checkout-disabled" disabled>Checkout coming soon</button></> : <div className="empty-bag"><ShoppingBag size={30}/><p>Your bag is waiting.</p><button onClick={() => setCartOpen(false)}>Continue exploring <ArrowRight size={15}/></button></div>}</aside></div>}
  </main>;
}
