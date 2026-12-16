import { dbAll } from "@/lib/db";
import { ensureSeed } from "@/lib/data";
import { createAuthToken, exposeDevTokens } from "@/lib/auth";
import { ok, body } from "@/lib/api";
import { clientIp, rateLimited, tooManyAttempts } from "@/lib/ratelimit";
import { sendEmail } from "@/lib/mail";
import { audit } from "@/lib/audit";

export async function POST(req: Request) {
  await ensureSeed();
  const b = await body(req);
  const email = String(b.email || "").trim().toLowerCase();
  if (rateLimited(`forgot:${clientIp(req)}:${email}`, 3)) return tooManyAttempts();
  const user = (await dbAll("users")).find((u: any) => u.email === email);
  // Always respond the same way so account existence is not leaked.
  if (user) {
    const t = await createAuthToken("reset", user.id);
    const origin = new URL(req.url).origin;
    await sendEmail({ to: email, subject: "Reset your RUPHL password", text: `We received a request to reset your RUPHL password.\n\nReset it here (link expires in 1 hour):\n${origin}/auth/reset-password?token=${t.raw}\n\nIf you did not request this, ignore this email.` });
    await audit(user.id, user.role, "auth.reset_requested", "user", user.id, {});
    return ok({ message: "If an account exists for that email, a password reset link has been sent.", ...(exposeDevTokens() ? { devResetToken: t.raw } : {}) });
  }
  return ok({ message: "If an account exists for that email, a password reset link has been sent." });
}
