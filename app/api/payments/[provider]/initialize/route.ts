import { dbGet, dbPut } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { clientIp, rateLimited, tooManyAttempts } from "@/lib/ratelimit";
import { ensureSeed } from "@/lib/data";
import { err, ok, body } from "@/lib/api";
import { paystackInitialize, flutterwaveInitialize, providerConfigured, type Provider } from "@/lib/payments";
export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  await ensureSeed(); const { provider } = await params;
  if (provider !== "paystack" && provider !== "flutterwave") return err("Unknown payment provider.", 404);
  if (rateLimited("pay-init:" + clientIp(req), 10)) return tooManyAttempts();
  const b = await body(req); const order = await dbGet("orders", String(b.orderId || ""));
  if (!order) return err("Order not found.", 404);
  if (order.status !== "PENDING_PAYMENT") return err("This order is not awaiting payment.", 409);
  const sessionUser = await getSessionUser();
  if (sessionUser && sessionUser.role !== "ADMIN" && order.userId !== sessionUser.id) return err("This order belongs to another account.", 403);
  if (!providerConfigured(provider as Provider)) return err(`Payments via ${provider} are not configured yet. Add the server-side ${provider === "paystack" ? "PAYSTACK_SECRET_KEY" : "FLUTTERWAVE_SECRET_KEY"} environment variable — no charge has been made and your order is saved as pending.`, 503);
  const origin = new URL(req.url).origin;
  const redirectUrl = `${origin}/checkout/success?orderId=${order.id}&provider=${provider}`;
  try {
    if (provider === "paystack") {
      const d = await paystackInitialize({ email: order.email, amountKobo: Math.round(order.total * 100), reference: order.payment.reference, redirectUrl });
      await dbPut("orders", order.id, { ...order, payment: { ...order.payment, provider } });
      return ok({ authorization_url: d.authorization_url, reference: d.reference });
    }
    const d = await flutterwaveInitialize({ email: order.email, amountNGN: order.total, reference: order.payment.reference, redirectUrl, name: order.userName });
    await dbPut("orders", order.id, { ...order, payment: { ...order.payment, provider } });
    return ok({ authorization_url: d.link, reference: order.payment.reference });
  } catch (e: any) { return err(e.message || "Payment initialization failed.", 502); }
}
