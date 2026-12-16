import { dbGet, dbPut } from "@/lib/db";
import { ensureSeed, getCart, saveCart } from "@/lib/data";
import { getSessionUser, getGuestId } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";

async function ownerKey() { const u = await getSessionUser(); return u ? "user:" + u.id : "guest:" + await getGuestId(); }
async function rawCart(key: string) { const c = await dbGet("carts", key); return (c?.items || []) as any[]; }
export async function GET() { await ensureSeed(); return ok(await getCart(await ownerKey())); }
export async function POST(req: Request) {
  await ensureSeed(); const b = await body(req);
  const productId = String(b.productId || ""); const qty = Math.max(1, Math.round(Number(b.qty || 1)));
  const p = await dbGet("products", productId); if (!p || p.status !== "ACTIVE") return err("Product is not available.", 404);
  const variant = (p.variants || []).find((v: any) => v.id === b.variantId) || (p.variants || []).find((v: any) => v.stock > 0) || p.variants?.[0];
  if (!variant) return err("This product has no purchasable options.", 400);
  const key = await ownerKey(); const items = await rawCart(key);
  const found = items.find(i => i.productId === productId && i.variantId === variant.id);
  const newQty = (found?.qty || 0) + qty;
  if (newQty > variant.stock) return err(`Only ${variant.stock} in stock for this option.`, 409);
  if (found) found.qty = newQty; else items.push({ productId, variantId: variant.id, qty });
  return ok(await saveCart(key, items));
}
export async function PATCH(req: Request) {
  await ensureSeed(); const b = await body(req);
  const key = await ownerKey(); const items = await rawCart(key);
  const it = items.find(i => i.productId === b.productId && i.variantId === b.variantId); if (!it) return err("Item not in bag.", 404);
  const qty = Math.round(Number(b.qty || 0));
  if (qty <= 0) return ok(await saveCart(key, items.filter(i => i !== it)));
  const p = await dbGet("products", String(b.productId)); const v = p?.variants?.find((x: any) => x.id === b.variantId);
  if (v && qty > v.stock) return err(`Only ${v.stock} in stock.`, 409);
  it.qty = qty; return ok(await saveCart(key, items));
}
export async function DELETE(req: Request) {
  await ensureSeed(); const b = await body(req);
  const key = await ownerKey(); const items = (await rawCart(key)).filter(i => !(i.productId === b.productId && i.variantId === b.variantId));
  return ok(await saveCart(key, items));
}
