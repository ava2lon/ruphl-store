import { dbAll } from "@/lib/db";
import { ensureSeed } from "@/lib/data";
import { err, ok } from "@/lib/api";
import { searchProducts, popularSearches, recordEvent } from "@/lib/discovery";
import { getSessionUser } from "@/lib/auth";

export async function GET(req: Request) {
  await ensureSeed();
  const q = (new URL(req.url).searchParams.get("q") || "").trim();
  if (!q) {
    const popular = await popularSearches(8);
    return ok({ products: [], popular, categories: [], brands: [] });
  }
  const [products, cats, u] = await Promise.all([searchProducts(q, 6), dbAll("categories"), getSessionUser()]);
  if (u) await recordEvent({ type: "search", userId: u.id, q }).catch(() => {});
  const ql = q.toLowerCase();
  const categories = cats.filter((c: any) => c.active !== false && (c.name.toLowerCase().includes(ql) || c.slug.toLowerCase().includes(ql))).slice(0, 4).map((c: any) => ({ slug: c.slug, name: c.name }));
  const brands = [...new Set(products.map((p: any) => p.brand))].slice(0, 4);
  return ok({ products, popular: await popularSearches(6), categories, brands });
}
