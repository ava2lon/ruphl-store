import Link from "next/link";
import { notFound } from "next/navigation";
import { dbAll } from "@/lib/db";
import { resolveCollection } from "@/lib/discovery";
import ProductCard from "@/components/ProductCard";
import Reveal from "@/components/Reveal";

export const dynamic = "force-dynamic";

export default async function CollectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const col = (await dbAll("collections")).find((c: any) => c.slug === slug && c.active !== false);
  if (!col) notFound();
  const products = await resolveCollection(col, 48);
  return (
    <main className="wrap-wide" style={{ paddingBottom: 90 }}>
      <div className="page-head"><p className="eyebrow">Collection</p><h1>{col.title}</h1>{col.description && <p>{col.description}</p>}</div>
      {products.length === 0 ? <div className="empty-state" style={{ background: "var(--grey)", borderRadius: 20 }}><h2>Nothing here yet.</h2><p className="muted">Check back soon — new items land regularly.</p><Link href="/store" className="btn" style={{ marginTop: 14 }}>Browse the store</Link></div>
        : <div className="grid-products">{products.map((p: any) => <Reveal key={p.id}><ProductCard p={p} /></Reveal>)}</div>}
    </main>
  );
}
