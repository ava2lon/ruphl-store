import { dbAll } from "@/lib/db";
import { ensureSeed } from "@/lib/data";
import { isPaidStatus, sellerBalances } from "@/lib/finance";
import { getSessionUser } from "@/lib/auth";
import { err, ok } from "@/lib/api";

const inRange = (iso: string, from: string, to: string) => { const d = String(iso || "").slice(0, 10); return (!from || d >= from) && (!to || d <= to); };

export async function GET(req: Request) {
  await ensureSeed();
  const u = await getSessionUser(); if (!u || u.role !== "ADMIN") return err("Admin access required.", 403);
  const sp = new URL(req.url).searchParams;
  const from = sp.get("from") || ""; const to = sp.get("to") || "";
  const [orders, payments, refunds, payouts, records, sellers] = await Promise.all([dbAll("orders"), dbAll("payments"), dbAll("refunds"), dbAll("payouts"), dbAll("commission_records"), dbAll("sellers")]);
  const paidOrders = orders.filter((o: any) => isPaidStatus(o.status) && inRange(o.createdAt, from, to));
  const gmv = paidOrders.reduce((s: number, o: any) => s + (o.subtotal || 0), 0);
  const paidPayments = payments.filter((p: any) => p.status === "paid" && inRange(p.updatedAt || p.createdAt, from, to));
  const platformRevenue = records.filter((r: any) => inRange(r.createdAt, from, to)).reduce((s: number, r: any) => s + (r.commission || 0) - (r.reversedCommission || 0), 0);
  const refundsIn = refunds.filter((r: any) => inRange(r.createdAt, from, to));
  const payoutsIn = payouts.filter((p: any) => inRange(p.createdAt, from, to));
  let sellerPayables = 0, pendingBalances = 0;
  for (const s of sellers) { const b = await sellerBalances(s.id); sellerPayables += b.availableBalance; pendingBalances += b.pendingBalance; }
  const byStatus: Record<string, { count: number; total: number }> = {};
  for (const o of orders.filter((x: any) => inRange(x.createdAt, from, to))) { byStatus[o.status] = byStatus[o.status] || { count: 0, total: 0 }; byStatus[o.status].count++; byStatus[o.status].total += o.total || 0; }
  const dailyMap: Record<string, { date: string; gmv: number; orders: number }> = {};
  for (const o of paidOrders) { const d = String(o.createdAt).slice(0, 10); dailyMap[d] = dailyMap[d] || { date: d, gmv: 0, orders: 0 }; dailyMap[d].gmv += o.subtotal || 0; dailyMap[d].orders++; }
  const sorted = (arr: any[]) => [...arr].sort((a: any, b: any) => String(b.createdAt || b.updatedAt).localeCompare(String(a.createdAt || a.updatedAt)));
  return ok({
    range: { from: from || null, to: to || null },
    gmv,
    successfulPayments: { count: paidPayments.length, total: paidPayments.reduce((s: number, p: any) => s + Number(p.amount || 0), 0) },
    platformRevenue,
    sellerPayables, pendingSellerBalances: pendingBalances,
    pendingPayouts: { count: payoutsIn.filter((p: any) => ["requested", "approved", "transfer_initiated"].includes(p.status)).length, total: payoutsIn.filter((p: any) => ["requested", "approved", "transfer_initiated"].includes(p.status)).reduce((s: number, p: any) => s + Number(p.amount || 0), 0) },
    refunds: { requested: refundsIn.filter((r: any) => r.status === "requested").length, initiated: refundsIn.filter((r: any) => r.status === "initiated").length, completedTotal: refundsIn.filter((r: any) => r.status === "completed").reduce((s: number, r: any) => s + Number(r.amount || 0), 0), rejected: refundsIn.filter((r: any) => r.status === "rejected").length },
    paymentFailures: payments.filter((p: any) => p.status === "failed" && inRange(p.updatedAt || p.createdAt, from, to)).length,
    ordersByStatus: byStatus,
    daily: Object.values(dailyMap).sort((a: any, b: any) => a.date.localeCompare(b.date)).slice(-92),
    recentPayments: sorted(payments.filter((p: any) => inRange(p.updatedAt || p.createdAt, from, to))).slice(0, 50),
    recentRefunds: sorted(refundsIn).slice(0, 50),
    recentPayouts: sorted(payoutsIn).slice(0, 50),
  });
}
