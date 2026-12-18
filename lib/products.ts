// Shared product input sanitisation for create/update. Only whitelisted
// fields survive — sellers can never inject ownership, rating or stock
// fields directly; stock changes are diffed into inventory movements.
import { uid, slugify } from "./pricing";
import { MAX_IMAGE_BYTES } from "./storage";

const MAX_DATA_URL_CHARS = Math.ceil(MAX_IMAGE_BYTES * 1.4) + 128;

export function cleanProduct(b: any, existing?: any) {
  const name = String(b.name || existing?.name || "").trim().slice(0, 160); if (!name) return null;
  const price = Math.round(Number(b.price || existing?.price || 0)); if (!(price > 0) || price > 100_000_000) return null;
  const rawVariants = (Array.isArray(b.variants) && b.variants.length ? b.variants : existing?.variants || []).slice(0, 24);
  const seenIds = new Set<string>();
  const variants = rawVariants.map((v: any, i: number) => {
    let id = String(v.id || ("v_" + slugify(String(v.label || "option-" + i)) + "-" + i));
    if (seenIds.has(id)) id = id + "-" + i;
    seenIds.add(id);
    return {
      id, label: String(v.label || "Standard").slice(0, 80), colorName: String(v.colorName || v.label || "").slice(0, 60),
      hex: /^#[0-9a-f]{6}$/i.test(String(v.hex || "")) ? String(v.hex) : "#e3e4e6",
      modifier: Math.max(-price + 1, Math.min(100_000_000, Math.round(Number(v.modifier || 0)))),
      stock: Math.max(0, Math.min(1_000_000, Math.round(Number(v.stock || 0)))),
      sku: String(v.sku || "RPH-" + uid("").slice(0, 6).toUpperCase()).slice(0, 40),
    };
  });
  if (!variants.length) variants.push({ id: "v_standard", label: "Standard", colorName: "Standard", hex: "#e3e4e6", modifier: 0, stock: 0, sku: "RPH-STD" });
  const imgs = (Array.isArray(b.images) ? b.images : existing?.images || []).map(String).filter(Boolean).slice(0, 6);
  if (!imgs.length) return null;
  if (imgs.some((u: string) => (u.startsWith("data:") && u.length > MAX_DATA_URL_CHARS) || u.length > 4096)) return null;
  const compareAt = b.compareAt ? Math.round(Number(b.compareAt)) : (existing?.compareAt ?? null);
  return {
    ...(existing || {}), name,
    brand: String(b.brand || existing?.brand || "RUPHL").trim().slice(0, 80),
    category: String(b.category || existing?.category || "accessories").slice(0, 60),
    tagline: String(b.tagline || existing?.tagline || "").slice(0, 200),
    description: String(b.description || existing?.description || "").slice(0, 5000),
    price, compareAt: compareAt && compareAt > price ? compareAt : null,
    images: imgs.length ? imgs : ["https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=1200&auto=format&fit=crop"],
    variants,
    featured: Boolean(b.featured ?? existing?.featured), isNew: Boolean(b.isNew ?? existing?.isNew),
    specs: Array.isArray(b.specs) ? b.specs.filter((s: any) => s?.k && s?.v).slice(0, 30).map((s: any) => ({ k: String(s.k).slice(0, 60), v: String(s.v).slice(0, 300) })) : (existing?.specs || []),
    status: b.status || existing?.status || "ACTIVE",
  };
}

export async function uniqueSlug(name: string, products: any[]) {
  const base = slugify(name) || "product";
  let slug = base + "-" + uid("").slice(0, 4);
  while (products.some((p: any) => p.slug === slug)) slug = base + "-" + uid("").slice(0, 6);
  return slug;
}

// ---- Restricted product policy ----
// Products matching prohibited terms or categories are rejected automatically.
// Sellers cannot list these via any channel; admins can still remove flagged items.
const RESTRICTED_CATEGORIES = new Set(["weapons", "drugs", "tobacco", "adult"]);
const RESTRICTED_TERMS = [
  "counterfeit", "replica", "fake", "knockoff", "stolen", "unlicensed",
  "prescription", "controlled", "narcotic", "weapon", "gun", "firearm",
  "ammunition", "explosive", "tobacco", "cigarette", "vape", "e-cigarette"
];

export function isRestrictedProduct(product: any): string | null {
  const text = [
    product.name, product.brand, product.tagline, product.description,
    product.category
  ].filter(Boolean).join(" ").toLowerCase();

  for (const term of RESTRICTED_TERMS) {
    if (text.includes(term)) {
      return `Product contains restricted term: "${term}"`;
    }
  }

  if (product.category && RESTRICTED_CATEGORIES.has(String(product.category).toLowerCase())) {
    return `Product category "${product.category}" is restricted.`;
  }

  return null;
}
