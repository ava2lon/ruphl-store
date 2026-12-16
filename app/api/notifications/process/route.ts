import { ensureSeed } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok } from "@/lib/api";
import { retryQueuedNotifications } from "@/lib/notify";

// Retry queued notification emails. Authorized for admins, or by cron secret
// (Vercel Cron sends Authorization: Bearer $CRON_SECRET).
export async function POST(req: Request) {
  await ensureSeed();
  const user = await getSessionUser();
  const cronSecret = process.env.CRON_SECRET;
  const header = req.headers.get("authorization") || "";
  const byCron = Boolean(cronSecret) && header === `Bearer ${cronSecret}`;
  if (!byCron && user?.role !== "ADMIN") return err("Admin or cron authorization required.", 403);
  return ok(await retryQueuedNotifications());
}
