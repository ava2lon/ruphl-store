"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { LayoutDashboard, Package, ShoppingBag, Store as StoreIcon, Plus, Pencil, Trash2, TrendingUp, AlertTriangle, Banknote } from "lucide-react";
import { useStore } from "@/components/StoreContext";
import { formatNGN } from "@/lib/pricing";

export default function SellerPage() {
  const { user, showToast } = useStore();
  const [data, setData] = useState<any>(null); const [error, setError] = useState(""); const [tab, setTab] = useState("overview");
  const [storeForm, setStoreForm] = useState({ storeName: "", description: "" });
  const [bankForm, setBankForm] = useState({ bankName: "", bankCode: "", accountNumber: "", accountName: "" });
  const [payoutAmount, setPayoutAmount] = useState("");
  const load = useCallback(async () => {
    const r = await fetch("/api/seller/overview"); const j = await r.json().catch(() => ({}));
    if (!r.ok) { setError(j.error || "Seller dashboard unavailable."); return; }
    setData(j); setStoreForm({ storeName: j.seller.storeName || "", description: j.seller.description || "" });
  }, []);
  useEffect(() => { if (user) load(); }, [user?.id, load]); // eslint-disable-line
  if (!user) return <main className="wrap"><div className="empty-state"><StoreIcon size={40} color="#86868b" /><h2>Sellers sign in here.</h2><p className="muted">Open a store to list products on RUPHL.</p><div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 16 }}><Link href="/auth/login?next=/seller" className="btn">Sign in</Link><Link href="/auth/register?role=seller" className="btn btn-outline">Become a seller</Link></div></div></main>;
  if (user.role !== "SELLER" && user.role !== "ADMIN") return <main className="wrap"><div className="empty-state"><StoreIcon size={40} color="#86868b" /><h2>Seller access required.</h2><p className="muted">Create a seller account to open your store.</p><Link href="/auth/register?role=seller" className="btn" style={{ marginTop: 14 }}>Become a seller</Link></div></main>;
  if (error) return <main className="wrap"><div className="empty-state"><h2>{error}</h2><Link href="/auth/register?role=seller" className="btn" style={{ marginTop: 14 }}>Register as a seller</Link></div></main>;
  if (!data) return <main className="wrap-wide" style={{ padding: 40 }}><div className="skel" style={{ height: 320 }} /></main>;
  const s = data.seller; const st = data.stats;
  const maxRev = Math.max(1, ...data.productSales.map((x: any) => x.revenue));
  async function patchOrder(id: string, status: string, tracking?: string) {
    const r = await fetch(`/api/orders/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, tracking }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) { showToast(j.error || "Could not update order"); return; }
    showToast("Order updated"); load();
  }
  async function deleteProduct(id: string, name: string) { if (!confirm(`Delete “${name}”?`)) return; const r = await fetch(`/api/products/${id}`, { method: "DELETE" }); if (r.ok) { showToast("Product deleted"); load(); } else showToast("Could not delete"); }
  async function saveStore(e: React.FormEvent) { e.preventDefault(); const r = await fetch("/api/seller/overview", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(storeForm) }); if (r.ok) { showToast("Store profile saved"); load(); } else showToast("Could not save store profile"); }
  async function saveBank(e: React.FormEvent) { e.preventDefault(); const r = await fetch("/api/seller/payout-profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(bankForm) }); const j = await r.json().catch(() => ({})); if (!r.ok) { showToast(j.error || "Could not save bank details"); return; } showToast("Payout bank saved"); setBankForm({ bankName: "", bankCode: "", accountNumber: "", accountName: "" }); load(); }
  async function requestPayout(e: React.FormEvent) { e.preventDefault(); const amount = Math.round(Number(payoutAmount)); if (!(amount > 0)) { showToast("Enter a payout amount"); return; } const r = await fetch("/api/seller/payouts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ amount, idempotencyKey: `po_${Date.now()}_${Math.random().toString(36).slice(2, 8)}` }) }); const j = await r.json().catch(() => ({})); if (!r.ok) { showToast(j.error || "Could not request payout"); return; } showToast("Payout requested — admin review pending"); setPayoutAmount(""); load(); }
  const side = [{ id: "overview", label: "Overview", icon: <LayoutDashboard size={17} /> }, { id: "products", label: "Products", icon: <Package size={17} /> }, { id: "orders", label: "Orders", icon: <ShoppingBag size={17} /> }, { id: "store", label: "Store profile", icon: <StoreIcon size={17} /> }, { id: "payouts", label: "Payouts", icon: <Banknote size={17} /> }];
  return (
    <div className="dash">
      <aside className="dash-side">
        <p className="tiny muted" style={{ fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em", padding: "0 12px" }}>Seller Central</p>
        <h2 style={{ fontSize: 19, margin: "6px 12px 18px" }}>{s.storeName}</h2>
        {side.map(x => <a key={x.id} href="#" className={tab === x.id ? "on" : ""} onClick={e => { e.preventDefault(); setTab(x.id); }}>{x.icon} {x.label}</a>)}
        <Link href={`/store?sellerId=${s.id}`}><StoreIcon size={17} /> View storefront</Link>
      </aside>
      <main className="dash-main">
        {s.status !== "APPROVED" && <div className="err" style={{ background: "#fff7e8", borderColor: "#f0d9ae", color: "#7a4d00" }}><b>Your store is {s.status.toLowerCase()}.</b> {s.status === "PENDING" ? "RUPHL admin is reviewing your application. You’ll be able to list products once approved." : "Please contact support@ruphl.store."}</div>}
        {tab === "overview" && <>
          <h1 style={{ fontSize: 30, margin: "0 0 4px" }}>Overview</h1><p className="muted" style={{ marginTop: 0 }}>Sales, commission at {data.commissionPercent}% and payout estimates update once payments are verified.</p>
          <div className="stats">
            <div className="stat"><span className="label">Gross sales</span><div className="value">{formatNGN(st.grossSales)}</div><div className="sub">Verified orders only</div></div>
            <div className="stat"><span className="label">Est. payout</span><div className="value">{formatNGN(st.payout)}</div><div className="sub">After {data.commissionPercent}% commission ({formatNGN(st.commission)})</div></div>
            <div className="stat"><span className="label">Orders</span><div className="value">{st.orders}</div><div className="sub">Involving your items</div></div>
            <div className="stat"><span className="label">Live products</span><div className="value">{st.activeProducts}</div><div className="sub">{st.products} total listings</div></div>
          </div>
          <div className="panel"><h3 style={{ marginTop: 0, display: "flex", gap: 8, alignItems: "center" }}><TrendingUp size={18} /> Top sellers by revenue</h3>
            {data.productSales.length === 0 ? <p className="muted small">No verified sales yet. Share your storefront when your products are live.</p> : data.productSales.map((x: any) => (
              <div className="bar-row" key={x.productId}><span style={{ width: 170, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.name}</span><span className="bar-track"><span className="bar-fill" style={{ width: `${Math.round(x.revenue / maxRev * 100)}%`, display: "block" }} /></span><b>{formatNGN(x.revenue)}</b><span className="muted">×{x.units}</span></div>
            ))}</div>
          <div className="panel"><h3 style={{ marginTop: 0, display: "flex", gap: 8, alignItems: "center" }}><AlertTriangle size={18} /> Low stock</h3>
            {data.lowStock.length === 0 ? <p className="muted small">Nothing is running low.</p> : data.lowStock.map((x: any, i: number) => <p key={i} className="small" style={{ margin: "7px 0" }}><b>{x.name}</b> — {x.variantLabel}: <span style={{ color: "var(--red)", fontWeight: 700 }}>{x.stock} left</span> <Link href={`/seller/products/${x.productId}/edit`} className="chevron-link" style={{ fontSize: 13, marginLeft: 8 }}>Restock</Link></p>)}</div>
        </>}
        {tab === "products" && <>
          <div className="row-between" style={{ marginBottom: 18 }}><div><h1 style={{ fontSize: 28, margin: 0 }}>Products</h1><p className="muted small" style={{ margin: "6px 0 0" }}>Seller edits go back for review before going live.</p></div>
          <Link href="/seller/products/new" className="btn btn-sm"><Plus size={16} /> New product</Link></div>
          <div className="panel" style={{ overflowX: "auto" }}><table className="tbl"><thead><tr><th>Product</th><th>Price</th><th>Status</th><th>Stock</th><th></th></tr></thead><tbody>
            {data.products.map((p: any) => <tr key={p.id}><td><b>{p.name}</b><span className="muted tiny" style={{ display: "block" }}>{p.brand} · {p.category}</span></td><td>{formatNGN(p.price)}</td><td><span className={`pill ${p.status === "ACTIVE" ? "green" : p.status === "PENDING_REVIEW" ? "orange" : "red"}`}>{p.status.replaceAll("_", " ")}</span></td><td>{(p.variants || []).reduce((s2: number, v: any) => s2 + v.stock, 0)}</td>
              <td style={{ whiteSpace: "nowrap" }}><Link href={`/seller/products/${p.id}/edit`} className="icon-btn" aria-label={`Edit ${p.name}`}><Pencil size={16} /></Link><button className="icon-btn" aria-label={`Delete ${p.name}`} onClick={() => deleteProduct(p.id, p.name)}><Trash2 size={16} /></button></td></tr>)}
          </tbody></table>{data.products.length === 0 && <p className="muted" style={{ padding: 16 }}>No products yet — create your first listing.</p>}</div>
        </>}
        {tab === "orders" && <>
          <h1 style={{ fontSize: 28, marginTop: 0 }}>Orders</h1><p className="muted small">Only orders containing your items are shown. Amounts are your items’ share.</p>
          <div className="panel" style={{ overflowX: "auto" }}><table className="tbl"><thead><tr><th>Order</th><th>Buyer</th><th>Items (yours)</th><th>Status</th><th>Tracking</th><th></th></tr></thead><tbody>
            {data.orders.map((o: any) => { const mine = o.items.filter((i: any) => i.sellerId === s.id); return <tr key={o.id}><td><b>{o.id.slice(0, 12)}…</b><span className="muted tiny" style={{ display: "block" }}>{new Date(o.createdAt).toLocaleDateString("en-NG")}</span></td><td>{o.userName}<span className="muted tiny" style={{ display: "block" }}>{o.address?.city}</span></td><td>{mine.map((i: any, idx: number) => <span key={idx} style={{ display: "block" }}>{i.name} ×{i.qty}</span>)}</td>
              <td><select className="select" style={{ width: 150, padding: "7px 9px", fontSize: 13 }} value={o.status} disabled={o.status === "PENDING_PAYMENT" || o.status === "CANCELLED"} onChange={e => patchOrder(o.id, e.target.value)} aria-label={`Status for order ${o.id}`}>{["PROCESSING", "READY_FOR_DISPATCH", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"].map(x => <option key={x} value={x}>{x.replaceAll("_", " ")}</option>)}{o.status === "PENDING_PAYMENT" && <option value="PENDING_PAYMENT">PENDING PAYMENT</option>}</select></td>
              <td className="small">{o.tracking || "—"}<button className="btn btn-ghost btn-sm" onClick={() => { const t = prompt("Tracking note / carrier reference:"); if (t) patchOrder(o.id, o.status === "PENDING_PAYMENT" ? "PROCESSING" : o.status, t); }}>Add</button></td></tr>; })}
          </tbody></table>{data.orders.length === 0 && <p className="muted" style={{ padding: 16 }}>No orders yet.</p>}</div>
        </>}
        {tab === "store" && <>
          <h1 style={{ fontSize: 28, marginTop: 0 }}>Store profile</h1>
          <form className="panel" onSubmit={saveStore} style={{ maxWidth: 620 }}>
            <div className="field-block"><label>Store name</label><input className="input" value={storeForm.storeName} onChange={e => setStoreForm({ ...storeForm, storeName: e.target.value })} /></div>
            <div className="field-block"><label>Description</label><textarea className="input" rows={4} value={storeForm.description} onChange={e => setStoreForm({ ...storeForm, description: e.target.value })} /></div>
            <p className="tiny muted">Storefront: /store?sellerId={s.id} · Status: <b>{s.status}</b></p>
            <button className="btn">Save profile</button>
          </form>
        </>}
        {tab === "payouts" && <>
          <h1 style={{ fontSize: 28, marginTop: 0 }}>Payouts</h1>
          <p className="muted small">Your commission is deducted automatically. Funds become available after delivery; payouts are reviewed by RUPHL admin before release.</p>
          <div className="stats" style={{ marginBottom: 18 }}>
            <div className="stat"><span className="label">Available balance</span><div className="value">{formatNGN(data.balances?.availableBalance || 0)}</div></div>
            <div className="stat"><span className="label">Pending (in fulfilment)</span><div className="value">{formatNGN(data.balances?.pendingBalance || 0)}</div></div>
            <div className="stat"><span className="label">Total paid out</span><div className="value">{formatNGN(data.balances?.paidOut || 0)}</div></div>
          </div>
          <div className="panel" style={{ maxWidth: 620, marginBottom: 18 }}>
            <h3 style={{ marginTop: 0 }}>Payout bank account</h3>
            {s.payoutBank ? <p className="small">{s.payoutBank.bankName} ····{s.payoutBank.accountLast4}{s.payoutBank.accountName ? ` · ${s.payoutBank.accountName}` : ""} <span className="pill orange">{s.payoutBank.verifiedStatus || "manual"}</span></p> : <p className="muted small">No bank account saved yet — add one to request payouts.</p>}
            <form onSubmit={saveBank}>
              <div className="field-block"><label>Bank name</label><input className="input" required value={bankForm.bankName} onChange={e => setBankForm({ ...bankForm, bankName: e.target.value })} placeholder="e.g. GTBank" /></div>
              <div className="form-2">
                <div className="field-block"><label>Bank code <span className="hint">(optional, for name verification)</span></label><input className="input" value={bankForm.bankCode} onChange={e => setBankForm({ ...bankForm, bankCode: e.target.value })} placeholder="058" /></div>
                <div className="field-block"><label>Account number <span className="hint">(10 digits)</span></label><input className="input" required inputMode="numeric" value={bankForm.accountNumber} onChange={e => setBankForm({ ...bankForm, accountNumber: e.target.value })} placeholder="0123456789" autoComplete="off" /></div>
              </div>
              <button className="btn btn-outline btn-sm" type="submit">Save bank details</button>
              <p className="tiny muted" style={{ marginTop: 8 }}>Account numbers are encrypted at rest and never shown in full.</p>
            </form>
          </div>
          <form className="panel" onSubmit={requestPayout} style={{ maxWidth: 620, marginBottom: 18 }}>
            <h3 style={{ marginTop: 0 }}>Request payout</h3>
            <div className="field-block"><label>Amount (NGN)</label><input className="input" required inputMode="numeric" value={payoutAmount} onChange={e => setPayoutAmount(e.target.value)} placeholder="0" /></div>
            <button className="btn btn-sm" type="submit" disabled={!data.balances?.availableBalance}>Request payout</button>
            <p className="tiny muted" style={{ marginTop: 8 }}>Available: {formatNGN(data.balances?.availableBalance || 0)}. Duplicate submissions are protected.</p>
          </form>
          <div className="panel">
            <h3 style={{ marginTop: 0 }}>Payout history</h3>
            {(data.payouts || []).length === 0 ? <p className="muted small">No payouts yet.</p> : <table className="tbl"><thead><tr><th>Reference</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead><tbody>
              {data.payouts.map((po: any) => <tr key={po.id}><td><b>{po.reference}</b><span className="muted tiny" style={{ display: "block" }}>····{po.bankLast4}</span></td><td>{formatNGN(po.amount)}</td><td><span className={`pill ${po.status === "paid" ? "green" : po.status === "rejected" ? "red" : "orange"}`}>{String(po.status).replaceAll("_", " ")}</span></td><td className="small">{new Date(po.createdAt).toLocaleDateString("en-NG")}</td></tr>)}
            </tbody></table>}
          </div>
        </>}
      </main>
    </div>
  );
}
