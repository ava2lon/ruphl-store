import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { getProductBySlug, getProducts, reviewsFor, getCategories } from "@/lib/data";
import { formatNGN } from "@/lib/pricing";
import { dbAll } from "@/lib/db";
import ProductDetail from "@/components/ProductDetail";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params; const p = await getProductBySlug(slug);
  if (!p) return { title: "Product not found — RUPHL" };
  const seo = (await dbAll("seo_settings")).find((s: any) => s.target_type === "product" && s.target_id === slug && String(s.sellerId) === String(p.sellerId));
  const title = (seo?.title || `${p.name} — ${formatNGN(p.fromPrice)}`).slice(0, 160);
  const description = (seo?.description || p.tagline || p.description || "").slice(0, 300);
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://ruphl-store.vercel.app";
  return {
    title,
    description,
    robots: seo?.noindex ? { index: false, follow: false } : { index: true, follow: true },
    alternates: { canonical: seo?.canonical_url || `${base}/store/${slug}` },
    openGraph: {
      title: seo?.title || p.name + " — RUPHL",
      description: seo?.description || p.tagline,
      url: `${base}/store/${slug}`,
      images: seo?.ogImage ? [{ url: seo.ogImage }] : (p.images?.[0] ? [{ url: p.images[0] }] : []),
    },
    twitter: { card: "summary_large_image", title, description },
  };
}
export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getProductBySlug(slug); if (!p) notFound();
  const [reviews, relatedRes, cats] = await Promise.all([reviewsFor(p.id), getProducts({ category: p.category, limit: 12 }), getCategories()]);
  const related = relatedRes.products.filter((x: any) => x.id !== p.id);
  const cat = cats.find((c: any) => c.slug === p.category);
  const jsonLd = { "@context": "https://schema.org", "@type": "Product", name: p.name, description: p.description || p.tagline, image: p.images, brand: { "@type": "Brand", name: p.brand }, offers: { "@type": "Offer", priceCurrency: "NGN", price: p.fromPrice, availability: p.totalStock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" }, aggregateRating: p.rating ? { "@type": "AggregateRating", ratingValue: p.rating, reviewCount: p.reviewsCount } : undefined };
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="wrap-wide"><nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> <ChevronRight size={12} style={{ verticalAlign: -2 }} /> <Link href="/store">Store</Link>{cat && <> <ChevronRight size={12} style={{ verticalAlign: -2 }} /> <Link href={`/store?category=${cat.slug}`}>{cat.name}</Link></>} <ChevronRight size={12} style={{ verticalAlign: -2 }} /> <span>{p.name}</span></nav></div>
      <ProductDetail p={p} reviews={reviews} related={related} categoryName={cat?.name} />
    </main>
  );
}
