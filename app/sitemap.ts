import type { MetadataRoute } from "next";
import { getProducts, getCategories } from "@/lib/data";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://ruphl-store.vercel.app";
  const [{ products }, cats] = await Promise.all([getProducts({ limit: 500 }), getCategories()]);
  return [
    { url: base + "/", priority: 1 }, { url: base + "/store", priority: .9 },
    ...cats.map((c: any) => ({ url: `${base}/store?category=${c.slug}`, priority: .7 })),
    ...products.map((p: any) => ({ url: `${base}/store/${p.slug}`, priority: .8, lastModified: p.createdAt ? new Date(p.createdAt) : undefined })),
  ];
}
