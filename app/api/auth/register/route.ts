import { dbAll, dbPut } from "@/lib/db";
import { ensureSeed } from "@/lib/data";
import { hashPassword, setSession, createAuthToken, exposeDevTokens } from "@/lib/auth";
import { clientIp, rateLimited, tooManyAttempts } from "@/lib/ratelimit";
import { sendEmail } from "@/lib/mail";
import { audit } from "@/lib/audit";
import { err, ok, body } from "@/lib/api";
import { uid, slugify } from "@/lib/pricing";
export async function POST(req: Request) {
  if (rateLimited("register:" + clientIp(req), 5)) return tooManyAttempts();
  await ensureSeed();
  const b = await body(req);
  const email = String(b.email || "").trim().toLowerCase(); const name = String(b.name || "").trim(); const password = String(b.password || "");
  if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return err("Enter your name and a valid email address.");
  if (password.length < 8) return err("Password must be at least 8 characters.");
  const role = b.role === "seller" ? "SELLER" : "BUYER";
  const users = await dbAll("users");
  if (users.some((u: any) => u.email === email)) return err("An account with this email already exists. Sign in instead.", 409);
  const id = uid("u");
  const user: any = { id, name, email, passwordHash: hashPassword(password), role, emailVerified: false, phone: String(b.phone || ""), address: null, wishlist: [], createdAt: new Date().toISOString() };
  const refCode = String(b.referredBy || b.ref || "").trim().toUpperCase();
  if (refCode) {
    const { referralCodeFor } = await import("@/lib/loyalty");
    const referrer = users.find((u: any) => (u.referralCode ? u.referralCode === refCode : referralCodeFor(u) === refCode) && u.email !== email);
    if (referrer) user.referredByUserId = referrer.id;
  }
  await dbPut("users", id, user);
  let seller = null;
  if (role === "SELLER") {
    const storeName = String(b.storeName || "").trim() || name + "'s Store";
    seller = { id: uid("s"), userId: id, storeName, slug: slugify(storeName) + "-" + id.slice(-4), description: String(b.description || ""), status: "PENDING", createdAt: new Date().toISOString() };
    await dbPut("sellers", seller.id, seller);
  }
  const vt = await createAuthToken("verify", id);
  const origin = new URL(req.url).origin;
  await sendEmail({ to: email, subject: "Verify your RUPHL email", text: `Welcome to RUPHL, ${name}.\n\nVerify your email to secure your account:\n${origin}/auth/verify-email?token=${vt.raw}\n\nThis link expires in 24 hours.` });
  await audit(id, role, "auth.registered", "user", id, {});
  await setSession(id);
  return ok({ user: { id, name, email, role, emailVerified: false, wishlist: [] }, seller, ...(exposeDevTokens() ? { devVerificationToken: vt.raw } : {}) }, 201);
}
