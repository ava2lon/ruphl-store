import Link from "next/link";
import { ChevronRight, SlidersHorizontal } from "lucide-react";
import type { Metadata } from "next";
import { getProducts, getCategories, getBrands } from "@/lib/data";
import { dbAll } from "@/lib/db";
import ProductCard from "@/components/ProductCard";

export const dynamic = "force-dynamic";
export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }): Promise<Metadata> {
  const sp = await searchParams;
  const title = sp.q ? `Search: ${sp.q}` : sp.category ? "Shop" : "Store";
  return { title: `${title} — RUPHL Store`, description: "Browse premium phones, computers, audio, wearables and more at RUPHL." };
}
const PAGE_SIZE = 9;
export default async function StorePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const cats = await getCategories(); const brandList = await getBrands();
  const cat = cats.find((c: any) => c.slug === sp.category);
  const filter = sp.filter;
  const page = Math.max(1, Number(sp.page || 1));
  const { products: rawProducts, total } = await getProducts({
    category: sp.category || undefined, q: sp.q || undefined, brand: sp.brand || undefined,
    maxPrice: sp.maxPrice ? Number(sp.maxPrice) : undefined, inStock: sp.inStock === "1",
    sellerId: sp.sellerId || undefined, sort: sp.sort || undefined, featured: filter === "featured", isNew: filter === "new", deals: filter === "deals",
    productType: sp.productType || undefined,
    limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE,
  });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  const allPromos = await dbAll("promotions");
  const activePromos = allPromos.filter((pr: any) => pr.is_active !== false
    && (!pr.starts_at || new Date(pr.starts_at).getTime() <= now)
    && (!pr.ends_at || new Date(pr.ends_at).getTime() >= now));
  const products = rawProducts.map((p: any) => {
    const promos = activePromos.filter((pr: any) => {
      if (pr.sellerId !== p.sellerId) return false;
      if (Array.isArray(pr.scope_product_ids) && pr.scope_product_ids.length && !pr.scope_product_ids.includes(p.id)) return false;
      if (pr.scope_category && p.category !== pr.scope_category) return false;
      return true;
    });
    return { ...p, activePromotion: promos.length ? promos[0] : undefined };
  });
  const presetTitle = filter === "new" ? "New Arrivals" : filter === "featured" ? "Featured" : filter === "deals" ? "Deals & Offers" : sp.q ? `Results for “${sp.q}”` : cat ? cat.name : "Store";
  const presetSub = filter === "deals" ? "Save on selected products — prices include discounts already applied." : cat ? cat.tagline : "The best way to buy the products you love.";
  const linkFor = (p: number) => { const u = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as any); u.set("page", String(p)); return `/store?${u.toString()}`; };
  const isHome = !sp.q && !sp.category && !filter && !sp.sellerId && !sp.productType;
  return (
    <main style={{ background: "var(--grey)" }}>
      <div className="wrap-wide">
        <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> <ChevronRight size={12} style={{ verticalAlign: -2 }} /> <span>Store</span>{cat && <> <ChevronRight size={12} style={{ verticalAlign: -2 }} /> {cat.name}</>}</nav>
        <div className="page-head" style={{ paddingTop: 6 }}>
          <h1>{isHome ? <>Store. <span className="gradient-text">The best way to buy the products you love.</span></> : presetTitle}</h1><p>{presetSub} {total} product{total !== 1 ? "s" : ""}.</p>
        </div>
      </div>
      <div className="wrap-wide" style={{ paddingBottom: 90 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 26 }} aria-label="Quick categories">
          <Link href="/store" className={`chip ${!sp.category && !filter && !sp.productType ? "on" : ""}`}>All</Link>
          <Link href="/store?productType=physical" className={`chip ${sp.productType === "physical" ? "on" : ""}`}>Physical Products</Link>
          <Link href="/store?productType=digital" className={`chip ${sp.productType === "digital" ? "on" : ""}`}>Digital Products</Link>
          {cats.map((c: any) => <Link key={c.id} href={`/store?category=${c.slug}`} className={`chip ${sp.category === c.slug ? "on" : ""}`}>{c.name}</Link>)}
          <Link href="/store?filter=new" className={`chip ${filter === "new" ? "on" : ""}`}>New</Link>
          <Link href="/store?filter=deals" className={`chip ${filter === "deals" ? "on" : ""}`}>Deals</Link>
        </div>
        <div className="shop-layout">
          <form className="filters" method="get" action="/store" aria-label="Product filters">
            <input type="hidden" name="page" value="1" />
            {sp.category && <input type="hidden" name="category" value={sp.category} />}
            {sp.filter && <input type="hidden" name="filter" value={sp.filter} />}
            {sp.sellerId && <input type="hidden" name="sellerId" value={sp.sellerId} />}
            <div className="field-block" style={{ marginBottom: 6 }}><span style={{ display: "flex", gap: 8, alignItems: "center" }}><SlidersHorizontal size={16} /> Filter</span>
              <input className="input" name="q" placeholder="Search products…" defaultValue={sp.q || ""} aria-label="Search" />
            </div>
            <h4>Product type</h4>
            <label><input type="radio" name="productType" value="" defaultChecked={!sp.productType} /> All products</label>
            <label><input type="radio" name="productType" value="physical" defaultChecked={sp.productType === "physical"} /> Physical products</label>
            <label><input type="radio" name="productType" value="digital" defaultChecked={sp.productType === "digital"} /> Digital products</label>
            <h4>Category</h4>
            <label><input type="radio" name="category" value="" defaultChecked={!sp.category} /> All categories</label>
            {cats.map((c: any) => <label key={c.id}><input type="radio" name="category" value={c.slug} defaultChecked={sp.category === c.slug} /> {c.name}</label>)}
            <h4>Brand</h4>
            <label><input type="radio" name="brand" value="" defaultChecked={!sp.brand} /> All brands</label>
            {brandList.map((b: string) => <label key={b}><input type="radio" name="brand" value={b} defaultChecked={sp.brand === b} /> {b}</label>)}
            <h4>Price</h4>
            <input type="number" name="maxPrice" placeholder="Max price (₦)" step="1000" min="0" defaultValue={sp.maxPrice || ""} style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid var(--line)", background: "var(--card)" }} />
            <label><input type="checkbox" name="inStock" value="1" defaultChecked={sp.inStock === "1"} /> In stock only</label>
            <h4>Sort</h4>
            <select name="sort" defaultValue={sp.sort || "featured"}><option value="featured">Featured</option><option value="price-asc">Price: Low to High</option><option value="price-desc">Price: High to Low</option><option value="rating">Top Rated</option><option value="newest">Newest</option></select>
            <button type="submit" className="btn btn-sm" style={{ width: "100%", marginTop: 8 }}>Apply</button>
          </form>
          <div className="grid-products">{products.map((p: any) => <ProductCard key={p.id} p={p} />)}</div>
          {products.length === 0 && <div className="empty" style={{ gridColumn: "1 / -1", textAlign: "center", padding: 64 }}><p style={{ color: "var(--muted)" }}>No products match your filters.</p></div>}
        </div>
        {pages > 1 && <nav className="pagination" aria-label="Pagination">{Array.from({ length: pages }, (_, i) => i + 1).map((p) => <Link key={p} href={linkFor(p)} className={p === page ? "on" : ""}>{p}</Link>)}</nav>}
      </div>
    </main>
  );
}
