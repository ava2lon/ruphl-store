import crypto from "node:crypto";
// Server-side only. Never expose PAYSTACK_SECRET_KEY / FLUTTERWAVE_SECRET_KEY to the client.
export type Provider = "paystack" | "flutterwave";
export function providerConfigured(p: Provider) { return p === "paystack" ? Boolean(process.env.PAYSTACK_SECRET_KEY) : Boolean(process.env.FLUTTERWAVE_SECRET_KEY); }

export async function paystackInitialize(opts: { email: string; amountKobo: number; reference: string; redirectUrl: string }) {
  const res = await fetch("https://api.paystack.co/transaction/initialize", { method: "POST", headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ email: opts.email, amount: opts.amountKobo, reference: opts.reference, currency: "NGN", callback_url: opts.redirectUrl }) });
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok || !j.status) throw new Error(j.message || "Paystack initialization failed");
  return j.data as { authorization_url: string; access_code: string; reference: string };
}
export async function paystackVerify(reference: string) {
  const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` } });
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok || !j.status) throw new Error(j.message || "Paystack verification failed");
  const d = j.data; return { success: d.status === "success", amountKobo: d.amount as number, currency: d.currency as string, reference: d.reference as string };
}
export function paystackWebhookValid(rawBody: string, signature: string | null) {
  if (!signature || !process.env.PAYSTACK_SECRET_KEY) return false;
  const expect = crypto.createHmac("sha512", process.env.PAYSTACK_SECRET_KEY).update(rawBody).digest("hex");
  try { return crypto.timingSafeEqual(Buffer.from(expect), Buffer.from(signature)); } catch { return false; }
}
export async function flutterwaveInitialize(opts: { email: string; amountNGN: number; reference: string; redirectUrl: string; name: string }) {
  const res = await fetch("https://api.flutterwave.com/v3/payments", { method: "POST", headers: { Authorization: `Bearer ${process.env.FLUTTERWAVE_SECRET_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ tx_ref: opts.reference, amount: opts.amountNGN, currency: "NGN", redirect_url: opts.redirectUrl, customer: { email: opts.email, name: opts.name }, customizations: { title: "RUPHL", description: "RUPHL marketplace order" } }) });
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok || j.status !== "success") throw new Error(j.message || "Flutterwave initialization failed");
  return j.data as { link: string };
}
export async function flutterwaveVerify(transactionId: string) {
  const res = await fetch(`https://api.flutterwave.com/v3/transactions/${encodeURIComponent(transactionId)}/verify`, { headers: { Authorization: `Bearer ${process.env.FLUTTERWAVE_SECRET_KEY}` } });
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok || j.status !== "success") throw new Error(j.message || "Flutterwave verification failed");
  const d = j.data; return { success: d.status === "successful", amountNGN: Number(d.amount), currency: d.currency as string, reference: d.tx_ref as string };
}
