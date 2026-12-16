// Image storage. When Supabase is configured (SUPABASE_URL +
// SUPABASE_SERVICE_ROLE_KEY), uploads go to Supabase Storage and a public URL
// is returned. Otherwise callers fall back to a validated inline data URL.
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const IMAGE_MIME_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"];

export const storageConfigured = () => Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

export function validateImage(mime: string, sizeBytes: number): string | null {
  if (!IMAGE_MIME_TYPES.includes(mime)) return "Only PNG, JPEG, WebP, GIF or AVIF images are supported.";
  if (sizeBytes > MAX_IMAGE_BYTES) return "Image must be 2MB or smaller.";
  return null;
}

export async function uploadImage(opts: { name: string; mime: string; buffer: Buffer }): Promise<string | null> {
  const base = process.env.SUPABASE_URL; const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) return null;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "product-images";
  const ext = (opts.mime.split("/")[1] || "jpg").replace("jpeg", "jpg");
  const path = `products/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
  const res = await fetch(`${base.replace(/\/$/, "")}/storage/v1/object/${bucket}/${path}`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${key}`, apikey: key, "Content-Type": opts.mime, "x-upsert": "false" },
    body: new Uint8Array(opts.buffer),
  });
  if (!res.ok) throw new Error(`Storage upload failed (${res.status}).`);
  return `${base.replace(/\/$/, "")}/storage/v1/object/public/${bucket}/${path}`;
}
