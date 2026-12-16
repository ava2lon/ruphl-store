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

// ---- Refunds, bank resolution, transfers (server-side, credential-gated) ----
export async function paystackRefund(opts: { reference: string; amountKobo?: number; reason?: string }) {
  const res = await fetch("https://api.paystack.co/refund", { method: "POST", headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ transaction: opts.reference, ...(opts.amountKobo ? { amount: opts.amountKobo } : {}), reason: opts.reason || "Customer refund" }) });
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok || !j.status) throw new Error(j.message || "Paystack refund initialization failed");
  // Paystack returns a refund object whose status is typically "pending";
  // callers must not treat this as completed until verified/webhook.
  return j.data as { id: number; status: string; transaction: number; amount: number };
}
export async function flutterwaveRefund(opts: { transactionId: string; amountNGN: number }) {
  if (!opts.transactionId) throw new Error("Flutterwave refund requires the provider transaction id.");
  const res = await fetch(`https://api.flutterwave.com/v3/transactions/${encodeURIComponent(opts.transactionId)}/refunds`, { method: "POST", headers: { Authorization: `Bearer ${process.env.FLUTTERWAVE_SECRET_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ amount: opts.amountNGN }) });
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok || j.status !== "success") throw new Error(j.message || "Flutterwave refund initialization failed");
  return j.data;
}
export async function paystackResolveAccount(accountNumber: string, bankCode: string) {
  const res = await fetch(`https://api.paystack.co/bank/resolve?account_number=${encodeURIComponent(accountNumber)}&bank_code=${encodeURIComponent(bankCode)}`, { headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` } });
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok || !j.status) throw new Error(j.message || "Account resolution failed");
  return j.data as { account_number: string; account_name: string; bank_id: number };
}
export const transfersEnabled = () => process.env.PAYSTACK_TRANSFER_ENABLED === "1" && Boolean(process.env.PAYSTACK_SECRET_KEY);
export async function paystackCreateTransferRecipient(opts: { name: string; accountNumber: string; bankCode: string }) {
  const res = await fetch("https://api.paystack.co/transferrecipient", { method: "POST", headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ type: "nuban", name: opts.name, account_number: opts.accountNumber, bank_code: opts.bankCode, currency: "NGN" }) });
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok || !j.status) throw new Error(j.message || "Transfer recipient creation failed");
  return j.data as { recipient_code: string };
}
export async function paystackInitiateTransfer(opts: { amountKobo: number; recipientCode: string; reason: string; reference: string }) {
  const res = await fetch("https://api.paystack.co/transfer", { method: "POST", headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ source: "balance", amount: opts.amountKobo, recipient: opts.recipientCode, reason: opts.reason, reference: opts.reference }) });
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok || !j.status) throw new Error(j.message || "Transfer initiation failed");
  return j.data as { transfer_code: string; status: string; reference: string };
}
