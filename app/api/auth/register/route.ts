import { dbAll, dbPut } from "@/lib/db";
import { ensureSeed } from "@/lib/data";
import { hashPassword, setSession } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { uid, slugify } from "@/lib/pricing";
export async function POST(req: Request) {
  await ensureSeed();
  const b = await body(req);
  const email = String(b.email || "").trim().toLowerCase(); const name = String(b.name || "").trim(); const password = String(b.password || "");
  if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return err("Enter your name and a valid email address.");
  if (password.length < 8) return err("Password must be at least 8 characters.");
  const role = b.role === "seller" ? "SELLER" : "BUYER";
  const users = await dbAll("users");
  if (users.some((u: any) => u.email === email)) return err("An account with this email already exists. Sign in instead.", 409);
  const id = uid("u");
  const user = { id, name, email, passwordHash: hashPassword(password), role, phone: String(b.phone || ""), address: null, wishlist: [], createdAt: new Date().toISOString() };
  await dbPut("users", id, user);
  let seller = null;
  if (role === "SELLER") {
    const storeName = String(b.storeName || "").trim() || name + "'s Store";
    seller = { id: uid("s"), userId: id, storeName, slug: slugify(storeName) + "-" + id.slice(-4), description: String(b.description || ""), status: "PENDING", createdAt: new Date().toISOString() };
    await dbPut("sellers", seller.id, seller);
  }
  await setSession(id);
  return ok({ user: { id, name, email, role, wishlist: [] }, seller }, 201);
}
