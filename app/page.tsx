import Link from "next/link";
import { ChevronRight, Truck, ShieldCheck, CreditCard, Headset, RefreshCcw } from "lucide-react";
import { getProducts, getCategories } from "@/lib/data";
import { listCollections, resolveCollection, trendingProducts } from "@/lib/discovery";
import { formatNGN } from "@/lib/pricing";
import ProductCard from "@/components/ProductCard";
import Rail from "@/components/Rail";
import Reveal from "@/components/Reveal";

export const dynamic = "force-dynamic";
const sized = (url: string, w: number) => (url || "").replace("w=1200", `w=${w}`);

function RailCard({ p }: { p: any }) {
  return (
    <article className="rail-card">
      {p.isNew ? <p className="tag">New</p> : p.compareAt ? <p className="tag">Save {formatNGN(p.compareAt - p.price)}</p> : <p className="tag" style={{ color: "var(--muted)" }}>{p.brand}</p>}
      <h3>{p.name}</h3><p className="tagline">{p.tagline}</p>
      <Link href={`/store/${p.slug}`} aria-label={p.name}><img src={sized(p.images[0], 800)} alt={p.name} loading="lazy" decoding="async" /></Link>
      <p className="price-from">From</p><p className="price-now">{formatNGN(p.fromPrice)}</p>
      <span><Link className="btn btn-sm" href={`/store/${p.slug}`}>Buy</Link></span>
    </article>
  );
}

