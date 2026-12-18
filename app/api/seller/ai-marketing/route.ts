import { ensureSeed, getSellerForUser } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { rateLimited, clientIp } from "@/lib/ratelimit";
import { assistant, listActions, type MarketingAction } from "@/lib/ai-marketing";
import { audit } from "@/lib/audit";

export async function GET() {
  await ensureSeed();
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return err("Seller access required.", 403);
  const actions = await listActions();
  return ok({ actions, ai: process.env.OPENAI_API_KEY ? "openai" : "local" });
}

export async function POST(req: Request) {
  await ensureSeed();
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return err("Seller access required.", 403);
  const seller = await getSellerForUser(user.id);
  if (!seller) return err("Seller profile not found.", 404);
  if (rateLimited(`ai:${user.id}`, 30)) return err("Too many requests — please wait a moment.", 429);

  const b = await body(req);
  const action = b.action as MarketingAction;
  const valid = ["product_ad", "social_caption", "promo_description", "campaign_strategy", "campaign_ideas", "recommend_products", "platform_copy"];
  if (!action || !valid.includes(action)) return err("Invalid action.", 400);

  const ctx: any = {
    productId: b.productId || undefined,
    productName: b.productName || undefined,
    productDescription: b.productDescription || undefined,
    price: b.price ? Number(b.price) : undefined,
    discountPercent: b.discountPercent ? Number(b.discountPercent) : undefined,
    campaignName: b.campaignName || undefined,
    campaignType: b.campaignType || undefined,
    audience: b.audience || undefined,
    platform: b.platform,
    tone: b.tone,
    goal: b.goal || undefined,
    budget: b.budget ? Number(b.budget) : undefined,
  };

  const result = await assistant(action, ctx);
  if (!result.ok) return err(result.error, 400);

  await audit(user.id, user.role, "seller.ai_marketing", "ai_marketing", action, { action, platform: ctx.platform });
  return ok({ result: result.result });
}
