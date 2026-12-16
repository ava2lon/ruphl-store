import { dbAll, dbPut } from "@/lib/db";
import { ensureSeed, getSellerForUser } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { sellerBalances } from "@/lib/finance";
import { notify } from "@/lib/notify";
import { audit } from "@/lib/audit";
import { uid } from "@/lib/pricing";

export async function GET() {
  await ensureSeed();
  const user = await getSessionUser(); if (!user || user.role !== "SELLER") return err("Seller access required.", 403);
  const seller = await getSellerForUser(user.id); if (!seller) return err("Seller profile not found.", 404);
  const payouts = (await dbAll("payouts")).filter((p: any) => p.sellerId === seller.id).sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return ok({ payouts, balances: await sellerBalances(seller.id) });
}
export async function POST(req: Request) {
  await ensureSeed();
  const user = await getSessionUser(); if (!user || user.role !== "SELLER") return err("Seller access required.", 403);
  const seller = await getSellerForUser(user.id); if (!seller) return err("Seller profile not found.", 404);
  if (!seller.payoutBank) return err("Add your payout bank profile before requesting a payout.", 409);
  const b = await body(req);
  const amount = Math.round(Number(b.amount || 0));
  if (!(amount > 0)) return err("Enter a payout amount.");
  const idem = String(b.idempotencyKey || "").slice(0, 80);
  const all = await dbAll("payouts");
  if (idem) { const dup = all.find((p: any) => p.sellerId === seller.id && p.idempotencyKey === idem); if (dup) return ok({ payout: dup, duplicate: true }); }
  const balances = await sellerBalances(seller.id);
  if (amount > balances.availableBalance) return err(`Insufficient available balance. Available: NGN ${balances.availableBalance.toLocaleString("en-NG")} (balances only become available after delivery).`, 400);
  const payout = { id: uid("po"), sellerId: seller.id, userId: user.id, amount, currency: "NGN", status: "requested", reference: "PO-" + uid("").slice(0, 10).toUpperCase(), idempotencyKey: idem || undefined, bankLast4: seller.payoutBank.accountLast4 || "", createdAt: new Date().toISOString() };
  await dbPut("payouts", payout.id, payout);
  await audit(user.id, user.role, "payout.requested", "payout", payout.id, { amount });
  await notify({ audienceRole: "ADMIN", type: "payout_update", title: `Payout requested — ${seller.storeName}`, body: `${seller.storeName} requested a payout of NGN ${amount.toLocaleString("en-NG")} (${payout.reference}). Review in Admin → Finance.`, });
  return ok({ payout }, 201);
}