export default async function Home() {
  const [latest, featured, deals, cats, heroP, bookP, audioP, watchP, trending, cols] = await Promise.all([
    getProducts({ isNew: true, limit: 8 }), getProducts({ featured: true, limit: 6 }), getProducts({ deals: true, limit: 8 }),
    getCategories(), getProducts({ featured: true, limit: 1 }).then(r => r.products[0] || null), getProducts({ isNew: true, limit: 1 }).then(r => r.products[0] || null), getProducts({ deals: true, limit: 1 }).then(r => r.products[0] || null), getProducts({ featured: true, limit: 2 }).then(r => r.products[1] || null),
    trendingProducts(8), listCollections(),
  ]);
  const collectionRails = await Promise.all(cols.slice(0, 4).map(async (c: any) => ({ col: c, products: await resolveCollection(c, 8) })));
  const jsonLd = { "@context": "https://schema.org", "@type": "WebSite", name: "RUPHL", url: process.env.NEXT_PUBLIC_SITE_URL || "https://ruphl-store.vercel.app", potentialAction: { "@type": "SearchAction", target: "/store?q={search_term_string}", "query-input": "required name=search_term_string" } };
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      {/* Cinematic hero — Apple homepage pattern */}
      <section className="hero">
        <p className="eyebrow">New</p>
        <h1>Ruphl One</h1>
        <p className="sub">Titanium design. Pro camera system.<br />From {heroP ? formatNGN(heroP.fromPrice) : ""} or {heroP ? formatNGN(Math.round(heroP.fromPrice / 12)) : ""}/mo. for 12 mo.</p>
        <div className="hero-ctas">
          <Link className="chevron-link" href="/store/ruphl-one">Buy <ChevronRight size={17} /></Link>
          <Link className="chevron-link" href="/store/ruphl-one">Learn more <ChevronRight size={17} /></Link>
        </div>
        {heroP && <div className="hero-shot"><img className="hero-img" src={heroP.images[0]} alt="Ruphl One smartphone" fetchPriority="high" decoding="async" /></div>}
      </section>

      {/* Campaign tiles */}
      <div className="promo-grid">
        <Reveal><section className="tile tile-light"><p className="eyebrow" style={{ color: "#b64400", fontWeight: 700, margin: "0 0 8px" }}>New</p><h2>Arc Book 14</h2><p>Impossibly thin. Seriously powerful. Up to 22 hours of battery.</p><div className="tile-links"><Link className="chevron-link" href="/store/arc-book-14">Buy <ChevronRight size={16} /></Link><Link className="chevron-link" href="/store/arc-book-14">Learn more <ChevronRight size={16} /></Link></div>{bookP && <img src={sized(bookP.images[0], 900)} alt="Arc Book 14 laptop" loading="lazy" decoding="async" />}</section></Reveal>
        <Reveal delay={80}><section className="tile tile-dark"><p className="eyebrow" style={{ color: "#f56300", fontWeight: 700, margin: "0 0 8px" }}>Auralite Pro</p><h2>Silence, then soaring sound.</h2><p>Adaptive noise cancellation with up to 40 hours of listening.</p><div className="tile-links"><Link className="chevron-link" href="/store/auralite-pro">Buy <ChevronRight size={16} /></Link><Link className="chevron-link" href="/store/auralite-pro">Learn more <ChevronRight size={16} /></Link></div>{audioP && <img src={sized(audioP.images[0], 900)} alt="Auralite Pro headphones" loading="lazy" decoding="async" />}</section></Reveal>
        <Reveal><section className="tile tile-tint"><h2>Orbit Watch S2</h2><p>Your health, beautifully quantified. Now with a brighter always-on display.</p><div className="tile-links"><Link className="chevron-link" href="/store/orbit-watch-s2">Buy <ChevronRight size={16} /></Link><Link className="chevron-link" href="/store/orbit-watch-s2">Learn more <ChevronRight size={16} /></Link></div>{watchP && <img src={sized(watchP.images[0], 900)} alt="Orbit Watch S2" loading="lazy" decoding="async" />}</section></Reveal>
        <Reveal delay={80}><section className="tile tile-blue"><h2>Deals worth<br />looking at.</h2><p>Save on audio, accessories and more — while stock lasts.</p><div className="tile-links"><Link className="chevron-link" href="/store?filter=deals">Shop deals <ChevronRight size={16} /></Link><Link className="chevron-link" href="/store?filter=deals">See all offers <ChevronRight size={16} /></Link></div>{deals.products[0] && <img src={sized(deals.products[0].images[0], 900)} alt={deals.products[0].name} loading="lazy" decoding="async" />}</section></Reveal>
      </div>

      {/* The latest rail */}
      <section className="section section-grey" style={{ paddingTop: 52 }}>
        <div className="wrap-wide">
          <Reveal><div className="section-head"><h2>The latest. <span className="gradient-text">Take a look at what’s new, right now.</span></h2></div></Reveal>
          <Rail>{latest.products.map((p: any) => <RailCard key={p.id} p={p} />)}</Rail>
        </div>
      </section>

      {/* Categories */}
      <section className="section">
        <div className="wrap-wide">
          <Reveal><div className="section-head"><h2>Shop by category. <span className="gradient-text">Find exactly what you love.</span></h2></div></Reveal>
          <div className="cat-grid">
            {cats.map((c: any, i: number) => (
              <Reveal key={c.id} delay={(i % 4) * 60}><Link className="cat-card" href={`/store?category=${c.slug}`}><img src={sized(c.image, 700)} alt={c.name} loading="lazy" decoding="async" /><div><h3>{c.name}</h3><p>{c.tagline}</p></div></Link></Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Editorial wide banner */}
      <section className="wrap-wide" style={{ paddingBottom: 64 }}>
        <Reveal>
          <div className="editorial">
            <div className="editorial-copy">
              <p className="eyebrow" style={{ color: "#f56300", fontWeight: 700, margin: "0 0 10px" }}>Ruphl Trade-Up</p>
              <h2>Trade in. Upgrade.<br />Save up to ₦150,000.</h2>
              <p>Bring your current device to a Ruphl pickup point and put its value toward something new. Instant valuation, honest offers, zero hassle.</p>
              <Link className="chevron-link" href="/store?filter=featured">See what’s featured <ChevronRight size={16} /></Link>
            </div>
            {bookP && <img src={sized(bookP.images[1] || bookP.images[0], 1000)} alt="Premium laptop workspace" loading="lazy" decoding="async" />}
          </div>
        </Reveal>
      </section>

      {/* Deals rail */}
      <section className="section" style={{ paddingTop: 8 }}>
        <div className="wrap-wide">
          <Reveal><div className="section-head"><h2>Deals. <span className="gradient-text">Save on favorites, for a limited time.</span></h2></div></Reveal>
          <Rail>{deals.products.map((p: any) => <RailCard key={p.id} p={p} />)}</Rail>
        </div>
      </section>

      {/* Trending + curated collections (admin-managed) */}
      {trending.length > 0 && (
        <section className="section section-grey" style={{ paddingTop: 52 }}>
          <div className="wrap-wide">
            <Reveal><div className="section-head"><h2>Trending now. <span className="gradient-text">Most viewed and fastest moving.</span></h2></div></Reveal>
            <Rail>{trending.map((p: any) => <RailCard key={p.id} p={p} />)}</Rail>
          </div>
        </section>
      )}
      {collectionRails.filter(r => r.products.length > 0).map(({ col, products }) => (
        <section className="section" key={col.id} style={{ paddingTop: 8 }}>
          <div className="wrap-wide">
            <Reveal><div className="section-head"><h2>{col.title}. <span className="gradient-text">{col.description || ""}</span></h2><Link className="chevron-link" href={`/collections/${col.slug}`}>Shop the collection <ChevronRight size={16} /></Link></div></Reveal>
            <Rail>{products.map((p: any) => <RailCard key={p.id} p={p} />)}</Rail>
          </div>
        </section>
      ))}

      {/* Recommended / featured grid */}
      <section className="section section-grey" id="story">
        <div className="wrap-wide">
          <Reveal><div className="section-head"><h2>Recommended. <span className="gradient-text">Loved by many. Made for you.</span></h2></div></Reveal>
          <div className="grid-products">{featured.products.slice(0, 6).map((p: any) => <ProductCard key={p.id} p={p} />)}</div>
        </div>
      </section>

      {/* Trust / help */}
      <section className="section" id="help">
        <div className="wrap-wide">
          <Reveal><div className="section-head"><h2>The RUPHL difference.</h2><p>Helpful people, secure payments and delivery you can track.</p></div></Reveal>
          <div className="trust-grid">
            <Reveal><div className="trust"><Truck size={26} /><h3>Fast, tracked delivery</h3><p>Free standard delivery over ₦100,000 anywhere in Nigeria. Express options at checkout.</p></div></Reveal>
            <Reveal delay={60}><div className="trust"><CreditCard size={26} /><h3>Secure checkout</h3><p>Pay by card with Paystack or Flutterwave. RUPHL never sees or stores your card number.</p></div></Reveal>
            <Reveal delay={120}><div className="trust"><ShieldCheck size={26} /><h3>Approved sellers</h3><p>Every seller is reviewed before listing. Orders are payment-verified before dispatch.</p></div></Reveal>
            <Reveal delay={180}><div className="trust"><Headset size={26} /><h3>Help shopping</h3><p>Not sure what you need? <a className="chevron-link" href="mailto:support@ruphl.store" style={{ fontSize: 13 }}>Contact support <ChevronRight size={13} /></a></p><p style={{ marginTop: 10, display: "flex", gap: 6, alignItems: "center" }}><RefreshCcw size={15} /> 7-day returns on eligible items.</p></div></Reveal>
          </div>
        </div>
      </section>
    </main>
  );
}
