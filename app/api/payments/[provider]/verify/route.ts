import { dbGet, dbAll } from "@/lib/db";
import { ensureSeed, markOrderPaid } from "@/lib/data";
import { err, ok, body } from "@/lib/api";
import { paystackVerify, flutterwaveVerify, providerConfigured } from "@/lib/payments";
export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  await ensureSeed(); const { provider } = await params;
  const b = await body(req);
  if (!providerConfigured(provider as any)) return err("Payment provider is not configured.", 503);
  let result: any; let order: any;
  try {
    if (provider === "paystack") {
      const reference = String(b.reference || b.trxref || "");
      if (!reference) return err("Missing payment reference.");
      result = await paystackVerify(reference);
      order = (await dbAll("orders")).find((o: any) => o.payment?.reference === reference);
    } else if (provider === "flutterwave") {
      const txId = String(b.transaction_id || b.transactionId || "");
      if (!txId) return err("Missing Flutterwave transaction id.");
      result = await flutterwaveVerify(txId);
      order = (await dbAll("orders")).find((o: any) => o.payment?.reference === result.reference);
    } else return err("Unknown provider.", 404);
  } catch (e: any) { return err(e.message || "Verification failed.", 502); }
  if (!order) return err("Order not found for this payment.", 404);
  const amountOk = provider === "paystack" ? result.amountKobo === Math.round(order.total * 100) && result.currency === "NGN" : Number(result.amountNGN) === Number(order.total) && result.currency === "NGN";
  if (!result.success || !amountOk) return err("Payment could not be verified for this order amount.", 402);
  const updated = await markOrderPaid(order, provider, order.payment.reference);
  return ok({ order: updated, verified: true });
}
