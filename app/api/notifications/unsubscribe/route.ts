import { dbGet, dbPut } from "@/lib/db";
import { verifyUnsubscribeToken } from "@/lib/notify";
import { audit } from "@/lib/audit";

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") || "";
  const userId = verifyUnsubscribeToken(token);
  const page = (title: string, msg: string) => new Response(`<!doctype html><title>${title}</title><body style="font-family:-apple-system,sans-serif;max-width:480px;margin:60px auto;text-align:center;color:#1d1d1f"><h1 style="font-size:24px">${title}</h1><p style="color:#6e6e73">${msg}</p></body>`, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  if (!userId) return page("Invalid link", "This unsubscribe link is invalid or has expired. You can manage preferences in your RUPHL account.");
  const user = await dbGet("users", userId);
  if (!user) return page("Account not found", "We could not find the account for this link.");
  await dbPut("users", userId, { ...user, notificationPrefs: { ...(user.notificationPrefs || {}), marketing: false, emailMarketing: false } });
  await audit(userId, user.role, "notifications.unsubscribed", "user", userId, {});
  return page("You’re unsubscribed", "Marketing emails are off. Essential order and payment updates will still be sent.");
}
