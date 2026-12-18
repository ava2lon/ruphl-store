"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { LayoutDashboard, Users, Store as StoreIcon, Package, ShoppingBag, FolderTree, Settings as SettingsIcon, Check, X, Trash2, Banknote } from "lucide-react";
import { useStore } from "@/components/StoreContext";
import { formatNGN } from "@/lib/pricing";

type Tab = "overview" | "sellers" | "products" | "orders" | "users" | "categories" | "settings" | "finance";
export default function AdminPage() {
  const { user, showToast } = useStore();
  const [data, setData] = useState<any>(null); const [error, setError] = useState(""); const [tab, setTab] = useState<Tab>("overview");
  const [commission, setCommission] = useState("10"); const [catForm, setCatForm] = useState({ name: "", tagline: "" });
  const [fin, setFin] = useState<any>(null); const [finFrom, setFinFrom] = useState(""); const [finTo, setFinTo] = useState("");
  const [analytics, setAnalytics] = useState<any>(null);
  const [colForm, setColForm] = useState({ title: "", slug: "", description: "", kind: "filter", category: "", maxPrice: "" });
  const [catComm, setCatComm] = useState({ category: "", percent: "" });
  const load = useCallback(async () => {
    const r = await fetch("/api/admin"); const j = await r.json().catch(() => ({}));
    if (!r.ok) { setError(j.error || "Admin access required."); return; }
    setData(j); setCommission(String(j.settings?.commissionPercent ?? 10));
  }, []);
  useEffect(() => { if (user) load(); }, [user?.id, load]); // eslint-disable-line
  async function act(payload: any, msg: string) {
    const r = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { showToast(j.error || "Action failed"); return; }
    showToast(msg); load();
  }
  async function patchOrder(id: string, status: string) {
    const r = await fetch(`/api/orders/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) { showToast(j.error || "Could not update order"); return; } showToast("Order updated"); load();
  }
  async function loadFinance() {
    const qs = new URLSearchParams(); if (finFrom) qs.set("from", finFrom); if (finTo) qs.set("to", finTo);
    const r = await fetch(`/api/admin/finance?${qs}`); const j = await r.json().catch(() => ({}));
    if (!r.ok) { showToast(j.error || "Could not load finance"); return; }
    setFin(j);
    const ar = await fetch(`/api/admin/analytics?${qs}`); const aj = await ar.json().catch(() => ({})); if (ar.ok) setAnalytics(aj);
  }
  useEffect(() => { if (tab === "finance" && !fin) loadFinance(); }, [tab]); // eslint-disable-line
  if (!user) return <main className="wrap"><div className="empty-state"><SettingsIcon size={40} color="#86868b" /><h2>Admin sign-in required.</h2><Link href="/admin/login?next=/admin" className="btn" style={{ marginTop: 14 }}>Sign in</Link></div></main>;
  if (user.role !== "ADMIN") return <main className="wrap"><div className="empty-state"><h2>Admins only.</h2><p className="muted">Your account ({user.email}) doesn’t have admin access.</p></div></main>;
  if (error) return <main className="wrap"><div className="empty-state"><h2>{error}</h2></div></main>;
  if (!data) return <main className="wrap-wide" style={{ padding: 40 }}><div className="skel" style={{ height: 320 }} /></main>;
  const st = data.stats;
  const side: { id: Tab; label: string; icon: any }[] = [
    { id: "overview", label: "Overview", icon: <LayoutDashboard size={17} /> }, { id: "sellers", label: `Sellers${st.pendingSellers ? ` (${st.pendingSellers})` : ""}`, icon: <StoreIcon size={17} /> },
    { id: "products", label: `Products${st.pendingProducts ? ` (${st.pendingProducts})` : ""}`, icon: <Package size={17} /> }, { id: "orders", label: "Orders", icon: <ShoppingBag size={17} /> },
    { id: "users", label: "Users", icon: <Users size={17} /> }, { id: "categories", label: "Categories", icon: <FolderTree size={17} /> }, { id: "finance", label: "Finance", icon: <Banknote size={17} /> }, { id: "settings", label: "Settings", icon: <SettingsIcon size={17} /> },
  ];
  return (
    <div className="dash">
      <aside className="dash-side"><p className="tiny muted" style={{ fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em", padding: "0 12px" }}>Marketplace Admin</p><h2 style={{ fontSize: 19, margin: "6px 12px 18px" }}>RUPHL Control</h2>
        {side.map(x => <a key={x.id} href="#" className={tab === x.id ? "on" : ""} onClick={e => { e.preventDefault(); setTab(x.id); }}>{x.icon} {x.label}</a>)}</aside>
      <main className="dash-main">
        {tab === "overview" && <>
          <h1 style={{ fontSize: 30, margin: "0 0 4px" }}>Marketplace overview</h1><p className="muted" style={{ marginTop: 0 }}>Gross sales count verified (paid) orders only.</p>
          <div className="stats">
            <div className="stat"><span className="label">Gross sales</span><div className="value">{formatNGN(st.gross)}</div><div className="sub">Commission earned {formatNGN(st.commissionEarned)}</div></div>
            <div className="stat"><span className="label">Orders</span><div className="value">{st.orders}</div><div className="sub">{st.pendingProducts} products awaiting review</div></div>
            <div className="stat"><span className="label">Users / Sellers</span><div className="value">{st.users} / {st.sellers}</div><div className="sub">{st.pendingSellers} seller applications pending</div></div>
            <div className="stat"><span className="label">Commission</span><div className="value">{data.settings.commissionPercent}%</div><div className="sub"><button className="chevron-link" style={{ fontSize: 12, border: 0, background: "none" }} onClick={() => setTab("settings")}>Configure</button></div></div>
          </div>
          <div className="panel"><h3 style={{ marginTop: 0 }}>Needs attention</h3>
            <p className="small">{st.pendingSellers} seller application{st.pendingSellers === 1 ? "" : "s"} · {st.pendingProducts} product listing{st.pendingProducts === 1 ? "" : "s"} awaiting review · {st.reviews} reviews total</p>
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}><button className="btn btn-sm" onClick={() => setTab("sellers")}>Review sellers</button><button className="btn btn-outline btn-sm" onClick={() => setTab("products")}>Moderate products</button></div></div>
          <div className="panel"><h3 style={{ marginTop: 0 }}>Review moderation</h3>
            {data.reviews.filter((r: any) => r.status === "pending" || r.status === "reported").length === 0 ? <p className="muted small">No reviews awaiting moderation.</p> : data.reviews.filter((r: any) => r.status === "pending" || r.status === "reported").slice(0, 10).map((r: any) => (
              <div key={r.id} className="row-between small" style={{ padding: "8px 0", borderBottom: "1px solid var(--line-soft)" }}><span><b>{r.name}</b> · {r.rating}★ <span className="muted">{r.comment?.slice(0, 100)}</span> <span className="pill orange">{r.status}</span></span><span style={{ display: "flex", gap: 6 }}><button className="btn btn-sm" onClick={() => act({ action: "moderate-review", id: r.id, status: "visible" }, "Review published")}>Publish</button><button className="btn btn-ghost btn-sm" style={{ color: "var(--red)" }} onClick={() => act({ action: "moderate-review", id: r.id, status: "hidden" }, "Review hidden")}>Hide</button></span></div>
            ))}</div>
          <div className="panel"><h3 style={{ marginTop: 0 }}>Support tickets</h3>
            {(data.tickets || []).length === 0 ? <p className="muted small">No support tickets yet.</p> : data.tickets.slice(0, 8).map((t: any) => (
              <div key={t.id} className="row-between small" style={{ padding: "8px 0", borderBottom: "1px solid var(--line-soft)" }}><span><b>{t.subject}</b> <span className="muted">· {t.category} · {t.status.replaceAll("_", " ")}</span><span className="tiny muted" style={{ display: "block" }}>{(t.messages?.[t.messages.length - 1]?.body || "").slice(0, 140)}</span></span><span style={{ display: "flex", gap: 6 }}><button className="btn btn-outline btn-sm" onClick={async () => { const body = prompt("Reply to customer:"); if (body) act({ action: "reply-ticket", id: t.id, body }, "Reply sent"); }}>Reply</button>{t.status !== "resolved" && <button className="btn btn-sm" onClick={() => act({ action: "set-ticket-status", id: t.id, status: "resolved" }, "Ticket resolved")}>Resolve</button>}</span></div>
            ))}</div>
        </>}
        {tab === "sellers" && <>
          <h1 style={{ fontSize: 28, marginTop: 0 }}>Seller applications &amp; stores</h1>
          <div className="panel" style={{ overflowX: "auto" }}><table className="tbl"><thead><tr><th>Store</th><th>Status</th><th>Applied</th><th>Actions</th></tr></thead><tbody>
            {data.sellers.map((s: any) => <tr key={s.id}><td><b>{s.storeName}</b><span className="muted tiny" style={{ display: "block" }}>{s.slug} · {s.description}</span></td><td><span className={`pill ${s.status === "APPROVED" ? "green" : s.status === "PENDING" ? "orange" : "red"}`}>{s.status}</span></td><td className="small">{s.createdAt ? new Date(s.createdAt).toLocaleDateString("en-NG") : "—"}</td>
              <td style={{ whiteSpace: "nowrap" }}>{s.status !== "APPROVED" && <button className="btn btn-sm" onClick={() => act({ action: "approve-seller", id: s.id }, "Seller approved")}><Check size={14} /> Approve</button>} {s.status !== "REJECTED" && <button className="btn btn-ghost btn-sm" style={{ color: "var(--red)" }} onClick={() => act({ action: "reject-seller", id: s.id }, "Seller rejected")}><X size={14} /> Reject</button>}</td></tr>)}
          </tbody></table></div>
        </>}
        {tab === "products" && <>
          <h1 style={{ fontSize: 28, marginTop: 0 }}>Product moderation</h1>
          <div className="panel" style={{ overflowX: "auto" }}><table className="tbl"><thead><tr><th>Product</th><th>Seller</th><th>Price</th><th>Status</th><th></th></tr></thead><tbody>
            {data.products.map((p: any) => <tr key={p.id}><td><b>{p.name}</b><span className="muted tiny" style={{ display: "block" }}>{p.brand} · {p.category}</span></td><td className="small">{data.sellers.find((s: any) => s.id === p.sellerId)?.storeName || "—"}</td><td>{formatNGN(p.price)}</td>
              <td><select className="select" style={{ width: 170, padding: "7px 9px", fontSize: 13 }} value={p.status} onChange={e => act({ action: "set-product-status", id: p.id, status: e.target.value }, "Product status updated")} aria-label={`Status for ${p.name}`}>{["ACTIVE", "PENDING_REVIEW", "DRAFT", "ARCHIVED"].map(x => <option key={x}>{x}</option>)}</select></td>
              <td><button className="icon-btn" aria-label={`Delete ${p.name}`} onClick={() => confirm("Delete this product permanently?") && act({ action: "delete-product", id: p.id }, "Product deleted")}><Trash2 size={16} /></button></td></tr>)}
          </tbody></table></div>
        </>}
        {tab === "orders" && <>
          <h1 style={{ fontSize: 28, marginTop: 0 }}>All orders</h1>
          <div className="panel" style={{ overflowX: "auto" }}><table className="tbl"><thead><tr><th>Order</th><th>Buyer</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead><tbody>
            {data.orders.map((o: any) => <tr key={o.id}><td><b>{o.id.slice(0, 12)}…</b><span className="muted tiny" style={{ display: "block" }}>{new Date(o.createdAt).toLocaleDateString("en-NG")}</span></td><td className="small">{o.userName}<span className="muted tiny" style={{ display: "block" }}>{o.email}</span></td><td>{formatNGN(o.total)}</td><td className="small">{o.payment?.provider}<span className="muted tiny" style={{ display: "block" }}>{o.payment?.reference}</span></td>
              <td><select className="select" style={{ width: 160, padding: "7px 9px", fontSize: 13 }} value={o.status} onChange={e => patchOrder(o.id, e.target.value)} aria-label={`Status for ${o.id}`}>{["PENDING_PAYMENT", "PROCESSING", "READY_FOR_DISPATCH", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED", "REFUND_REQUESTED", "PARTIALLY_REFUNDED", "REFUNDED"].map(x => <option key={x} value={x}>{x.replaceAll("_", " ")}</option>)}</select></td></tr>)}
          </tbody></table>{data.orders.length === 0 && <p className="muted" style={{ padding: 16 }}>No orders yet.</p>}</div>
        </>}
        {tab === "users" && <>
          <h1 style={{ fontSize: 28, marginTop: 0 }}>Users</h1>
          <div className="panel" style={{ overflowX: "auto" }}><table className="tbl"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th><th></th></tr></thead><tbody>
            {data.users.map((u: any) => <tr key={u.id}><td><b>{u.name}</b></td><td className="small">{u.email}</td><td><select className="select" style={{ width: 130, padding: "7px 9px", fontSize: 13 }} value={u.role} disabled={u.id === user.id} onChange={e => act({ action: "set-role", id: u.id, role: e.target.value }, "Role updated")} aria-label={`Role for ${u.email}`}>{["BUYER", "SELLER", "ADMIN"].map(x => <option key={x}>{x}</option>)}</select></td><td className="small">{u.createdAt ? new Date(u.createdAt).toLocaleDateString("en-NG") : "—"}</td>
              <td>{u.id !== user.id && <button className="icon-btn" aria-label={`Delete ${u.email}`} onClick={() => confirm("Delete this user?") && act({ action: "delete-user", id: u.id }, "User deleted")}><Trash2 size={16} /></button>}</td></tr>)}
          </tbody></table></div>
        </>}
        {tab === "categories" && <>
          <h1 style={{ fontSize: 28, marginTop: 0 }}>Categories</h1>
          <form className="panel" onSubmit={async e => { e.preventDefault(); const r = await fetch("/api/categories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(catForm) }); if (r.ok) { showToast("Category created"); setCatForm({ name: "", tagline: "" }); load(); } else showToast("Could not create category"); }} style={{ maxWidth: 560 }}>
            <h3 style={{ marginTop: 0 }}>New category</h3>
            <div className="field-block"><label>Name</label><input className="input" required value={catForm.name} onChange={e => setCatForm({ ...catForm, name: e.target.value })} /></div>
            <div className="field-block"><label>Tagline</label><input className="input" value={catForm.tagline} onChange={e => setCatForm({ ...catForm, tagline: e.target.value })} /></div>
            <button className="btn btn-sm">Create category</button>
          </form>
          <div className="panel"><table className="tbl"><thead><tr><th>Category</th><th>Slug</th><th>Visible in store</th></tr></thead><tbody>
            {data.categories.map((c: any) => <tr key={c.id}><td><b>{c.name}</b><span className="muted tiny" style={{ display: "block" }}>{c.tagline}</span></td><td className="small">{c.slug}</td><td><button className={`pill ${c.active === false ? "red" : "green"}`} onClick={async () => { const r = await fetch("/api/categories", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: c.id, active: c.active === false }) }); if (r.ok) { showToast("Category updated"); load(); } }}>{c.active === false ? "Hidden — show" : "Visible — hide"}</button></td></tr>)}
          </tbody></table></div>
        </>}
        {tab === "finance" && <>
          <h1 style={{ fontSize: 28, marginTop: 0 }}>Finance</h1>
          <p className="muted small">GMV and platform revenue count verified payments only. Refunds and payouts are never marked complete until confirmed.</p>
          <div className="panel" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "end", marginBottom: 18 }}>
            <div className="field-block" style={{ margin: 0 }}><label>From</label><input className="input" type="date" value={finFrom} onChange={e => setFinFrom(e.target.value)} /></div>
            <div className="field-block" style={{ margin: 0 }}><label>To</label><input className="input" type="date" value={finTo} onChange={e => setFinTo(e.target.value)} /></div>
            <button className="btn btn-sm" onClick={loadFinance}>Apply</button>
            <button className="btn btn-outline btn-sm" onClick={async () => { const r = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "reconcile-payments" }) }); const j = await r.json().catch(() => ({})); if (!r.ok) { showToast(j.error || "Reconciliation failed"); return; } showToast(`Reconciled: ${j.summary?.checked ?? 0} checked, ${j.summary?.markedPaid ?? 0} marked paid`); loadFinance(); }}>Reconcile payments</button>
          </div>
          {!fin ? <div className="skel" style={{ height: 180 }} /> : <>
          <div className="stats">
            <div className="stat"><span className="label">Gross merchandise value</span><div className="value">{formatNGN(fin.gmv || 0)}</div><div className="sub">{fin.successfulPayments?.count || 0} successful payments ({formatNGN(fin.successfulPayments?.total || 0)})</div></div>
            <div className="stat"><span className="label">Platform revenue (commission, net)</span><div className="value">{formatNGN(fin.platformRevenue || 0)}</div><div className="sub">After refund reversals</div></div>
            <div className="stat"><span className="label">Seller payables (available)</span><div className="value">{formatNGN(fin.sellerPayables || 0)}</div><div className="sub">Pending fulfilment {formatNGN(fin.pendingSellerBalances || 0)}</div></div>
            <div className="stat"><span className="label">Pending payouts</span><div className="value">{formatNGN(fin.pendingPayouts?.total || 0)}</div><div className="sub">{fin.pendingPayouts?.count || 0} requests · Refunds completed {formatNGN(fin.refunds?.completedTotal || 0)} · Failures {fin.paymentFailures || 0}</div></div>
          </div>
          {analytics && <div className="panel" style={{ overflowX: "auto" }}><h3 style={{ marginTop: 0 }}>Marketplace analytics</h3>
            <div className="stats">
              <div className="stat"><span className="label">Funnel (views → purchases)</span><div className="value">{analytics.funnel?.purchases ?? 0}</div><div className="sub">{analytics.funnel?.views ?? 0} views · {analytics.funnel?.addToCart ?? 0} add-to-bag · {analytics.funnel?.checkoutsStarted ?? 0} checkouts</div></div>
              <div className="stat"><span className="label">Average order value</span><div className="value">{formatNGN(analytics.averageOrderValue || 0)}</div><div className="sub">Repeat purchase rate {analytics.repeatPurchaseRate || 0}%</div></div>
              <div className="stat"><span className="label">Retention (30d)</span><div className="value">{analytics.retention30d || 0}%</div><div className="sub">{analytics.uniqueBuyers || 0} buyers · {analytics.searches || 0} searches</div></div>
              <div className="stat"><span className="label">Top searches</span><div className="value" style={{ fontSize: 16, paddingTop: 6 }}>{(analytics.topSearches || []).slice(0, 3).join(" · ") || "—"}</div><div className="sub">Conversion view→cart {analytics.funnel?.viewToCartRate || 0}%</div></div>
            </div>
            {(analytics.promotionPerformance || []).length > 0 && <table className="tbl"><thead><tr><th>Code</th><th>Scope</th><th>Uses</th><th>Discount given</th></tr></thead><tbody>
              {analytics.promotionPerformance.slice(0, 10).map((c: any) => <tr key={c.code}><td><b>{c.code}</b></td><td className="small">{c.scope}</td><td>{c.uses}</td><td>{formatNGN(c.discountTotal)}</td></tr>)}
            </tbody></table>}
          </div>}
          <div className="panel" style={{ overflowX: "auto" }}><h3 style={{ marginTop: 0 }}>Refund requests</h3>
            <table className="tbl"><thead><tr><th>Refund</th><th>Order</th><th>Amount</th><th>Status</th><th>Reason</th><th>Actions</th></tr></thead><tbody>
            {(data.refunds || []).map((rf: any) => <tr key={rf.id}><td><b>{rf.id.slice(0, 12)}…</b><span className="muted tiny" style={{ display: "block" }}>{new Date(rf.createdAt).toLocaleDateString("en-NG")}</span></td><td className="small">{String(rf.orderId).slice(0, 12)}…</td><td>{formatNGN(rf.amount)}</td><td><span className={`pill ${rf.status === "completed" ? "green" : rf.status === "rejected" ? "red" : "orange"}`}>{String(rf.status).replaceAll("_", " ")}</span></td><td className="small">{rf.reason || "—"}</td>
              <td style={{ whiteSpace: "nowrap" }}>{rf.status === "requested" && <><button className="btn btn-sm" onClick={() => act({ action: "approve-refund", id: rf.id }, "Refund initiated with provider")}>Approve &amp; initiate</button> <button className="btn btn-ghost btn-sm" style={{ color: "var(--red)" }} onClick={() => act({ action: "reject-refund", id: rf.id }, "Refund rejected")}>Reject</button></>}{rf.status === "initiated" && <button className="btn btn-sm" onClick={() => act({ action: "complete-refund", id: rf.id }, "Refund completed")}>Confirm completion</button>}</td></tr>)}
            </tbody></table>{(data.refunds || []).length === 0 && <p className="muted small">No refunds yet.</p>}</div>
          <div className="panel" style={{ overflowX: "auto" }}><h3 style={{ marginTop: 0 }}>Seller payouts</h3>
            <table className="tbl"><thead><tr><th>Reference</th><th>Seller</th><th>Amount</th><th>Status</th><th>Actions</th></tr></thead><tbody>
            {(data.payouts || []).map((po: any) => <tr key={po.id}><td><b>{po.reference}</b><span className="muted tiny" style={{ display: "block" }}>····{po.bankLast4}</span></td><td className="small">{data.sellers.find((x: any) => x.id === po.sellerId)?.storeName || po.sellerId}</td><td>{formatNGN(po.amount)}</td><td><span className={`pill ${po.status === "paid" ? "green" : po.status === "rejected" ? "red" : "orange"}`}>{String(po.status).replaceAll("_", " ")}</span><span className="muted tiny" style={{ display: "block" }}>{po.providerReference || ""}</span></td>
              <td style={{ whiteSpace: "nowrap" }}>{po.status === "requested" && <button className="btn btn-sm" onClick={() => act({ action: "approve-payout", id: po.id }, "Payout approved")}>Approve</button>} {po.status === "requested" && <button className="btn btn-ghost btn-sm" style={{ color: "var(--red)" }} onClick={() => act({ action: "reject-payout", id: po.id }, "Payout rejected")}>Reject</button>} {(po.status === "approved" || po.status === "transfer_initiated") && <><button className="btn btn-sm btn-outline" onClick={() => act({ action: "initiate-payout-transfer", id: po.id }, "Transfer initiated")}>Initiate transfer</button> <button className="btn btn-sm" onClick={() => { const ref = prompt("Bank transfer reference / confirmation:"); if (ref) act({ action: "mark-payout-paid", id: po.id, reference: ref }, "Payout marked paid"); }}>Mark paid (manual)</button></>}</td></tr>)}
            </tbody></table>{(data.payouts || []).length === 0 && <p className="muted small">No payout requests yet.</p>}
            <p className="tiny muted">Transfers via Paystack only run when <code>PAYSTACK_TRANSFER_ENABLED=1</code> with valid credentials; otherwise use manual bank transfer and mark paid with its reference.</p></div>
          <div className="panel" style={{ overflowX: "auto" }}><h3 style={{ marginTop: 0 }}>Recent payments</h3>
            <table className="tbl"><thead><tr><th>Reference</th><th>Provider</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead><tbody>
            {(fin.recentPayments || []).map((pm: any) => <tr key={pm.id}><td className="small">{pm.reference}</td><td className="small">{pm.provider}</td><td>{formatNGN(pm.amount)}</td><td><span className={`pill ${pm.status === "paid" || pm.status === "success" ? "green" : pm.status === "failed" ? "red" : "orange"}`}>{pm.status}</span></td><td className="small">{pm.createdAt ? new Date(pm.createdAt).toLocaleDateString("en-NG") : "—"}</td></tr>)}
            </tbody></table>{(fin.recentPayments || []).length === 0 && <p className="muted small">No payments in this range.</p>}</div>
          </>}
        </>}
        {tab === "settings" && <>
          <h1 style={{ fontSize: 28, marginTop: 0 }}>Marketplace settings</h1>
          <form className="panel" style={{ maxWidth: 560 }} onSubmit={e => { e.preventDefault(); act({ action: "set-commission", commissionPercent: Number(commission) }, "Commission updated"); }}>
            <div className="field-block"><label>Commission (%)</label><input className="input" type="number" min="0" max="90" step="0.5" required value={commission} onChange={e => setCommission(e.target.value)} /><span className="hint">Charged on verified sales. Applies to seller payout estimates immediately.</span></div>
            <button className="btn">Save commission</button>
          </form>
          <form className="panel" style={{ maxWidth: 560 }} onSubmit={e => { e.preventDefault(); const pct = Number(catComm.percent); if (!catComm.category.trim() || !(pct >= 0 && pct <= 90)) { showToast("Enter a category slug and percent 0–90"); return; } act({ action: "set-commission-rules", rules: { byCategory: { [catComm.category.trim()]: pct } } }, "Category commission saved"); setCatComm({ category: "", percent: "" }); }}>
            <h3 style={{ marginTop: 0 }}>Category commission override (%)</h3>
            <div className="form-2">
              <div className="field-block"><label>Category slug</label><input className="input" value={catComm.category} onChange={e => setCatComm({ ...catComm, category: e.target.value })} placeholder="phones" /></div>
              <div className="field-block"><label>Percent</label><input className="input" type="number" min="0" max="90" step="0.5" value={catComm.percent} onChange={e => setCatComm({ ...catComm, percent: e.target.value })} placeholder="15" /></div>
            </div>
            <p className="tiny muted">Category rules override the default for that category; seller-specific rules (API) override both. Rates are snapshotted onto each order line at checkout.</p>
            <button className="btn btn-sm">Save category rate</button>
          </form>
          <form className="panel" style={{ maxWidth: 640 }} onSubmit={e => { e.preventDefault(); const rule: any = { kind: colForm.kind }; if (colForm.kind === "filter") { if (colForm.category) rule.category = colForm.category; if (colForm.maxPrice) rule.maxPrice = Number(colForm.maxPrice); } act({ action: "create-collection", title: colForm.title, slug: colForm.slug || undefined, description: colForm.description, rule }, "Collection created"); setColForm({ title: "", slug: "", description: "", kind: "filter", category: "", maxPrice: "" }); }}>
            <h3 style={{ marginTop: 0 }}>Curated collections</h3>
            <p className="tiny muted">Collections appear on the homepage and at /collections/&lt;slug&gt; — no code changes needed.</p>
            <div className="form-2">
              <div className="field-block"><label>Title</label><input className="input" required value={colForm.title} onChange={e => setColForm({ ...colForm, title: e.target.value })} placeholder="Weekend Deals" /></div>
              <div className="field-block"><label>Slug <span className="hint">(optional)</span></label><input className="input" value={colForm.slug} onChange={e => setColForm({ ...colForm, slug: e.target.value })} placeholder="weekend-deals" /></div>
            </div>
            <div className="form-2">
              <div className="field-block"><label>Rule</label><select className="input" value={colForm.kind} onChange={e => setColForm({ ...colForm, kind: e.target.value })}><option value="filter">Filtered products</option><option value="trending">Trending now</option><option value="best-sellers">Best sellers</option><option value="manual">Manual picks (API)</option></select></div>
              <div className="field-block"><label>Category slug <span className="hint">(filter rule)</span></label><input className="input" value={colForm.category} onChange={e => setColForm({ ...colForm, category: e.target.value })} placeholder="audio" /></div>
            </div>
            <div className="form-2">
              <div className="field-block"><label>Max price NGN <span className="hint">(optional)</span></label><input className="input" type="number" min="0" value={colForm.maxPrice} onChange={e => setColForm({ ...colForm, maxPrice: e.target.value })} /></div>
              <div className="field-block"><label>Description</label><input className="input" value={colForm.description} onChange={e => setColForm({ ...colForm, description: e.target.value })} /></div>
            </div>
            <button className="btn btn-sm">Create collection</button>
          </form>
          <div className="panel" style={{ maxWidth: 640 }}><h3 style={{ marginTop: 0 }}>Existing collections</h3>
            {(data.collections || []).map((c: any) => <div key={c.id} className="row-between small" style={{ padding: "7px 0", borderBottom: "1px solid var(--line-soft)" }}><span><b>{c.title}</b> <span className="muted">/{c.slug} · {c.rule?.kind}</span></span><span style={{ display: "flex", gap: 6 }}><button className={`pill ${c.active === false ? "red" : "green"}`} onClick={() => act({ action: "update-collection", id: c.id, title: c.title, slug: c.slug, active: c.active === false }, c.active === false ? "Collection shown" : "Collection hidden")}>{c.active === false ? "Hidden — show" : "Visible — hide"}</button><button className="btn btn-ghost btn-sm" style={{ color: "var(--red)" }} onClick={() => confirm("Delete this collection?") && act({ action: "delete-collection", id: c.id }, "Collection deleted")}>Delete</button></span></div>)}
          </div>
          <div className="panel small muted" style={{ lineHeight: 1.7 }}>
            <b style={{ color: "var(--ink)" }}>Production checklist</b><br />• Set <code>AUTH_SECRET</code>, <code>DATABASE_URL</code> (Postgres), <code>PAYSTACK_SECRET_KEY</code> and/or <code>FLUTTERWAVE_SECRET_KEY</code> in Vercel.<br />• Point each provider’s webhook to <code>/api/payments/paystack/webhook</code> / <code>/api/payments/flutterwave/webhook</code>.<br />• Rotate seeded demo accounts — see README.
          </div>
        </>}
      </main>
    </div>
  );
}
