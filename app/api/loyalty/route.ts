import { ensureSeed, getSettings } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok } from "@/lib/api";
import { getLoyaltyProfile } from "@/lib/loyalty";

export async function GET() {
  await ensureSeed();
  const u = await getSessionUser();
  if (!u) return err("Sign in required.", 401);
  const profile = await getLoyaltyProfile(u.id, await getSettings());
  if (!profile) return err("User not found.", 404);
  return ok({ loyalty: profile });
}
