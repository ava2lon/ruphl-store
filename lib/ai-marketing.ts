// AI marketing assistant for sellers.
// Copy generation runs server-side. When OPENAI_API_KEY is configured the
// assistant is enhanced with OpenAI; otherwise it uses curated local copy
// templates so the feature works without any external credentials.
// The API key is read only here (server) and is never returned to the client.

import { dbAll } from "./db";
import { ensureSeed, getProducts } from "./data";

const OPENAI_MODEL = "gpt-4o-mini";

async function openaiChat(system: string, user: string): Promise<string | null> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  try {
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: OPENAI_MODEL,
        temperature: 0.7,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) return null;
    const j = await r.json();
    return j.choices?.[0]?.message?.content || null;
  } catch { return null; }
}

function capitalize(s: string) { return s.charAt(0).toUpperCase() + s.slice(1); }

export type MarketingAction =
  | "product_ad"
  | "social_caption"
  | "promo_description"
  | "campaign_strategy"
  | "campaign_ideas"
  | "recommend_products"
  | "platform_copy";

interface AssistantContext {
  productId?: string;
  productName?: string;
  productDescription?: string;
  price?: number;
  discountPercent?: number;
  campaignName?: string;
  campaignType?: string;
  audience?: string;
  platform?: "whatsapp" | "instagram" | "x" | "facebook" | "telegram" | "sms";
  tone?: "warm" | "bold" | "minimal" | "playful" | "premium";
  goal?: string;
  budget?: number;
}

const PLATFORM_HINT: Record<string, string> = {
  whatsapp: "Keep it short and conversational; WhatsApp reads like a personal message. Include the shop link.",
  instagram: "Add emojis and 3–5 relevant hashtags; make the first line a hook.",
  x: "Under 280 characters, punchy, one hashtag max.",
  facebook: "Friendly community tone, short paragraphs, include a clear call to action.",
  telegram: "Concise, plain text; can include a deep link to the product.",
};

