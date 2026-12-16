import { dbAll, dbGet, dbPut, dbDelete } from "@/lib/db";
import { ensureSeed, getSettings, getSellerForUser } from "@/lib/data";
import { finalizeRefund } from "@/lib/finance";
import { paystackRefund, flutterwaveRefund, providerConfigured, paystackVerify, transfersEnabled, paystackCreateTransferRecipient, paystackInitiateTransfer } from "@/lib/payments";
import { decryptSecret } from "@/lib/crypto";
import { notify, notifyRefundParties } from "@/lib/notify";
import { markOrderPaid } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { audit, listAudit } from "@/lib/audit";
import { listMovements } from "@/lib/inventory";
import { uid } from "@/lib/pricing";
async function adminOnly() { const u = await getSessionUser(); return u?.role === "ADMIN" ? u : null; }
export async function GET() {
  await ensureSeed(); const u = await adminOnly(); if (!u) return err("Admin access required.", 403);
  const [users, sellers, products, orders, reviews, categories, settings] = await Promise.all([dbAll("users"), dbAll("sellers"), dbAll("products"), dbAll("orders"), dbAll("reviews"), dbAll("categories"), getSettings()]);
  const paid = orders.filter((o: any) => ["PROCESSING", "SHIPPED", "DELIVERED", "PAID"].includes(o.status));
  const gross = paid.reduce((s: number, o: any) => s + o.total, 0);
  return ok({
    stats: { users: users.length, sellers: sellers.length, pendingSellers: sellers.filter((s: any) => s.status === "PENDING").length, products: products.length, pendingProducts: products.filter((p: any) => p.status === "PENDING_REVIEW").length, orders: orders.length, gross, commissionEarned: Math.round(gross * Number(settings.commissionPercent || 10) / 100), reviews: reviews.length },
    users: users.map((x: any) => ({ id: x.id, name: x.name, email: x.email, role: x.role, createdAt: x.createdAt })),
    sellers, products, orders: orders.sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt))), categories, settings,
    coupons: await dbAll("coupons"),
    refunds: (await dbAll("refunds")).sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 50),
    payouts: (await dbAll("payouts")).sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 50),
    payments: (await dbAll("payments")).sort((a: any, b: any) => String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0, 50),
    inventoryMovements: await listMovements({ limit: 50 }),
    audit: await listAudit(50),
  });
}
export async function POST(req: Request) {
  await ensureSeed(); const u = await adminOnly(); if (!u) return err("Admin access required.", 403);
  const b = await body(req); const action = String(b.action || "");
  if (action === "approve-seller" || action === "reject-seller") {
    const s = await dbGet("sellers", String(b.id)); if (!s) return err("Seller not found.", 404);
    await dbPut("sellers", s.id, { ...s, status: action === "approve-seller" ? "APPROVED" : "REJECTED" }); await audit(u.id, u.role, action, "seller", s.id, {}); return ok({ done: true });
  }
  if (action === "set-product-status") {
    const p = await dbGet("products", String(b.id)); if (!p) return err("Product not found.", 404);
    await dbPut("products", p.id, { ...p, status: String(b.status || "ACTIVE") }); await audit(u.id, u.role, "product.status_changed", "product", p.id, { status: String(b.status || "ACTIVE") }); return ok({ done: true });
  }
  if (action === "delete-product") { await dbDelete("products", String(b.id)); await audit(u.id, u.role, "product.deleted", "product", String(b.id), {}); return ok({ done: true }); }
  if (action === "set-role") {
    if (b.id === u.id) return err("You cannot change your own role.");
    const usr = await dbGet("users", String(b.id)); if (!usr) return err("User not found.", 404);
    if (!["BUYER", "SELLER", "ADMIN"].includes(b.role)) return err("Invalid role.");
    await dbPut("users", usr.id, { ...usr, role: b.role }); await audit(u.id, u.role, "user.role_changed", "user", usr.id, { role: b.role }); return ok({ done: true });
  }
  if (action === "delete-user") {
    if (b.id === u.id) return err("You cannot delete your own account.");
    await dbDelete("users", String(b.id)); await audit(u.id, u.role, "user.deleted", "user", String(b.id), {}); return ok({ done: true });
  }
  if (action === "set-commission") {
    const pct = Math.min(90, Math.max(0, Number(b.commissionPercent || 0)));
    const s = await getSettings(); await dbPut("settings", "main", { ...s, commissionPercent: pct }); await audit(u.id, u.role, "settings.commission_changed", "settings", "main", { commissionPercent: pct }); return ok({ done: true, commissionPercent: pct });
  }
  if (action === "create-coupon") {
    const code = String(b.code || "").trim().toUpperCase();
    if (!/^[A-Z0-9-_]{3,32}$/.test(code)) return err("Coupon code must be 3–32 letters, numbers, hyphens or underscores.");
    const type = b.type === "fixed" ? "fixed" : "percent";
    const value = Number(b.value || 0);
    if (!(value > 0) || (type === "percent" && value > 100)) return err("Coupon value is invalid.");
    if ((await dbAll("coupons")).some((c: any) => String(c.code).toUpperCase() === code)) return err("A coupon with this code already exists.", 409);
    const coupon = { id: uid("cpn"), code, type, value, maxDiscount: b.maxDiscount ? Math.round(Number(b.maxDiscount)) : null, expiresAt: b.expiresAt || null, usageLimit: b.usageLimit ? Math.round(Number(b.usageLimit)) : null, usedCount: 0, active: true, createdAt: new Date().toISOString() };
    await dbPut("coupons", coupon.id, coupon); await audit(u.id, u.role, "coupon.created", "coupon", coupon.id, { code }); return ok({ coupon }, 201);
  }
  if (action === "delete-coupon") { await dbDelete("coupons", String(b.id)); await audit(u.id, u.role, "coupon.deleted", "coupon", String(b.id), {}); return ok({ done: true }); }
  if (action === "set-commission-rules") {
    const rules = (b.rules && typeof b.rules === "object") ? b.rules : { defaultPercent: b.defaultPercent, byCategory: b.byCategory, bySeller: b.bySeller };
    const validRule = (r: any) => {
      if (r === undefined || r === null) return true;
      if (typeof r === "number") return r >= 0 && r <= 90;
      return (r.type === "percent" || r.type === "fixed") && Number(r.value) >= 0 && (r.type !== "percent" || Number(r.value) <= 90);
    };
    const allRules = [rules.defaultPercent, ...Object.values(rules.byCategory || {}), ...Object.values(rules.bySeller || {})];
    if (!allRules.every(validRule)) return err("Commission rules must be percentages 0–90 or fixed NGN amounts ≥ 0.");
    const cur = await getSettings();
    const merged = { ...(((cur as any).commissionRules) || {}), ...rules };
    if (rules.defaultPercent !== undefined) merged.defaultPercent = Number(rules.defaultPercent);
    await dbPut("settings", "main", { ...cur, commissionRules: merged, commissionPercent: Number(merged.defaultPercent ?? cur.commissionPercent ?? 10) });
    await audit(u.id, u.role, "settings.commission_rules_changed", "settings", "main", { rules: merged });
    return ok({ done: true, commissionRules: merged });
  }
  if (action === "approve-refund" || action === "complete-refund" || action === "reject-refund") {
    const refund = await dbGet("refunds", String(b.id)); if (!refund) return err("Refund not found.", 404);
    const order = await dbGet("orders", refund.orderId); if (!order) return err("Order not found.", 404);
    if (action === "reject-refund") {
      if (refund.status !== "requested") return err("Only a requested refund can be rejected.", 409);
      const rejected = { ...refund, status: "rejected", rejectionReason: String(b.reason || ""), updatedAt: new Date().toISOString() };
      await dbPut("refunds", refund.id, rejected);
      if (order.status === "REFUND_REQUESTED") await dbPut("orders", order.id, { ...order, status: refund.previousStatus || "PROCESSING", timeline: [...(order.timeline || []), { status: refund.previousStatus || "PROCESSING", at: new Date().toISOString(), actorId: u.id, actorRole: u.role, note: `Refund request rejected${b.reason ? ": " + String(b.reason) : ""}` }] });
      await audit(u.id, u.role, "refund.rejected", "refund", refund.id, { orderId: order.id });
      await notifyRefundParties(order, `Refund request update — order ${order.id.slice(0, 12)}…`, `Your refund request was reviewed and declined${b.reason ? `: ${String(b.reason)}` : ""}. Contact support if you believe this is an error.`);
      return ok({ refund: rejected });
    }
    if (action === "complete-refund") {
      if (!["initiated", "requested"].includes(refund.status)) return err("This refund cannot be completed from its current status.", 409);
      const { refund: done, order: updated } = await finalizeRefund(refund, order, { actorId: u.id, actorRole: u.role });
      await notifyRefundParties(updated, `Refund completed — order ${updated.id.slice(0, 12)}…`, `A refund of NGN ${Number(done.amount).toLocaleString("en-NG")} for order ${updated.id} has been completed${done.provider ? ` via ${done.provider}` : ""}.`);
      return ok({ refund: done, order: updated });
    }
    // approve-refund: initiate with the provider; completion requires provider confirmation.
    if (refund.status !== "requested") return err("Only a requested refund can be approved.", 409);
    const provider = order.payment?.provider || refund.provider;
    if (!provider || !providerConfigured(provider as any)) { await audit(u.id, u.role, "refund.approve_blocked", "refund", refund.id, { orderId: order.id, reason: "provider_not_configured" }); return err(`Payment provider ${provider || "unknown"} is not configured on this deployment — the refund was NOT sent.`, 503); }
    try {
      const withRestock = { ...refund, restock: b.restock !== undefined ? Boolean(b.restock) : refund.restock };
      if (provider === "paystack") await paystackRefund({ reference: order.payment.reference, amountKobo: Math.round(Number(refund.amount) * 100), reason: refund.reason });
      else await flutterwaveRefund({ transactionId: order.payment.providerTransactionId || "", amountNGN: Number(refund.amount) });
      const initiated = { ...withRestock, status: "initiated", providerRefundAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
      await dbPut("refunds", refund.id, initiated);
      await audit(u.id, u.role, "refund.initiated", "refund", refund.id, { orderId: order.id, amount: refund.amount });
      await notifyRefundParties(order, `Refund approved — order ${order.id.slice(0, 12)}…`, `Your refund of NGN ${Number(refund.amount).toLocaleString("en-NG")} has been initiated with ${provider}. It will be marked complete once the provider confirms.`);
      return ok({ refund: initiated, note: "Refund initiated with provider — awaiting provider confirmation before the order is marked refunded." });
    } catch (e: any) { return err(e.message || "Provider refund failed.", 502); }
  }
  if (action === "approve-payout" || action === "reject-payout" || action === "mark-payout-paid" || action === "initiate-payout-transfer") {
    const payout = await dbGet("payouts", String(b.id)); if (!payout) return err("Payout not found.", 404);
    const seller = await dbGet("sellers", payout.sellerId); const sellerUser = seller ? await dbGet("users", seller.userId) : null;
    const notifySeller = async (title: string, body: string) => { if (sellerUser) await notify({ userId: sellerUser.id, email: sellerUser.email, type: "payout_update", title, body }); };
    if (action === "approve-payout") {
      if (payout.status !== "requested") return err("Only a requested payout can be approved.", 409);
      const next = { ...payout, status: "approved", approvedBy: u.id, approvedAt: new Date().toISOString() };
      await dbPut("payouts", payout.id, next); await audit(u.id, u.role, "payout.approved", "payout", payout.id, { amount: payout.amount });
      await notifySeller(`Payout approved — NGN ${Number(payout.amount).toLocaleString("en-NG")}`, `Your payout request for NGN ${Number(payout.amount).toLocaleString("en-NG")} was approved. It will be sent after transfer initiation/settlement.`);
      return ok({ payout: next });
    }
    if (action === "reject-payout") {
      if (!["requested", "approved"].includes(payout.status)) return err("This payout can no longer be rejected.", 409);
      const next = { ...payout, status: "rejected", rejectionReason: String(b.reason || ""), updatedAt: new Date().toISOString() };
      await dbPut("payouts", payout.id, next); await audit(u.id, u.role, "payout.rejected", "payout", payout.id, { amount: payout.amount });
      await notifySeller(`Payout update — NGN ${Number(payout.amount).toLocaleString("en-NG")}`, `Your payout request was declined${b.reason ? `: ${String(b.reason)}` : ""}. The amount returns to your available balance.`);
      return ok({ payout: next });
    }
    if (action === "mark-payout-paid") {
      if (!["approved", "transfer_initiated"].includes(payout.status)) return err("Only an approved payout can be marked paid.", 409);
      const next = { ...payout, status: "paid", providerReference: String(b.providerReference || ""), paidAt: new Date().toISOString(), paidBy: u.id };
      await dbPut("payouts", payout.id, next); await audit(u.id, u.role, "payout.paid", "payout", payout.id, { amount: payout.amount, reference: next.providerReference });
      await notifySeller(`Payout sent — NGN ${Number(payout.amount).toLocaleString("en-NG")}`, `Your payout of NGN ${Number(payout.amount).toLocaleString("en-NG")} has been settled${next.providerReference ? ` (reference ${next.providerReference})` : ""}.`);
      return ok({ payout: next });
    }
    // initiate-payout-transfer: explicit, admin-triggered, env-gated — never automatic.
    if (!transfersEnabled()) return err("Automated transfers are disabled. Approve the payout and settle it manually, then mark it paid with the bank reference.", 503);
    if (payout.status !== "approved") return err("Only an approved payout can be transferred.", 409);
    const bank = seller?.payoutBank; const acct = bank?.accountNumberEnc ? decryptSecret(bank.accountNumberEnc) : null;
    if (!bank || !acct || !bank.bankCode) return err("Seller payout bank profile is incomplete.", 409);
    try {
      const recipient = await paystackCreateTransferRecipient({ name: bank.accountName || seller.storeName, accountNumber: acct, bankCode: bank.bankCode });
      const transfer = await paystackInitiateTransfer({ amountKobo: Math.round(Number(payout.amount) * 100), recipientCode: recipient.recipient_code, reason: `RUPHL seller payout ${payout.id}`, reference: payout.reference });
      const next = { ...payout, status: "transfer_initiated", providerReference: transfer.reference, transferCode: transfer.transfer_code, updatedAt: new Date().toISOString() };
      await dbPut("payouts", payout.id, next); await audit(u.id, u.role, "payout.transfer_initiated", "payout", payout.id, { reference: transfer.reference });
      await notifySeller(`Payout initiated — NGN ${Number(payout.amount).toLocaleString("en-NG")}`, `Your payout transfer was initiated with reference ${transfer.reference}.`);
      return ok({ payout: next });
    } catch (e: any) { return err(e.message || "Transfer initiation failed.", 502); }
  }
  if (action === "reconcile-payments") {
    const pending = (await dbAll("orders")).filter((o: any) => o.status === "PENDING_PAYMENT").slice(0, 100);
    const summary = { checked: pending.length, markedPaid: 0, stillPending: 0, failed: 0, skipped: 0, notes: [] as string[] };
    for (const o of pending) {
      const provider = o.payment?.provider || "paystack";
      if (!providerConfigured(provider as any)) { summary.skipped++; continue; }
      try {
        if (provider === "paystack") {
          const v = await paystackVerify(o.payment.reference);
          if (v.success && v.amountKobo === Math.round(o.total * 100) && v.currency === "NGN") { await markOrderPaid(o, "paystack", o.payment.reference); summary.markedPaid++; }
          else { summary.stillPending++; if (!v.success) summary.notes.push(`${o.id}: provider status ${v.success}`); }
        } else { summary.skipped++; summary.notes.push(`${o.id}: flutterwave reconciliation needs provider transaction id`); }
      } catch { summary.failed++; }
    }
    await audit(u.id, u.role, "payments.reconciled", "payments", "", summary);
    return ok({ summary });
  }
  return err("Unknown action.");
}
