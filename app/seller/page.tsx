"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { LayoutDashboard, Package, ShoppingBag, Store as StoreIcon, Plus, Pencil, Trash2, TrendingUp, AlertTriangle, Banknote, Key, Copy, EyeOff, ExternalLink, Megaphone, Download, Truck, FileText } from "lucide-react";
import { useStore } from "@/components/StoreContext";
import { formatNGN } from "@/lib/pricing";

export default function SellerPage() {
  const { user, showToast } = useStore();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("overview");
  const [productTypeFilter, setProductTypeFilter] = useState<"all" | "physical" | "digital">("all");
  const [storeForm, setStoreForm] = useState({ storeName: "", description: "", bannerUrl: "", logoUrl: "" });
  const [bankForm, setBankForm] = useState({ bankName: "", bankCode: "", accountNumber: "", accountName: "" });
  const [payoutAmount, setPayoutAmount] = useState("");
  const [promoForm, setPromoForm] = useState({ code: "", type: "percent", value: "", maxDiscount: "", minOrder: "", category: "" });
  const [apiKeys, setApiKeys] = useState<any[]>([]);
  const [apiKeyLoading, setApiKeyLoading] = useState(false);
  const [apiKeyName, setApiKeyName] = useState("");
  const [apiKeyScopes, setApiKeyScopes] = useState<string[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [campaignLoading, setCampaignLoading] = useState(false);
  const [campaignForm, setCampaignForm] = useState({ name: "", type: "custom", status: "draft", startAt: "", endAt: "", discountType: "", discountValue: "", couponCode: "", minOrder: "", maxDiscount: "", usageLimit: "", targetProducts: "", targetCategories: "", budget: "" });
  const [marketingStats, setMarketingStats] = useState<any>({ active: 0, impressions: 0, views: 0, conversions: 0 });
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [revealedKeyId, setRevealedKeyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await fetch("/api/seller/overview");
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setError(j.error || "Seller dashboard unavailable."); return; }
    setData(j);
    setStoreForm({ storeName: j.seller.storeName || "", description: j.seller.description || "", bannerUrl: j.seller.bannerUrl || "", logoUrl: j.seller.logoUrl || "" });
  }, []);
  useEffect(() => { if (user) load(); }, [user?.id, load]); // eslint-disable-line

  const loadApiKeys = useCallback(async () => {
    setApiKeyLoading(true);
    const r = await fetch("/api/seller/api-keys");
    const j = await r.json().catch(() => ({}));
    if (r.ok) setApiKeys(j.keys || []);
    setApiKeyLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (tab === "api") loadApiKeys();
  }, [tab, loadApiKeys]);

  const loadMarketing = useCallback(async () => {
    setCampaignLoading(true);
    const [r1, r2] = await Promise.all([
      fetch("/api/seller/marketing"),
      fetch("/api/seller/marketing/events?limit=50")
    ]);
    const j1 = await r1.json().catch(() => ({}));
    const j2 = await r2.json().catch(() => ({}));
    if (r1.ok) setCampaigns(j1.campaigns || []);
    const events = j2.events || [];
    setMarketingStats({
      active: (j1.campaigns || []).filter((c: any) => c.status === "active").length,
      impressions: events.filter((e: any) => e.eventType === "impression").length,
      views: events.filter((e: any) => e.eventType === "view").length,
      conversions: events.filter((e: any) => e.eventType === "purchase").length,
    });
    setCampaignLoading(false);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (tab === "marketing") loadMarketing();
  }, [tab, loadMarketing]);

  if (!user) return <main className="wrap"><div className="empty-state"><StoreIcon size={40} color="#86868b" /><h2>Sellers sign in here.</h2><p className="muted">Open a store to list products on RUPHL.</p><div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 16 }}><Link href="/auth/login?next=/seller" className="btn">Sign in</Link><Link href="/auth/register?role=seller" className="btn btn-outline">Become a seller</Link></div></div></main>;
  if (user.role !== "SELLER" && user.role !== "ADMIN") return <main className="wrap"><div className="empty-state"><StoreIcon size={40} color="#86868b" /><h2>Seller access required.</h2><p className="muted">Create a seller account to open your store.</p><Link href="/auth/register?role=seller" className="btn" style={{ marginTop: 14 }}>Become a seller</Link></div></main>;
  if (error) return <main className="wrap"><div className="empty-state"><h2>{error}</h2><Link href="/auth/register?role=seller" className="btn" style={{ marginTop: 14 }}>Register as a seller</Link></div></main>;
  if (!data || !data.seller) return <main className="wrap-wide" style={{ padding: 40 }}><div className="skel" style={{ height: 320 }} /></main>;

  const s = data.seller;
  const st = data.stats;
  const maxRev = Math.max(1, ...(data.productSales || []).map((x: any) => x.revenue));

  async function createApiKey(e: React.FormEvent) {
    e.preventDefault();
    const scopes = apiKeyScopes.filter(Boolean);
    if (!scopes.length) { showToast("Select at least one scope"); return; }
    const r = await fetch("/api/seller/api-keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: apiKeyName || "Default Key", scopes })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { showToast(j.error || "Could not create API key"); return; }
    setRevealedKey(j.key.rawKey);
    setRevealedKeyId(j.key.id);
    setApiKeyName("");
    setApiKeyScopes([]);
    showToast("API key created — copy it now, it won't be shown again");
    loadApiKeys();
  }

  async function revokeKey(id: string) {
    if (!confirm("Revoke this API key? Integrations using it will stop working.")) return;
    const r = await fetch(`/api/seller/api-keys/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "revoke" })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { showToast(j.error || "Could not revoke key"); return; }
    if (revealedKeyId === id) setRevealedKey(null);
    showToast("API key revoked");
    loadApiKeys();
  }

  async function regenerateKey(id: string) {
    if (!confirm("Regenerate this API key? The old key will be revoked and integrations will stop working.")) return;
    const r = await fetch(`/api/seller/api-keys/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "regenerate" })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { showToast(j.error || "Could not regenerate key"); return; }
    setRevealedKey(j.key.rawKey);
    setRevealedKeyId(j.key.id);
    showToast("API key regenerated — copy the new key now");
    loadApiKeys();
  }

  async function patchOrder(id: string, status: string, tracking?: string) {
    const r = await fetch(`/api/orders/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, tracking }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) { showToast(j.error || "Could not update order"); return; }
    showToast("Order updated"); load();
  }
  async function deleteProduct(id: string, name: string) { if (!confirm(`Delete “${name}”?`)) return; const r = await fetch(`/api/products/${id}`, { method: "DELETE" }); if (r.ok) { showToast("Product deleted"); load(); } else showToast("Could not delete"); }
  async function saveStore(e: React.FormEvent) { e.preventDefault(); const r = await fetch("/api/seller/overview", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(storeForm) }); if (r.ok) { showToast("Store profile saved"); load(); } else showToast("Could not save store profile"); }
  async function createPromotion(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch("/api/seller/promotions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: promoForm.code, type: promoForm.type, value: Number(promoForm.value), maxDiscount: promoForm.maxDiscount ? Number(promoForm.maxDiscount) : undefined, minOrder: promoForm.minOrder ? Number(promoForm.minOrder) : undefined, scopeCategory: promoForm.category || undefined }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { showToast(j.error || "Could not create promotion"); return; }
    showToast("Promotion created"); setPromoForm({ code: "", type: "percent", value: "", maxDiscount: "", minOrder: "", category: "" }); load();
  }
  async function deletePromotion(id: string) { const r = await fetch(`/api/seller/promotions?id=${id}`, { method: "DELETE" }); if (r.ok) { showToast("Promotion deleted"); load(); } }
  async function saveBank(e: React.FormEvent) { e.preventDefault(); const r = await fetch("/api/seller/payout-profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(bankForm) }); const j = await r.json().catch(() => ({})); if (!r.ok) { showToast(j.error || "Could not save bank details"); return; } showToast("Payout bank saved"); setBankForm({ bankName: "", bankCode: "", accountNumber: "", accountName: "" }); load(); }
  async function requestPayout(e: React.FormEvent) { e.preventDefault(); const amount = Math.round(Number(payoutAmount)); if (!(amount > 0)) { showToast("Enter a payout amount"); return; } const r = await fetch("/api/seller/payouts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ amount, idempotencyKey: `po_${Date.now()}_${Math.random().toString(36).slice(2, 8)}` }) }); const j = await r.json().catch(() => ({})); if (!r.ok) { showToast(j.error || "Could not request payout"); return; } showToast("Payout requested — admin review pending"); setPayoutAmount(""); load(); }
  async function createCampaign(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch("/api/seller/marketing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...campaignForm, targetProducts: campaignForm.targetProducts ? campaignForm.targetProducts.split(",").map((s: string) => s.trim()).filter(Boolean) : [], targetCategories: campaignForm.targetCategories ? campaignForm.targetCategories.split(",").map((s: string) => s.trim()).filter(Boolean) : [] })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { showToast(j.error || "Could not create campaign"); return; }
    showToast("Campaign created");
    setCampaignForm({ name: "", type: "custom", status: "draft", startAt: "", endAt: "", discountType: "", discountValue: "", couponCode: "", minOrder: "", maxDiscount: "", usageLimit: "", targetProducts: "", targetCategories: "", budget: "" });
    loadMarketing();
  }

  async function deleteCampaign(id: string) {
    if (!confirm("Archive this campaign? This cannot be undone.")) return;
    const r = await fetch(`/api/seller/marketing/${id}`, { method: "DELETE" });
    if (!r.ok) { showToast("Could not archive campaign"); return; }
    showToast("Campaign archived");
    loadMarketing();
  }

  const side = [{ id: "overview", label: "Overview", icon: <LayoutDashboard size={17} /> }, { id: "products", label: "Products", icon: <Package size={17} /> }, { id: "orders", label: "Orders", icon: <ShoppingBag size={17} /> }, { id: "store", label: "Store profile", icon: <StoreIcon size={17} /> }, { id: "payouts", label: "Payouts", icon: <Banknote size={17} /> }, { id: "promotions", label: "Promotions", icon: <TrendingUp size={17} /> }, { id: "marketing", label: "Marketing", icon: <Megaphone size={17} /> }, { id: "api", label: "API &amp; Integrations", icon: <ExternalLink size={17} /> }, { id: "downloads", label: "Digital Downloads", icon: <Download size={17} /> }, { id: "shipping", label: "Physical Inventory &amp; Shipping", icon: <Truck size={17} /> }];
  return (
    <div className="dash">
      <aside className="dash-side">
        <p className="tiny muted" style={{ fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em", padding: "0 12px" }}>Seller Central</p>
        <h2 style={{ fontSize: 19, margin: "6px 12px 18px" }}>{s.storeName}</h2>
        {side.map(x => <a key={x.id} href="#" className={tab === x.id ? "on" : ""} onClick={e => { e.preventDefault(); setTab(x.id); }}>{x.icon} {x.label}</a>)}
        <Link href={`/store?sellerId=${s.id}`}><StoreIcon size={17} /> View storefront</Link>
        <Link href="/developers" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--blue)", marginTop: 10, padding: "0 12px" }}><ExternalLink size={14} /> Developer docs</Link>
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
          <div className="panel"><h3 style={{ marginTop: 0 }}>Product performance</h3>
            {(data.analytics?.productPerformance || []).slice(0, 8).map((x: any) => <div key={x.productId} className="row-between small" style={{ padding: "7px 0", borderBottom: "1px solid var(--line-soft)" }}><span><b>{x.name}</b><span className="muted tiny" style={{ display: "block" }}>{x.views} views · {x.addToCart} add-to-bag · {x.unitsSold} sold · {x.conversionRate}% view→sale</span></span><b>{formatNGN(x.revenue)}</b></div>)}
            {(data.analytics?.productPerformance || []).length === 0 && <p className="muted small">No product data yet.</p>}
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}><a className="btn btn-outline btn-sm" href="/api/seller/export?kind=orders" download>Export orders CSV</a><a className="btn btn-outline btn-sm" href="/api/seller/export?kind=products" download>Export products CSV</a></div></div>
          <div className="panel"><h3 style={{ marginTop: 0 }}>Customer reviews</h3>
            <p className="small">Average rating <b>{data.reviewInsights?.avgRating || 0}★</b> from {data.reviewInsights?.total || 0} reviews{data.reviewInsights?.pendingModeration ? ` · ${data.reviewInsights.pendingModeration} awaiting moderation` : ""}</p>
            {(data.reviewInsights?.recent || []).map((r: any) => <div key={r.id} className="small" style={{ padding: "7px 0", borderBottom: "1px solid var(--line-soft)" }}><b>{r.name}</b> · {r.rating}★ <span className="muted">{r.comment?.slice(0, 120)}</span>{r.sellerResponse ? <span className="tiny muted" style={{ display: "block" }}>You responded: {r.sellerResponse.body.slice(0, 120)}</span> : <button className="chevron-link" style={{ fontSize: 12, marginLeft: 8 }} onClick={async () => { const body = prompt("Response to this review:"); if (body) { const rr = await fetch("/api/reviews", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "seller-response", id: r.id, response: body }) }); if (rr.ok) { showToast("Response posted"); load(); } else showToast("Could not respond"); } }}>Respond</button>}</div>)}
          </div>
          <div className="panel"><h3 style={{ marginTop: 0, display: "flex", gap: 8, alignItems: "center" }}><AlertTriangle size={18} /> Low stock</h3>
            {(data.analytics?.outOfStock || []).length > 0 && <p className="small" style={{ color: "var(--red)", fontWeight: 600 }}>{data.analytics.outOfStock.length} variant(s) out of stock — restock to resume sales.</p>}
            {data.lowStock.length === 0 ? <p className="muted small">Nothing is running low.</p> : data.lowStock.map((x: any, i: number) => <p key={i} className="small" style={{ margin: "7px 0" }}><b>{x.name}</b> — {x.variantLabel}: <span style={{ color: "var(--red)", fontWeight: 700 }}>{x.stock} left</span> <Link href={`/seller/products/${x.productId}/edit`} className="chevron-link" style={{ fontSize: 13, marginLeft: 8 }}>Restock</Link></p>)}</div>
        </>}
        {tab === "products" && <>
          <div className="row-between" style={{ marginBottom: 18 }}><div><h1 style={{ fontSize: 28, margin: 0 }}>Products</h1><p className="muted small" style={{ margin: "6px 0 0" }}>Seller edits go back for review before going live.</p></div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10 }}>
            <button onClick={() => setProductTypeFilter("all")} className={`chip ${productTypeFilter === "all" ? "chip-on" : ""}`}>All</button>
            <button onClick={() => setProductTypeFilter("physical")} className={`chip ${productTypeFilter === "physical" ? "chip-on" : ""}`}>Physical</button>
            <button onClick={() => setProductTypeFilter("digital")} className={`chip ${productTypeFilter === "digital" ? "chip-on" : ""}`}>Digital</button>
          </div>
          <Link href="/seller/products/new" className="btn btn-sm"><Plus size={16} /> New product</Link></div>
          <div className="panel" style={{ overflowX: "auto" }}><table className="tbl"><thead><tr><th>Product</th><th>Type</th><th>Price</th><th>Status</th><th>Stock</th><th></th></tr></thead><tbody>
            {data.products.filter((p: any) => productTypeFilter === "all" || p.productType === productTypeFilter).map((p: any) => <tr key={p.id}><td><b>{p.name}</b><span className="muted tiny" style={{ display: "block" }}>{p.brand} · {p.category}</span></td><td><span className={`pill ${p.productType === "digital" ? "blue" : "green"}`}>{p.productType === "digital" ? "Digital" : "Physical"}</span></td><td>{formatNGN(p.price)}</td><td><span className={`pill ${p.status === "ACTIVE" ? "green" : p.status === "PENDING_REVIEW" ? "orange" : "red"}`}>{p.status.replaceAll("_", " ")}</span></td><td>{p.productType === "digital" ? "∞" : (p.variants || []).reduce((s2: number, v: any) => s2 + v.stock, 0)}</td>
              <td style={{ whiteSpace: "nowrap" }}><Link href={`/seller/products/${p.id}/edit`} className="icon-btn" aria-label={`Edit ${p.name}`}><Pencil size={16} /></Link><button className="icon-btn" aria-label={`Delete ${p.name}`} onClick={() => deleteProduct(p.id, p.name)}><Trash2 size={16} /></button></td></tr>)}
          </tbody></table>{data.products.filter((p: any) => productTypeFilter === "all" || p.productType === productTypeFilter).length === 0 && <p className="muted" style={{ padding: 16 }}>No {productTypeFilter === "all" ? "products" : productTypeFilter} products yet.</p>}</div>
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
            <div className="field-block"><label>Store banner URL <span className="hint">(optional, https)</span></label><input className="input" value={storeForm.bannerUrl} onChange={e => setStoreForm({ ...storeForm, bannerUrl: e.target.value })} placeholder="https://…" /></div>
            <div className="field-block"><label>Store logo URL <span className="hint">(optional, https)</span></label><input className="input" value={storeForm.logoUrl} onChange={e => setStoreForm({ ...storeForm, logoUrl: e.target.value })} placeholder="https://…" /></div>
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
        {tab === "promotions" && <>
          <h1 style={{ fontSize: 28, marginTop: 0 }}>Promotions</h1>
          <p className="muted small">Coupons scoped to your store (and optionally a category). Discounts are validated server-side at checkout; you fund seller promotions from your share.</p>
          <form className="panel" onSubmit={createPromotion} style={{ maxWidth: 640, marginBottom: 18 }}>
            <div className="form-2">
              <div className="field-block"><label>Code</label><input className="input" required value={promoForm.code} onChange={e => setPromoForm({ ...promoForm, code: e.target.value })} placeholder="NOVA15" /></div>
              <div className="field-block"><label>Type</label><select className="input" value={promoForm.type} onChange={e => setPromoForm({ ...promoForm, type: e.target.value })}><option value="percent">Percent %</option><option value="fixed">Fixed NGN</option></select></div>
            </div>
            <div className="form-2">
              <div className="field-block"><label>Value</label><input className="input" required type="number" min="1" value={promoForm.value} onChange={e => setPromoForm({ ...promoForm, value: e.target.value })} /></div>
              <div className="field-block"><label>Category <span className="hint">(optional slug)</span></label><input className="input" value={promoForm.category} onChange={e => setPromoForm({ ...promoForm, category: e.target.value })} placeholder="phones" /></div>
            </div>
            <div className="form-2">
              <div className="field-block"><label>Max discount NGN <span className="hint">(optional)</span></label><input className="input" type="number" min="0" value={promoForm.maxDiscount} onChange={e => setPromoForm({ ...promoForm, maxDiscount: e.target.value })} /></div>
              <div className="field-block"><label>Min order NGN <span className="hint">(optional)</span></label><input className="input" type="number" min="0" value={promoForm.minOrder} onChange={e => setPromoForm({ ...promoForm, minOrder: e.target.value })} /></div>
            </div>
            <button className="btn btn-sm">Create promotion</button>
          </form>
          <div className="panel"><h3 style={{ marginTop: 0 }}>Your promotions</h3>
            {(data.promotions || []).length === 0 ? <p className="muted small">No promotions yet.</p> : <table className="tbl"><thead><tr><th>Code</th><th>Discount</th><th>Scope</th><th>Used</th><th></th></tr></thead><tbody>
              {data.promotions.map((c: any) => <tr key={c.id}><td><b>{c.code}</b></td><td>{c.type === "fixed" ? formatNGN(c.value) : `${c.value}%`}</td><td className="small">{c.scopeCategory ? `Category: ${c.scopeCategory}` : "Whole store"}</td><td>{c.usedCount || 0}</td><td><button className="icon-btn" aria-label={`Delete ${c.code}`} onClick={() => deletePromotion(c.id)}><Trash2 size={16} /></button></td></tr>)}
            </tbody></table>}
          </div>
        </>}
        {tab === "marketing" && <>
          <h1 style={{ fontSize: 28, margin: "0 0 8px" }}>Marketing Centre</h1><p className="muted" style={{ marginTop: 0 }}>Run campaigns, promotions and track product performance. All data is isolated to your store.</p>
          <p style={{ marginTop: 6 }}><Link href="/seller/marketing" className="btn btn-outline btn-sm" style={{ fontSize: 12 }}>Open full Marketing Centre &rarr;</Link></p>
          <div className="stats">
            <div className="stat"><span className="label">Active campaigns</span><div className="value">{marketingStats.active}</div><div className="sub">Currently running</div></div>
            <div className="stat"><span className="label">Impressions</span><div className="value">{marketingStats.impressions}</div><div className="sub">Campaign-influenced impressions</div></div>
            <div className="stat"><span className="label">Product views</span><div className="value">{marketingStats.views}</div><div className="sub">Campaign-influenced views</div></div>
            <div className="stat"><span className="label">Conversions</span><div className="value">{marketingStats.conversions}</div><div className="sub">Campaign-attributed purchases</div></div>
          </div>
          <div className="panel" style={{ marginTop: 16 }}>
            <h3 style={{ marginTop: 0, marginBottom: 12, fontSize: 17, display: "flex", gap: 8, alignItems: "center" }}><Megaphone size={18} /> Create campaign</h3>
            <form onSubmit={createCampaign} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, alignItems: "end" }}>
              <div className="field-block"><label>Campaign name</label><input className="input" value={campaignForm.name} onChange={e => setCampaignForm({ ...campaignForm, name: e.target.value })} required /></div>
              <div className="field-block"><label>Type</label><select className="input" value={campaignForm.type} onChange={e => setCampaignForm({ ...campaignForm, type: e.target.value as any })}>
                <option value="custom">Custom</option><option value="flash_sale">Flash sale</option><option value="discount">Discount</option><option value="seasonal">Seasonal</option><option value="product_promo">Product promotion</option></select></div>
              <div className="field-block"><label>Status</label><select className="input" value={campaignForm.status} onChange={e => setCampaignForm({ ...campaignForm, status: e.target.value as any })}>
                <option value="draft">Draft</option><option value="scheduled">Scheduled</option><option value="active">Active</option></select></div>
              <div className="field-block"><label>Discount type</label><select className="input" value={campaignForm.discountType} onChange={e => setCampaignForm({ ...campaignForm, discountType: e.target.value as any })}>
                <option value="">None</option><option value="percent">Percentage</option><option value="fixed">Fixed amount</option></select></div>
              <div className="field-block"><label>Discount value</label><input className="input" type="number" value={campaignForm.discountValue} onChange={e => setCampaignForm({ ...campaignForm, discountValue: e.target.value })} /></div>
              <div className="field-block"><label>Coupon code (optional)</label><input className="input" value={campaignForm.couponCode} onChange={e => setCampaignForm({ ...campaignForm, couponCode: e.target.value })} placeholder="SUMMER20" /></div>
              <div className="field-block"><label>Start date</label><input className="input" type="datetime-local" value={campaignForm.startAt} onChange={e => setCampaignForm({ ...campaignForm, startAt: e.target.value })} /></div>
              <div className="field-block"><label>End date</label><input className="input" type="datetime-local" value={campaignForm.endAt} onChange={e => setCampaignForm({ ...campaignForm, endAt: e.target.value })} /></div>
              <div className="field-block"><label>Target products (IDs, comma separated)</label><input className="input" value={campaignForm.targetProducts} onChange={e => setCampaignForm({ ...campaignForm, targetProducts: e.target.value })} placeholder="prod_1, prod_2" /></div>
              <div className="field-block"><label>Target categories (comma separated)</label><input className="input" value={campaignForm.targetCategories} onChange={e => setCampaignForm({ ...campaignForm, targetCategories: e.target.value })} placeholder="phones, laptops" /></div>
              <div style={{ gridColumn: "1 / -1", display: "flex", gap: 10, marginTop: 6 }}><button className="btn" type="submit">Create campaign</button><button className="btn btn-outline" type="button" onClick={() => setCampaignForm({ name: "", type: "custom", status: "draft", startAt: "", endAt: "", discountType: "", discountValue: "", couponCode: "", minOrder: "", maxDiscount: "", usageLimit: "", targetProducts: "", targetCategories: "", budget: "" })}>Reset</button></div>
            </form>
          </div>
          <div className="panel" style={{ marginTop: 16 }}>
            <h3 style={{ marginTop: 0, marginBottom: 10, fontSize: 17 }}>Your campaigns</h3>
            {campaignLoading ? <div className="skel" style={{ height: 200 }} /> : campaigns.length === 0 ? <p className="muted small">No campaigns yet. Create your first campaign to promote your products.</p> : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {campaigns.map((c: any) => (
                  <div key={c.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 12px", borderBottom: "1px solid var(--line-soft)" }}>
                    <div>
                      <div style={{ display: "flex", gap: 8, alignItems: "center" }}><b style={{ fontSize: 14 }}>{c.name}</b><span className={`pill ${c.status === "active" ? "green" : c.status === "scheduled" ? "blue" : c.status === "draft" ? "orange" : "grey"}`} style={{ fontSize: 11, padding: "2px 8px" }}>{String(c.status).replaceAll("_", " ")}</span></div>
                      <div className="muted small">{c.type} · {c.couponCode ? "Coupon: " + c.couponCode : "—"}{c.discountType ? ` · ${c.discountType} ${c.discountValue}%` : ""}</div>
                    </div>
                    <div style={{ display: "flex", gap: 6 }}><button onClick={() => deleteCampaign(c.id)} className="icon-btn" style={{ color: "var(--red)" }} title="Archive">🗑</button></div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>}
        {tab === "api" && <>
          <h1 style={{ fontSize: 28, marginTop: 0 }}>API &amp; Integrations</h1>
          <p className="muted small" style={{ marginBottom: 22 }}>Connect RUPHL to n8n, Make, Zapier, or custom applications. Each API key is unique to your store and can never access another seller&apos;s data.</p>

          {revealedKey && revealedKeyId && (
            <div style={{ background: "#fff7e8", border: "1px solid #f0d9ae", borderRadius: "var(--radius-card)", padding: 16, marginBottom: 20 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                <Key size={16} color="#7a4d00" />
                <b style={{ color: "#7a4d00", fontSize: 13 }}>New API key created — copy it now</b>
              </div>
              <div style={{ background: "#000", color: "#fff", borderRadius: 8, padding: 12, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 12, overflowX: "auto", display: "flex", alignItems: "center", gap: 8 }}>
                <code style={{ flex: 1 }}>{revealedKey}</code>
                <button onClick={() => {
                  navigator.clipboard.writeText(revealedKey || "").then(() => showToast("Key copied to clipboard"));
                }} className="btn btn-sm btn-outline" style={{ fontSize: 11, padding: "6px 10px" }}>Copy</button>
              </div>
              <p style={{ color: "#7a4d00", fontSize: 12, margin: "8px 0 0" }}>Warning: this key is shown only once. Store it securely.</p>
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 24 }}>
            <div className="panel">
              <h3 style={{ marginTop: 0, fontSize: 16 }}>Generate new API key</h3>
              <p className="muted small" style={{ marginBottom: 12 }}>Keys are shown once at creation time.</p>
              <form onSubmit={createApiKey} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div className="field-block"><label>Key name</label><input className="input" required value={apiKeyName} onChange={e => setApiKeyName(e.target.value)} placeholder="n8n inventory sync" /></div>
                <div className="field-block"><label>Scopes</label>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {["products:read", "products:write", "inventory:read", "inventory:write", "orders:read", "orders:fulfill", "analytics:read", "webhooks:manage"].map(scope => (
                      <label key={scope} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, cursor: "pointer" }}>
                        <input type="checkbox" checked={apiKeyScopes.includes(scope)} onChange={e => {
                          setApiKeyScopes(e.target.checked ? [...apiKeyScopes, scope] : apiKeyScopes.filter(s => s !== scope));
                        }} />
                        {scope}
                      </label>
                    ))}
                  </div>
                  <p className="tiny muted" style={{ marginTop: 6 }}>Grant only the scopes your integration needs.</p>
                </div>
                <button className="btn btn-sm" type="submit" disabled={apiKeyLoading}>{apiKeyLoading ? "Creating…" : "Generate key"}</button>
              </form>
            </div>
            <div className="panel">
              <h3 style={{ marginTop: 0, fontSize: 16 }}>Your API keys</h3>
              <p className="muted small" style={{ marginBottom: 12 }}>
                <Link href="/developers" className="btn btn-ghost btn-sm" style={{ fontSize: 11 }}>View developer docs &rarr;</Link>
              </p>
              {apiKeyLoading ? <div className="skel" style={{ height: 200, width: "100%" }} /> : (
                apiKeys.length === 0 ? <p className="muted small">No API keys yet. Generate one to connect n8n, Make, or custom apps.</p> : (
                  <div style={{ overflowX: "auto" }}>
                    <table className="tbl" style={{ fontSize: 12 }}>
                      <thead>
                        <tr><th>Name</th><th>Prefix</th><th>Scopes</th><th>Status</th><th>Last used</th><th></th></tr>
                      </thead>
                      <tbody>
                        {apiKeys.map(k => (
                          <tr key={k.id}>
                            <td><b>{k.name}</b></td>
                            <td style={{ fontFamily: "ui-monospace, monospace", fontSize: 11 }}>{k.keyPrefix}</td>
                            <td className="small muted">{k.scopes?.join(", ") || "—"}</td>
                            <td><span className={`pill ${k.status === "active" ? "green" : "red"}`} style={{ fontSize: 10, padding: "2px 6px" }}>{k.status}</span></td>
                            <td className="small">{k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleDateString() : "Never"}</td>
                            <td style={{ whiteSpace: "nowrap" }}>
                              {revealedKeyId === k.id && revealedKey ? (
                                <>
                                  <button onClick={() => setRevealedKey(null)} className="icon-btn" title="Hide"><EyeOff size={14} /></button>
                                  <button onClick={() => {
                                    navigator.clipboard.writeText(revealedKey || "").then(() => showToast("Key copied"));
                                  }} className="icon-btn" title="Copy"><Copy size={14} /></button>
                                </>
                              ) : (
                                <button onClick={() => { setRevealedKeyId(k.id); setRevealedKey("REVEALING"); }} className="icon-btn" title="Reveal key (shown once at creation)">👁</button>
                              )}
                              <button onClick={() => regenerateKey(k.id)} className="icon-btn" title="Regenerate">↻</button>
                              <button onClick={() => revokeKey(k.id)} className="icon-btn" style={{ color: "var(--red)" }} title="Revoke">🗑</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              )}
              {apiKeys.length > 0 && (
                <p className="tiny muted" style={{ marginTop: 8 }}>Keys shown above were created previously — their full values are not stored and cannot be revealed again. Regenerate if lost.</p>
              )}
            </div>
          </div>
        </>}
        {tab === "downloads" && <>
          <h1 style={{ fontSize: 28, marginTop: 0 }}>Digital Downloads</h1>
          <p className="muted small" style={{ marginBottom: 22 }}>Secure download activity for your digital products. Links are single-use, expiring and never expose permanent file URLs.</p>
          {(!data || !data.analyticsExtras) ? <div className="skel" style={{ height: 260 }} /> : <>
            <div className="stats">
              <div className="stat"><span className="label">Download links generated</span><div className="value">{data.analyticsExtras.digitalDownloads.total}</div><div className="sub">Signed, expiring links</div></div>
              <div className="stat"><span className="label">Downloads completed</span><div className="value">{data.analyticsExtras.digitalDownloads.used}</div><div className="sub">Buyer file retrievals</div></div>
              <div className="stat"><span className="label">Digital revenue</span><div className="value">{formatNGN(data.analyticsExtras.typeBreakdown.digital.revenue)}</div><div className="sub">{data.analyticsExtras.typeBreakdown.digital.units} units sold</div></div>
              <div className="stat"><span className="label">Live digital products</span><div className="value">{data.analyticsExtras.typeBreakdown.digital.active}</div><div className="sub">of {data.analyticsExtras.typeBreakdown.digital.products} listed</div></div>
            </div>
            <div className="panel"><h3 style={{ marginTop: 0, fontSize: 16 }}>Recent downloads</h3>
              {data.analyticsExtras.digitalDownloads.recent.length > 0 ? (
                <div style={{ overflowX: "auto" }}><table className="tbl"><thead><tr><th>Product</th><th>Buyer</th><th>File</th><th>Status</th><th>At</th></tr></thead><tbody>
                  {data.analyticsExtras.digitalDownloads.recent.map((d: any, i: number) => <tr key={i}><td><b>{d.productId}</b></td><td>{String(d.userId || "").slice(0, 12)}…</td><td>{d.fileName}</td><td><span className={`pill ${d.usedAt ? "green" : "orange"}`}>{d.usedAt ? "Delivered" : "Pending"}</span></td><td className="small">{d.createdAt ? new Date(d.createdAt).toLocaleString() : "—"}</td></tr>)}
                </tbody></table></div>
              ) : <p className="muted small" style={{ padding: 16 }}>No download activity yet.</p>}
            </div>
          </>}
        </>}
        {tab === "shipping" && <>
          <h1 style={{ fontSize: 28, marginTop: 0 }}>Physical Inventory &amp; Shipping</h1>
          <p className="muted small" style={{ marginBottom: 22 }}>Stock movements and fulfilment status for your physical products.</p>
          {(!data || !data.analyticsExtras) ? <div className="skel" style={{ height: 260 }} /> : <>
            <div className="stats">
              <div className="stat"><span className="label">Physical products</span><div className="value">{data.analyticsExtras.typeBreakdown.physical.active}</div><div className="sub">of {data.analyticsExtras.typeBreakdown.physical.products} listed</div></div>
              <div className="stat"><span className="label">Physical revenue</span><div className="value">{formatNGN(data.analyticsExtras.typeBreakdown.physical.revenue)}</div><div className="sub">{data.analyticsExtras.typeBreakdown.physical.units} units sold</div></div>
              <div className="stat"><span className="label">Orders to ship</span><div className="value">{data.analyticsExtras.shipping.pendingShip}</div><div className="sub">Processing / ready for dispatch</div></div>
              <div className="stat"><span className="label">Delivered</span><div className="value">{data.analyticsExtras.shipping.delivered}</div><div className="sub">Physical orders completed</div></div>
            </div>
            <div className="panel"><h3 style={{ marginTop: 0, fontSize: 16 }}>Low stock (physical)</h3>
              {(data.lowStock && data.lowStock.length > 0 ? data.lowStock : []).map((x: any, i: number) => <p key={i} className="small" style={{ margin: "7px 0" }}><b>{x.name}</b> — {x.variantLabel}: <span style={{ color: "var(--red)", fontWeight: 700 }}>{x.stock} left</span> <Link href={`/seller/products/${x.productId}/edit`} className="chevron-link" style={{ fontSize: 13, marginLeft: 8 }}>Restock</Link></p>)}</div>
            <div className="panel"><h3 style={{ marginTop: 0, fontSize: 16 }}>Shipping status</h3>
              <div className="stats">
                {Object.entries(data.analyticsExtras.shipping.byStatus || {}).map(([status, count]: any) => <div key={status} className="stat"><span className="label">{status.replaceAll("_", " ")}</span><div className="value">{count}</div></div>)}
              </div>
            </div>
          </>}
        </>}
      </main>
    </div>
  );
}
