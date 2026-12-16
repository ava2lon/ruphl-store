import { dbGet, dbPut } from "@/lib/db";
import { ensureSeed } from "@/lib/data";
import { consumeAuthToken } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { audit } from "@/lib/audit";

export async function POST(req: Request) {
  await ensureSeed();
  const b = await body(req);
  const t = await consumeAuthToken("verify", String(b.token || ""));
  if (!t) return err("This verification link is invalid or has expired.", 400);
  const user = await dbGet("users", t.userId); if (!user) return err("Account not found.", 404);
  await dbPut("users", user.id, { ...user, emailVerified: true, verifiedAt: new Date().toISOString() });
  await audit(user.id, user.role, "auth.email_verified", "user", user.id, {});
  return ok({ message: "Email verified." });
}
