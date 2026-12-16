import { dbAll, dbGet, dbPut } from "@/lib/db";
import { recordPayment } from "@/lib/data";
import { finalizeRefund } from "@/lib/finance";
import { notify, notifyRefundParties } from "@/lib/notify";
import { ensureSeed, markOrderPaid } from "@/lib/data";
import { err, ok } from "@/lib/api";
import { paystackWebhookValid, flutterwaveVerify } from "@/lib/payments";
export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  await ensureSeed(); const { provider } = await params;
  const raw = await req.text();
  let evt: any = {}; try { evt = JSON.parse(raw); } catch {}
  if (provider === "paystack") {
    if (!paystackWebhookValid(raw, req.headers.get("x-paystack-signature"))) return err("Invalid signature.", 401);
    if (evt.event === "refund.success") {
      const txRef = evt.data?.transaction?.reference || evt.data?.reference;
      const refund = (await dbAll("refunds")).find((r: any) => r.status === "initiated" && (r.reference === txRef || (r.orderId && txRef && r.reference === txRef)));
      const anyRefund = refund || (await dbAll("refunds")).find((r: any) => r.status === "initiated" && orderRefMatches(r, txRef));
      if (anyRefund) { const ord = await dbGet("orders", anyRefund.orderId); if (ord) { const done = await finalizeRefund(anyRefund, ord, { actorRole: "SYSTEM" }); await notifyRefundParties(done.order, `Refund completed — order ${done.order.id.slice(0, 12)}…`, `Your refund of NGN ${Number(done.refund.amount).toLocaleString("en-NG")} was confirmed by Paystack.`); } }
      return ok({ received: true });
    }
    if (evt.event === "charge.failed" || evt.event === "charge.abandoned") {
      const reference = evt.data?.reference; const order = (await dbAll("orders")).find((o: any) => o.payment?.reference === reference);
      if (order) {
        await recordPayment("paystack", reference, order, evt.event === "charge.failed" ? "failed" : "pending");
        await notify({ userId: String(order.userId || "").startsWith("u_") ? order.userId : "", email: order.email, type: "payment_failed", title: `Payment ${evt.event === "charge.failed" ? "failed" : "was abandoned"} — order ${order.id.slice(0, 12)}…`, body: `Your payment for order ${order.id} ${evt.event === "charge.failed" ? "failed" : "was abandoned before completion"}. No charge was completed; you can retry payment from your account.`, orderId: order.id });
      }
      return ok({ received: true });
    }
    if (evt.event !== "charge.success") return ok({ received: true });
    const reference = evt.data?.reference; const amount = evt.data?.amount;
    const order = (await dbAll("orders")).find((o: any) => o.payment?.reference === reference);
    if (!order) return ok({ received: true });
    if (amount !== Math.round(order.total * 100)) return err("Amount mismatch.", 402);
    const eventId = `paystack_${String(reference).replace(/[^A-Za-z0-9_-]/g, "")}_${String(evt.event || "charge")}`;
    if (await dbGet("webhook_events", eventId)) return ok({ received: true, duplicate: true });
    await dbPut("webhook_events", eventId, { id: eventId, provider, eventKey: eventId, eventType: String(evt.event), reference: String(reference), orderId: order.id, processedAt: new Date().toISOString() });
    await markOrderPaid(order, "paystack", reference); return ok({ received: true });
  }
  if (provider === "flutterwave") {
    const secretHash = process.env.FLUTTERWAVE_WEBHOOK_SECRET;
    if (secretHash && req.headers.get("verif-hash") !== secretHash) return err("Invalid signature.", 401);
    const txId = evt?.data?.id || evt?.id; if (!txId) return ok({ received: true });
    const eventId = `flutterwave_${txId}`;
    if (await dbGet("webhook_events", eventId)) return ok({ received: true, duplicate: true });
    try {
      const v: any = await flutterwaveVerify(String(txId));
      const order = (await dbAll("orders")).find((o: any) => o.payment?.reference === v.reference);
      await dbPut("webhook_events", eventId, { id: eventId, provider, eventKey: eventId, eventType: String(evt?.event || "charge.completed"), reference: String(v.reference || ""), orderId: order?.id || "", processedAt: new Date().toISOString() });
      if (order && v.success && Number(v.amountNGN) === Number(order.total)) await markOrderPaid(order, "flutterwave", v.reference);
      else if (order && !v.success) { await recordPayment("flutterwave", v.reference, order, "failed"); await notify({ userId: String(order.userId || "").startsWith("u_") ? order.userId : "", email: order.email, type: "payment_failed", title: `Payment failed — order ${order.id.slice(0, 12)}…`, body: `Your Flutterwave payment for order ${order.id} did not complete. You can retry from your account.`, orderId: order.id }); }
    } catch { return err("Verification failed.", 502); }
    return ok({ received: true });
  }
  return err("Unknown provider.", 404);
}

function orderRefMatches(r: any, txRef: any) { return Boolean(txRef) && r.reference === txRef; }
