"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, XCircle, Package } from "lucide-react";
import { formatNGN } from "@/lib/pricing";
function Inner() {
  const sp = useSearchParams();
  const [state, setState] = useState<"checking" | "paid" | "failed">("checking");
  const [order, setOrder] = useState<any>(null); const [msg, setMsg] = useState("");
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return; ran.current = true;
    const provider = sp.get("provider") || "paystack"; const orderId = sp.get("orderId");
    const payload: any = provider === "flutterwave"
      ? { transaction_id: sp.get("transaction_id") || sp.get("transactionId") }
      : { reference: sp.get("reference") || sp.get("trxref") || "" };
    const run = async () => {
      if (provider === "flutterwave" && !payload.transaction_id) { setState("failed"); setMsg("No Flutterwave transaction id was returned. If you completed payment, it will still be confirmed by webhook."); return; }
      if (provider === "paystack" && !payload.reference) {
        // Return path without reference (e.g. Paystack callback without params) — try to read order via its reference stored server-side is not possible here; ask user to check account.
        setState("failed"); setMsg("We couldn't find a payment reference in the return URL. Your payment (if completed) is confirmed by webhook — please check your account orders."); return;
      }
      const r = await fetch(`/api/payments/${provider}/verify`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.verified) { setOrder(j.order); setState("paid"); }
      else { setState("failed"); setMsg(j.error || "Payment could not be verified yet. Webhook confirmation may take a moment — please check your orders shortly."); if (j.order) setOrder(j.order); }
      if (orderId && !j.order) { const or = await fetch(`/api/orders/${orderId}`).then(r => r.json()).catch(() => ({})); if (or.order) setOrder(or.order); }
    };
    run();
  }, [sp]);
  return (
    <main className="wrap" style={{ paddingBottom: 90 }}>
      <div className="empty-state">
        {state === "checking" && <><Loader2 size={48} color="var(--btn)" className="spin" /><h2>Verifying your payment…</h2><p className="muted">Please don’t close this page.</p><style>{`.spin{animation:spin 1s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}`}</style></>}
        {state === "paid" && <><CheckCircle2 size={54} color="#008a45" /><h2>Thank you. Your order is confirmed.</h2><p className="muted">Payment verified{order?.payment?.provider ? ` via ${order.payment.provider}` : ""}. We’ll email tracking as soon as your seller ships.</p></>}
        {state === "failed" && <><XCircle size={54} color="#d70015" /><h2>Payment needs attention.</h2><p className="muted" style={{ maxWidth: 520, margin: "0 auto" }}>{msg}</p></>}
        {order && <div className="panel" style={{ textAlign: "left", maxWidth: 560, margin: "26px auto 0" }}>
          <p className="row-between"><span className="muted">Order</span><b>{order.id.slice(0, 16)}…</b></p>
          <p className="row-between"><span className="muted">Status</span><span className="pill blue">{order.status.replaceAll("_", " ")}</span></p>
          <p className="row-between"><span className="muted">Payment ref</span><span className="small">{order.payment?.reference}</span></p>
          <p className="row-between"><span className="muted">Total</span><b>{formatNGN(order.total)}</b></p>
          <p className="row-between"><span className="muted">Deliver to</span><span className="small">{order.address?.city}, {order.address?.country}</span></p>
          {order.shippingBreakdown?.estimateLabel && <p className="row-between"><span className="muted">Estimated delivery</span><span className="small">{order.shippingBreakdown.estimateLabel}</span></p>}
        </div>}
        <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 26, flexWrap: "wrap" }}>
          <Link href="/account" className="btn"><Package size={16} /> Track order</Link>
          <Link href="/store" className="btn btn-outline">Continue shopping</Link>
        </div>
      </div>
    </main>
  );
}
export default function SuccessPage() { return <Suspense fallback={<main className="wrap"><div className="skel" style={{ height: 300, marginTop: 60 }} /></main>}><Inner /></Suspense>; }
