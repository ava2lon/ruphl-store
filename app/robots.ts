import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://ruphl-store.vercel.app";
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/account", "/seller", "/admin", "/checkout", "/api/"] }], sitemap: base + "/sitemap.xml" };
}
