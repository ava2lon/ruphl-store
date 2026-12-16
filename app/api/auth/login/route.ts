import { dbAll } from "@/lib/db";
import { ensureSeed, publicUser } from "@/lib/data";
import { verifyPassword, setSession } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { clientIp, rateLimited, tooManyAttempts } from "@/lib/ratelimit";
export async function POST(req: Request) {
  if (rateLimited("login:" + clientIp(req), 20)) return tooManyAttempts();
  await ensureSeed();
  const b = await body(req);
  const email = String(b.email || "").trim().toLowerCase(); const password = String(b.password || "");
  const user = (await dbAll("users")).find((u: any) => u.email === email);
  if (!user || !verifyPassword(password, user.passwordHash)) return err("Email or password is incorrect.", 401);
  await setSession(user.id);
  return ok({ user: publicUser(user) });
}
