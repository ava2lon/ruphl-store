import { dbGet, dbPut } from "@/lib/db";
import { ensureSeed, getSellerForUser } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { encryptSecret } from "@/lib/crypto";
import { paystackResolveAccount, providerConfigured } from "@/lib/payments";
import { maskBankProfile } from "@/lib/finance";
import { audit } from "@/lib/audit";

async function mySeller() {
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return { error: err("Seller access required.", 403) };
  const seller = await getSellerForUser(user.id);
  if (!seller) return { error: err("Seller profile not found.", 404) };
  return { user, seller };
}
export async function GET() {
  await ensureSeed();
  const a = await mySeller(); if ("error" in a) return a.error;
  return ok({ payoutBank: maskBankProfile(a.seller) });
}
export async function POST(req: Request) {
  await ensureSeed();
  const a = await mySeller(); if ("error" in a) return a.error;
  const b = await body(req);
  const accountNumber = String(b.accountNumber || "").replace(/\s/g, "");
  const bankName = String(b.bankName || "").trim();
  const bankCode = String(b.bankCode || "").trim();
  if (!bankName) return err("Bank name is required.");
  if (!/^\d{10}$/.test(accountNumber)) return err("Enter the 10-digit account number.");
  let accountName = String(b.accountName || "").trim();
  let verifiedStatus = "manual";
  if (providerConfigured("paystack") && bankCode) {
    try { const r = await paystackResolveAccount(accountNumber, bankCode); accountName = r.account_name; verifiedStatus = "verified"; }
    catch { /* keep manual status; admin verifies before payout */ }
  }
  const prev = a.seller.payoutBank || {};
  const payoutBank = { bankName, bankCode, accountName, accountLast4: accountNumber.slice(-4), accountNumberEnc: encryptSecret(accountNumber), verifiedStatus, updatedAt: new Date().toISOString(), ...(bankCode ? {} : { bankCode: prev.bankCode || "" }) };
  await dbPut("sellers", a.seller.id, { ...a.seller, payoutBank });
  await audit(a.user.id, a.user.role, "seller.payout_profile_updated", "seller", a.seller.id, { last4: payoutBank.accountLast4 });
  return ok({ payoutBank: maskBankProfile({ payoutBank }) });
}