export async function assistant(action: MarketingAction, ctx: AssistantContext): Promise<{ ok: true; result: any } | { ok: false; error: string }> {
  await ensureSeed();
  const ai = process.env.OPENAI_API_KEY ? "openai" : "local";

  if (action === "recommend_products") {
    const products = await getProducts({ limit: 100 });
    let list = products.products.filter((p: any) => p.status === "ACTIVE");
    if (ctx.productId) list = list.filter((p: any) => p.id !== ctx.productId);
    const events = (await dbAll("marketing_events")).filter((e: any) => e.eventType === "view" || e.eventType === "add_to_cart" || e.eventType === "purchase");
    const interest: Record<string, number> = {};
    for (const e of events) if (e.productId) interest[e.productId] = (interest[e.productId] || 0) + (e.eventType === "purchase" ? 5 : e.eventType === "add_to_cart" ? 2 : 1);
    list.sort((a: any, b: any) => (interest[b.id] || 0) - (interest[a.id] || 0) || Number(b.featured || false) - Number(a.featured || false));
    const picks = list.slice(0, 5).map((p: any) => ({
      productId: p.id, name: p.name, price: p.price, slug: p.slug,
      reason: interest[p.id] > 0 ? "Recent buyer interest on your store" : "Well suited for promotion (catalogue match)",
    }));
    return { ok: true, result: { picks, source: ai } };
  }

  const system = `You are RUPHL\u2019s AI marketing assistant. You write concise, persuasive marketing copy for a premium Nigerian marketplace. Never invent prices, stock, or promises the seller cannot keep. Do not include the user\u2019s API keys or secrets. Output only the copy requested, nothing else.`;
  const userPrompt = JSON.stringify({ action, ctx });

  const aiResult = ai === "openai"
    ? await openaiChat(system, `Task: ${action}. Context: ${userPrompt}. Return a JSON object with keys appropriate to the task: headline, body, cta, hashtags, platform.`)
    : null;

  const local = () => {
    const name = ctx.productName || "this product";
    const desc = ctx.productDescription || "";
    const price = ctx.price != null ? `\u20a6${Number(ctx.price).toLocaleString("en-NG")}` : "";
    const disc = ctx.discountPercent ? ` ${ctx.discountPercent}% off` : "";
    const campaign = ctx.campaignName || "your campaign";
    const tone = ctx.tone || "minimal";
    const platform = ctx.platform || "whatsapp";

    if (action === "product_ad") {
      const headline = capitalize(name) + (disc ? ` — ${disc} off` : "");
      const body = `Discover ${name}. ${desc ? desc + " " : ""}Premium quality, available now on RUPHL.${price ? ` ${price}.` : ""}`;
      return { headline, body: `${headline}\n\n${body}`, cta: "Shop now", hashtags: ["#RUPHL", "#ShopPremium"] };
    }
    if (action === "social_caption") {
      const hook = tone === "bold" ? `Introducing ${name}.` : tone === "playful" ? `Meet your new favourite — ${name}.` : `Discover ${name}.`;
      return { caption: `${hook}${desc ? ` ${desc}` : ""}${price ? ` — ${price}.` : ""}\n\nTap the link to shop.${PLATFORM_HINT[platform] || ""}\n\n#RUPHL #${String(name).replace(/\s+/g, "")} #${platform}`,
        platform, tone };
    }
    if (action === "promo_description") {
      return { description: `Save with ${campaign}: ${disc || "special pricing"} on ${name}.${price ? ` Now ${price}.` : ""} Limited time — shop before it ends.`, campaign };
    }
    if (action === "campaign_strategy") {
      return {
        strategy: `Focus ${campaign} on your best-selling products. Run it for 7–14 days with a clear expiry, promote it through WhatsApp and Instagram first, then measure add-to-cart and conversion before scaling.`,
        tactics: ["Start with your top 3 products", "Use a unique coupon code per channel", "Post reminders 2 days before expiry", "Re-target viewers who did not buy"],
      };
    }
    if (action === "campaign_ideas") {
      return {
        ideas: [
          { title: "Weekend Flash Sale", description: "48-hour percent discount on selected products, promoted via WhatsApp status." },
          { title: "New Arrival Drop", description: "Notify wishlisted customers when new products land." },
          { title: "Bundle Offer", description: "Buy 2, get 10% off across a category." },
          { title: "Loyal Customer Reward", description: "Repeat-customer offer for buyers with 2+ paid orders." },
        ],
      };
    }
    // platform_copy
    const base = `${name}${desc ? ": " + desc : ""}${price ? ` — ${price}` : ""}${disc ? disc : ""}`;
    const copies: Record<string, string> = {
      whatsapp: `Hey! ${base} 🛍️ Link: `,
      instagram: `${capitalize(name)} ${disc ? "✨" : ""} ${desc || ""} ${price ? `\u20a6${Number(ctx.price).toLocaleString("en-NG")}` : ""} #RUPHL #ShopPremium Link in bio.`,
      x: `${name} — ${disc || "New"}. ${price ? `\u20a6${Number(ctx.price).toLocaleString("en-NG")}` : ""} #RUPHL`,
      facebook: `Discover ${name}. ${desc || ""} Available now at ${price ? "a special price" : ""}. Tap to shop.`,
      telegram: `${name}${disc ? ` — ${disc} off` : ""}. ${price ? `\u20a6${Number(ctx.price).toLocaleString("en-NG")}` : ""}.`,
    };
    return { copies, platform };
  };

  const result = ai === "openai" && aiResult ? { result: { raw: aiResult, source: "openai" } } : { result: { ...local(), source: "local" } };
  return { ok: true, ...result };
}

export async function listActions(): Promise<MarketingAction[]> {
  return ["product_ad", "social_caption", "promo_description", "campaign_strategy", "campaign_ideas", "recommend_products", "platform_copy"];
}
