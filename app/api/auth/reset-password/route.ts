import { dbGet, dbPut } from "@/lib/db";
import { ensureSeed } from "@/lib/data";
import { consumeAuthToken, hashPassword } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { clientIp, rateLimited, tooManyAttempts } from "@/lib/ratelimit";
import { audit } from "@/lib/audit";

export async function POST(req: Request) {
  if (rateLimited("reset:" + clientIp(req), 5)) return tooManyAttempts();
  await ensureSeed();
  const b = await body(req);
  const password = String(b.password || "");
  if (password.length < 8) return err("Password must be at least 8 characters.");
  const t = await consumeAuthToken("reset", String(b.token || ""));
  if (!t) return err("This reset link is invalid or has expired. Request a new one.", 400);
  const user = await dbGet("users", t.userId); if (!user) return err("Account not found.", 404);
  await dbPut("users", user.id, { ...user, passwordHash: hashPassword(password) });
  await audit(user.id, user.role, "auth.password_reset", "user", user.id, {});
  return ok({ message: "Password updated — sign in with your new password." });
}
