import { ensureSeed } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { recordEvent, EVENT_TYPES } from "@/lib/discovery";
import { clientIp, rateLimited, tooManyAttempts } from "@/lib/ratelimit";

export async function POST(req: Request) {
  await ensureSeed();
  if (rateLimited("events:" + clientIp(req), 240)) return tooManyAttempts();
  const b = await body(req);
  const type = String(b.type || "");
  if (!(EVENT_TYPES as readonly string[]).includes(type)) return err("Unknown event type.");
  const u = await getSessionUser().catch(() => null);
  const rec = await recordEvent({ type, userId: u?.id || "", productId: String(b.productId || ""), q: String(b.q || ""), sessionId: String(b.sessionId || "") });
  return ok({ recorded: !!rec }, 201);
}
