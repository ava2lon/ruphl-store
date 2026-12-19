// Shared product input sanitisation for create/update. Only whitelisted
// fields survive — sellers can never inject ownership, rating or stock
// fields directly; stock changes are diffed into inventory movements.
import { uid, slugify } from "./pricing";
import { MAX_IMAGE_BYTES } from "./storage";

const MAX_DATA_URL_CHARS = Math.ceil(MAX_IMAGE_BYTES * 1.4) + 128;

// ---- Digital product file validation ----
const MAX_FILE_BYTES = 100 * 1024 * 1024; // 100MB max for digital files
const ALLOWED_FILE_MIMES = [
  "application/pdf",
  "application/zip",
  "application/x-zip-compressed",
  "application/epub+zip",
  "application/vnd.amazon.ebook",
  "application/vnd.oasis.opendocument.text",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/avif",
  "audio/mpeg",
  "audio/wav",
  "video/mp4",
  "text/plain",
  "text/csv",
  "application/json",
  "application/javascript",
  "application/x-python-code",
  "application/octet-stream",
];

export function validateDigitalFile(mime: string, sizeBytes: number): string | null {
  if (!ALLOWED_FILE_MIMES.includes(mime)) return "This file type is not supported for digital downloads.";
  if (sizeBytes > MAX_FILE_BYTES) return "File must be 100MB or smaller.";
  return null;
}

export const PRODUCT_TYPES = ["physical", "digital"] as const;
export type ProductType = (typeof PRODUCT_TYPES)[number];

export function cleanProduct(b: any, existing?: any) {
  const name = String(b.name || existing?.name || "").trim().slice(0, 160); if (!name) return null;
  const price = Math.round(Number(b.price || existing?.price || 0)); if (!(price > 0) || price > 100_000_000) return null;
  const productType = b.productType || existing?.productType || "physical";
  if (!PRODUCT_TYPES.includes(productType)) return null;

  // Validate type-specific fields
  if (productType === "digital") {
    const fileUrl = String(b.fileUrl || existing?.fileUrl || "").trim();
    const fileMime = String(b.fileMime || existing?.fileMime || "").trim();
    const fileSize = Number(b.fileSize || existing?.fileSize || 0);
    const downloadLimit = Number(b.downloadLimit || existing?.downloadLimit || 0);
    const downloadExpiry = b.downloadExpiry || existing?.downloadExpiry || null;

    if (!fileUrl) return null; // Digital products require a file
    if (!fileUrl.startsWith("https://") && !fileUrl.startsWith("data:")) return null; // Secure URL required
    if (!fileMime || !ALLOWED_FILE_MIMES.includes(fileMime)) return null;
    if (!(fileSize > 0) || fileSize > MAX_FILE_BYTES) return null;
    if (downloadLimit && !(downloadLimit > 0)) return null;
    if (downloadExpiry && new Date(downloadExpiry).getTime() <= Date.now()) return null;
  } else {
    // Physical products require variants with stock
    const rawVariants = (Array.isArray(b.variants) && b.variants.length ? b.variants : existing?.variants || []).slice(0, 24);
    if (!rawVariants.length) return null;
  }

  const rawVariants = productType === "digital"
    ? [{ id: "v_digital", label: "Digital Download", colorName: "Digital", hex: "#6366f1", modifier: 0, stock: 1_000_000, sku: "RPH-DIG-" + uid("").slice(0, 6).toUpperCase() }]
    : (Array.isArray(b.variants) && b.variants.length ? b.variants : existing?.variants || []).slice(0, 24);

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
      weightG: v.weightG ? Math.round(Number(v.weightG)) : (productType === "physical" ? undefined : undefined),
      dimensions: v.dimensions ? { ...v.dimensions } : undefined,
    };
  });
  if (!variants.length) variants.push({ id: "v_standard", label: "Standard", colorName: "Standard", hex: "#e3e4e6", modifier: 0, stock: 0, sku: "RPH-STD" });

  const imgs = (Array.isArray(b.images) ? b.images : existing?.images || []).map(String).filter(Boolean).slice(0, 6);
  if (!imgs.length) return null;
  if (imgs.some((u: string) => (u.startsWith("data:") && u.length > MAX_DATA_URL_CHARS) || u.length > 4096)) return null;

  const compareAt = b.compareAt ? Math.round(Number(b.compareAt)) : (existing?.compareAt ?? null);

  const base: any = {
    ...(existing || {}), name,
    productType,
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

  if (productType === "digital") {
    base.fileUrl = String(b.fileUrl || existing?.fileUrl || "").trim();
    base.fileMime = String(b.fileMime || existing?.fileMime || "").trim();
    base.fileSize = Math.round(Number(b.fileSize || existing?.fileSize || 0));
    base.fileName = String(b.fileName || existing?.fileName || "download").trim().slice(0, 120);
    base.downloadLimit = Number(b.downloadLimit || existing?.downloadLimit || 0) || undefined;
    base.downloadExpiry = b.downloadExpiry || existing?.downloadExpiry || null;
    base.downloadsAllowed = productType === "digital" ? true : undefined;
  } else {
    base.sku = String(b.sku || existing?.sku || "").trim().slice(0, 80) || undefined;
    base.weightG = Number(b.weightG || existing?.weightG || 0) || undefined;
    base.dimensions = b.dimensions || existing?.dimensions || undefined;
    base.requiresShipping = true;
  }

  return base;
}

export async function uniqueSlug(name: string, products: any[]) {
  const base = slugify(name) || "product";
  let slug = base + "-" + uid("").slice(0, 4);
  while (products.some((p: any) => p.slug === slug)) slug = base + "-" + uid("").slice(0, 6);
  return slug;
}

// ---- Restricted product policy ----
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
