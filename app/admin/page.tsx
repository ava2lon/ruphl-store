"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { LayoutDashboard, Users, Store as StoreIcon, Package, ShoppingBag, FolderTree, Settings as SettingsIcon, Check, X, Trash2 } from "lucide-react";
import { useStore } from "@/components/StoreContext";
import { formatNGN } from "@/lib/pricing";

type Tab = "overview" | "sellers" | "products" | "orders" | "users" | "categories" | "settings";
export default function AdminPage() {
  const { user, showToast } = useStore();
  const [data, setData] = useState<any>(null); const [error, setError] = useState(""); const [tab, setTab] = useState<Tab>("overview");
  const [commission, setCommission] = useState("10"); const [catForm, setCatForm] = useState({ name: "", tagline: "" });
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
  if (!user) return <main className="wrap"><div className="empty-state"><SettingsIcon size={40} color="#86868b" /><h2>Admin sign-in required.</h2><Link href="/auth/login?next=/admin" className="btn" style={{ marginTop: 14 }}>Sign in</Link></div></main>;
  if (user.role !== "ADMIN") return <main className="wrap"><div className="empty-state"><h2>Admins only.</h2><p className="muted">Your account ({user.email}) doesn’t have admin access.</p></div></main>;
  if (error) return <main className="wrap"><div className="empty-state"><h2>{error}</h2></div></main>;
  if (!data) return <main className="wrap-wide" style={{ padding: 40 }}><div className="skel" style={{ height: 320 }} /></main>;
  const st = data.stats;
  const side: { id: Tab; label: string; icon: any }[] = [
    { id: "overview", label: "Overview", icon: <LayoutDashboard size={17} /> }, { id: "sellers", label: `Sellers${st.pendingSellers ? ` (${st.pendingSellers})` : ""}`, icon: <StoreIcon size={17} /> },
    { id: "products", label: `Products${st.pendingProducts ? ` (${st.pendingProducts})` : ""}`, icon: <Package size={17} /> }, { id: "orders", label: "Orders", icon: <ShoppingBag size={17} /> },
    { id: "users", label: "Users", icon: <Users size={17} /> }, { id: "categories", label: "Categories", icon: <FolderTree size={17} /> }, { id: "settings", label: "Settings", icon: <SettingsIcon size={17} /> },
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
              <td><select className="select" style={{ width: 160, padding: "7px 9px", fontSize: 13 }} value={o.status} onChange={e => patchOrder(o.id, e.target.value)} aria-label={`Status for ${o.id}`}>{["PENDING_PAYMENT", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"].map(x => <option key={x} value={x}>{x.replaceAll("_", " ")}</option>)}</select></td></tr>)}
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
        {tab === "settings" && <>
          <h1 style={{ fontSize: 28, marginTop: 0 }}>Marketplace settings</h1>
          <form className="panel" style={{ maxWidth: 560 }} onSubmit={e => { e.preventDefault(); act({ action: "set-commission", commissionPercent: Number(commission) }, "Commission updated"); }}>
            <div className="field-block"><label>Commission (%)</label><input className="input" type="number" min="0" max="90" step="0.5" required value={commission} onChange={e => setCommission(e.target.value)} /><span className="hint">Charged on verified sales. Applies to seller payout estimates immediately.</span></div>
            <button className="btn">Save commission</button>
          </form>
          <div className="panel small muted" style={{ lineHeight: 1.7 }}>
            <b style={{ color: "var(--ink)" }}>Production checklist</b><br />• Set <code>AUTH_SECRET</code>, <code>DATABASE_URL</code> (Postgres), <code>PAYSTACK_SECRET_KEY</code> and/or <code>FLUTTERWAVE_SECRET_KEY</code> in Vercel.<br />• Point each provider’s webhook to <code>/api/payments/paystack/webhook</code> / <code>/api/payments/flutterwave/webhook</code>.<br />• Rotate seeded demo accounts — see README.
          </div>
        </>}
      </main>
    </div>
  );
}
