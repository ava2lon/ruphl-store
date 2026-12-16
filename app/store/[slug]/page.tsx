import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { getProductBySlug, getProducts, reviewsFor, getCategories } from "@/lib/data";
import { formatNGN } from "@/lib/pricing";
import ProductDetail from "@/components/ProductDetail";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params; const p = await getProductBySlug(slug);
  if (!p) return { title: "Product not found — RUPHL" };
  return { title: `${p.name} — ${formatNGN(p.fromPrice)}`, description: p.tagline || p.description, openGraph: { title: p.name + " — RUPHL", description: p.tagline, images: p.images?.[0] ? [p.images[0]] : [] } };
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
