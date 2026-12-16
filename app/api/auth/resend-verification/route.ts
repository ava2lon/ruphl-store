import { dbGet } from "@/lib/db";
import { ensureSeed } from "@/lib/data";
import { createAuthToken, exposeDevTokens, getSessionUser } from "@/lib/auth";
import { err, ok } from "@/lib/api";
import { clientIp, rateLimited, tooManyAttempts } from "@/lib/ratelimit";
import { sendEmail } from "@/lib/mail";

export async function POST(req: Request) {
  await ensureSeed();
  const user = await getSessionUser(); if (!user) return err("Sign in required.", 401);
  if (rateLimited("resend-verify:" + clientIp(req) + ":" + user.id, 3)) return tooManyAttempts();
  const full = await dbGet("users", user.id); if (!full) return err("User not found.", 404);
  if (full.emailVerified) return ok({ message: "Email already verified." });
  const t = await createAuthToken("verify", user.id);
  const origin = new URL(req.url).origin;
  await sendEmail({ to: full.email, subject: "Verify your RUPHL email", text: `Verify your email to secure your RUPHL account:\n${origin}/auth/verify-email?token=${t.raw}\n\nThis link expires in 24 hours.` });
  return ok({ message: "Verification email sent.", ...(exposeDevTokens() ? { devVerificationToken: t.raw } : {}) });
}
