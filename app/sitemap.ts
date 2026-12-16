import type { MetadataRoute } from "next";
import { getProducts, getCategories } from "@/lib/data";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://ruphl-store.vercel.app";
  const [{ products }, cats] = await Promise.all([getProducts({ limit: 500 }), getCategories()]);
  const now = new Date();
  return [
    { url: base + "/", priority: 1 },
    { url: base + "/store", priority: .9 },
    // Legal pages (noindex but included for discovery)
    { url: base + "/privacy", priority: .3, lastModified: now },
    { url: base + "/terms", priority: .3, lastModified: now },
    { url: base + "/shipping", priority: .3, lastModified: now },
    { url: base + "/refund", priority: .3, lastModified: now },
    ...cats.map((c: any) => ({ url: `${base}/store?category=${c.slug}`, priority: .7 })),
    ...products.map((p: any) => ({ url: `${base}/store/${p.slug}`, priority: .8, lastModified: p.createdAt ? new Date(p.createdAt) : undefined })),
  ];
}
