import { ensureSeed } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { validateImage, uploadImage, storageConfigured, MAX_IMAGE_BYTES } from "@/lib/storage";

// Accepts { name, mime, dataUrl } or { name, mime, dataBase64 } (<=2MB).
// With Supabase configured the image is stored there and a public URL is
// returned; otherwise the validated data URL is returned for inline storage
// in the product record (same behaviour the seller form used previously).
export async function POST(req: Request) {
  await ensureSeed();
  const user = await getSessionUser();
  if (!user) return err("Sign in required.", 401);
  if (user.role !== "SELLER" && user.role !== "ADMIN") return err("Only sellers can upload product images.", 403);
  const b = await body(req);
  let mime = String(b.mime || ""); let b64 = String(b.dataBase64 || "");
  if (!b64 && typeof b.dataUrl === "string" && b.dataUrl.startsWith("data:")) {
    const comma = b.dataUrl.indexOf(",");
    const header = comma > 0 ? b.dataUrl.slice(5, comma) : ""; // after "data:"
    if (!header.endsWith(";base64")) return err("Invalid image data.");
    mime = header.slice(0, -";base64".length); b64 = b.dataUrl.slice(comma + 1);
  }
  if (!b64) return err("No image data provided.");
  const buffer = Buffer.from(b64, "base64");
  const invalid = validateImage(mime, buffer.length);
  if (invalid) return err(invalid);
  if (storageConfigured()) {
    try {
      const url = await uploadImage({ name: String(b.name || "image"), mime, buffer });
      if (url) return ok({ url, storage: "supabase" });
    } catch (e: any) { return err(e.message || "Image upload failed.", 502); }
  }
  if (buffer.length > MAX_IMAGE_BYTES) return err("Image must be 2MB or smaller.");
  return ok({ url: `data:${mime};base64,${b64}`, storage: "inline" });
}
