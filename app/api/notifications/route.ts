import { dbAll, dbPut } from "@/lib/db";
import { ensureSeed } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { listNotificationsFor } from "@/lib/notify";

export async function GET() {
  await ensureSeed();
  const user = await getSessionUser(); if (!user) return err("Sign in required.", 401);
  const notifications = await listNotificationsFor(user, 30);
  return ok({ notifications, unread: notifications.filter((n: any) => !n.read).length });
}
export async function PATCH(req: Request) {
  await ensureSeed();
  const user = await getSessionUser(); if (!user) return err("Sign in required.", 401);
  const b = await body(req);
  const mine = await listNotificationsFor(user, 200);
  if (b.all) { for (const n of mine.filter((x: any) => !x.read)) await dbPut("notifications", n.id, { ...n, read: true }); return ok({ done: true }); }
  const n = mine.find((x: any) => x.id === String(b.id || ""));
  if (!n) return err("Notification not found.", 404);
  await dbPut("notifications", n.id, { ...n, read: true });
  return ok({ done: true });
}
