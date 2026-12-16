import Link from "next/link";
import { ChevronRight, Truck, ShieldCheck, CreditCard, Headset } from "lucide-react";
import { getProducts, getCategories, getProductBySlug } from "@/lib/data";
import { formatNGN } from "@/lib/pricing";
import ProductCard from "@/components/ProductCard";

export const dynamic = "force-dynamic";
export default async function Home() {
  const [latest, featured, deals, cats, heroP, bookP, audioP, watchP] = await Promise.all([
    getProducts({ isNew: true, limit: 8 }), getProducts({ featured: true, limit: 6 }), getProducts({ deals: true, limit: 4 }),
    getCategories(), getProductBySlug("ruphl-one"), getProductBySlug("arc-book-14"), getProductBySlug("auralite-pro"), getProductBySlug("orbit-watch-s2"),
  ]);
  const jsonLd = { "@context": "https://schema.org", "@type": "WebSite", name: "RUPHL", url: process.env.NEXT_PUBLIC_SITE_URL || "https://ruphl-store.vercel.app", potentialAction: { "@type": "SearchAction", target: "/store?q={search_term_string}", "query-input": "required name=search_term_string" } };
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <section className="hero">
        <p className="eyebrow">New</p>
        <h1>Ruphl One</h1>
        <p className="sub">Titanium design. Pro camera system. From {heroP ? formatNGN(heroP.fromPrice) : ""} or {heroP ? formatNGN(Math.round(heroP.fromPrice / 12)) : ""}/mo. for 12 mo.</p>
        <div className="hero-ctas"><Link className="btn" href="/store/ruphl-one">Buy</Link><Link className="chevron-link" href="/store/ruphl-one" style={{ alignSelf: "center" }}>Learn more <ChevronRight size={16} /></Link></div>
        {heroP && <img className="hero-img" src={heroP.images[0]} alt="Ruphl One smartphone" fetchPriority="high" />}
      </section>

      <div className="promo-grid">
        <section className="tile tile-light"><p className="eyebrow" style={{ color: "#b64400", fontWeight: 700, margin: "0 0 8px" }}>New</p><h2>Arc Book 14</h2><p>Impossibly thin. Seriously powerful. Up to 22 hours of battery.</p><div className="tile-links"><Link className="btn btn-sm" href="/store/arc-book-14">Buy</Link><Link className="chevron-link" href="/store/arc-book-14">Learn more <ChevronRight size={15} /></Link></div>{bookP && <img src={bookP.images[0]} alt="Arc Book 14 laptop" loading="lazy" />}</section>
        <section className="tile tile-dark"><p className="eyebrow" style={{ color: "#f56300", fontWeight: 700, margin: "0 0 8px" }}>Auralite Pro</p><h2>Silence, then soaring sound.</h2><p>Adaptive noise cancellation with up to 40 hours of listening.</p><div className="tile-links"><Link className="btn btn-sm" href="/store/auralite-pro">Buy</Link><Link className="chevron-link" href="/store/auralite-pro">Learn more <ChevronRight size={15} /></Link></div>{audioP && <img src={audioP.images[0]} alt="Auralite Pro headphones" loading="lazy" />}</section>
        <section className="tile tile-tint"><h2>Orbit Watch S2</h2><p>Your health, beautifully quantified. Now with brighter always-on display.</p><div className="tile-links"><Link className="btn btn-sm" href="/store/orbit-watch-s2">Buy</Link><Link className="chevron-link" href="/store/orbit-watch-s2">Learn more <ChevronRight size={15} /></Link></div>{watchP && <img src={watchP.images[0]} alt="Orbit Watch S2" loading="lazy" />}</section>
        <section className="tile tile-blue"><h2>Deals worth<br />looking at.</h2><p>Save on audio, accessories and more — while stock lasts.</p><div className="tile-links"><Link className="btn btn-sm" href="/store?filter=deals">Shop deals</Link><Link className="chevron-link" href="/store?filter=deals">See all offers <ChevronRight size={15} /></Link></div>{deals.products[0] && <img src={deals.products[0].images[0]} alt={deals.products[0].name} loading="lazy" />}</section>
      </div>

      <section className="section section-grey" style={{ paddingTop: 56 }}>
        <div className="wrap-wide">
          <div className="section-head"><h2>The latest. <span className="gradient-text">Fresh ways to upgrade.</span></h2><p>New arrivals from RUPHL and our approved independent sellers.</p></div>
          <div className="rail">
            {latest.products.map((p: any) => (
              <article className="rail-card" key={p.id}>
                {p.isNew && <p className="tag">New</p>}<h3>{p.name}</h3><p className="tagline">{p.tagline}</p>
                <Link href={`/store/${p.slug}`} aria-label={p.name}><img src={p.images[0]} alt={p.name} loading="lazy" /></Link>
                <p className="price-from">From</p><p className="price-now">{formatNGN(p.fromPrice)}</p>
                <Link className="btn btn-sm" href={`/store/${p.slug}`} style={{ alignSelf: "flex-start" }}>Buy</Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap-wide">
          <div className="section-head"><h2>Shop by category.</h2><p>Find exactly what you love, faster.</p></div>
          <div className="cat-grid">
            {cats.map((c: any) => (
              <Link className="cat-card" key={c.id} href={`/store?category=${c.slug}`}><img src={c.image} alt={c.name} loading="lazy" /><div><h3>{c.name}</h3><p>{c.tagline}</p></div></Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-grey" id="story">
        <div className="wrap-wide">
          <div className="section-head"><h2>Featured. <span className="gradient-text">Loved by many. Made for you.</span></h2></div>
          <div className="grid-products">{featured.products.slice(0, 6).map((p: any) => <ProductCard key={p.id} p={p} />)}</div>
        </div>
      </section>

      <section className="section" id="help">
        <div className="wrap-wide">
          <div className="section-head"><h2>The RUPHL difference.</h2><p>Helpful people, secure payments and delivery you can track.</p></div>
          <div className="trust-grid">
            <div className="trust"><Truck size={26} /><h3>Fast, tracked delivery</h3><p>Free standard delivery over ₦100,000 anywhere in Nigeria. Express options at checkout.</p></div>
            <div className="trust"><CreditCard size={26} /><h3>Secure checkout</h3><p>Pay by card with Paystack or Flutterwave. RUPHL never sees or stores your card number.</p></div>
            <div className="trust"><ShieldCheck size={26} /><h3>Approved sellers</h3><p>Every seller is reviewed before listing. Orders are payment-verified before dispatch.</p></div>
            <div className="trust"><Headset size={26} /><h3>Help shopping</h3><p>Not sure what you need? <a className="chevron-link" href="mailto:support@ruphl.store" style={{ fontSize: 13 }}>Contact support <ChevronRight size={13} /></a></p></div>
          </div>
        </div>
      </section>
    </main>
  );
}
