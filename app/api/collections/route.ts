import { ensureSeed } from "@/lib/data";
import { err, ok } from "@/lib/api";
import { listCollections, resolveCollection } from "@/lib/discovery";

export async function GET() {
  await ensureSeed();
  const cols = await listCollections();
  const out = [];
  for (const c of cols) {
    const products = await resolveCollection(c, 12);
    out.push({ ...c, count: products.length, preview: products.slice(0, 4).map((p: any) => ({ id: p.id, name: p.name, slug: p.slug, image: p.images?.[0] || "", price: p.fromPrice ?? p.price })) });
  }
  return ok({ collections: out });
}
