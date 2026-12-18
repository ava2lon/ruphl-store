"use client";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { LayoutDashboard, Megaphone, Tag, TrendingUp, Activity, Bot, Share2, Sliders, Users, Shield, Trash2, Link as LinkIcon, Play, ClipboardList, Router as RouterIcon } from "lucide-react";
import { useStore } from "@/components/StoreContext";
import { formatNGN } from "@/lib/pricing";

const TABS: { id: string; label: string; icon: ReactNode }[] = [
  { id: "overview", label: "Overview", icon: <LayoutDashboard size={17} /> },
  { id: "campaigns", label: "Campaigns", icon: <Megaphone size={17} /> },
  { id: "promotions", label: "Promotions", icon: <Tag size={17} /> },
  { id: "analytics", label: "Analytics", icon: <Activity size={17} /> },
  { id: "ai", label: "AI Assistant", icon: <Bot size={17} /> },
  { id: "social", label: "Social Sharing", icon: <Share2 size={17} /> },
  { id: "seo", label: "SEO", icon: <Sliders size={17} /> },
  { id: "retention", label: "Retention", icon: <Users size={17} /> },
  { id: "affiliate", label: "Affiliate", icon: <LinkIcon size={17} /> },
  { id: "automation", label: "Automation", icon: <Shield size={17} /> },
];

function fmtDate(v: string | null | undefined) {
  if (!v) return "—";
  try { return new Date(v).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }); } catch { return v; }
}
function statusPill(status: string) {
  const color = status === "active" ? "green" : status === "scheduled" ? "blue" : status === "completed" ? "grey" : "orange";
  return <span className={`pill ${color}`} style={{ fontSize: 11, padding: "2px 8px" }}>{String(status).replaceAll("_", " ")}</span>;
}

export default function MarketingCentre() {
  const { user, showToast } = useStore();
  const [tab, setTab] = useState("overview");
  const [loading, setLoading] = useState(false);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [promotions, setPromotions] = useState<any[]>([]);
  const [segments, setSegments] = useState<any[]>([]);
  const [retention, setRetention] = useState<any[]>([]);
  const [abandoned, setAbandoned] = useState<any[]>([]);
  const [affiliate, setAffiliate] = useState<any>({});
  const [analytics, setAnalytics] = useState<any>({});
  const [socialShares, setSocialShares] = useState<any[]>([]);
  const [seoList, setSeoList] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);

  // forms
  const [cf, setCF] = useState({ name: "", type: "custom", status: "draft", startAt: "", endAt: "", discountType: "", discountValue: "", couponCode: "", minOrder: "", maxDiscount: "", usageLimit: "", targetProducts: "", targetCategories: "", budget: "" });
  const [pf, setPF] = useState({ code: "", type: "percent", value: "", value2: "", maxDiscount: "", minOrder: "", startsAt: "", endsAt: "", usageLimit: "", perUserLimit: "", firstOrderOnly: "false", scopeCategory: "", scopeProductIds: "", isActive: "true" });
  const [seof, setSeof] = useState({ targetType: "product", targetId: "", title: "", description: "", ogImage: "", noindex: "false", canonicalUrl: "" });
  const [retf, setRetf] = useState({ type: "follow_up", status: "draft", subject: "", body: "", channels: ["in_app"], segmentIds: "", startsAt: "", endsAt: "" });
  const [segf, setSegf] = useState({ name: "", rule: {}, isDynamic: true });
  const [af, setAF] = useState({ name: "Affiliate Programme", commissionPercent: "5", commissionKoboFlat: "0", cookieDays: "30", minPayoutKobo: "0", terms: "" });
  const [lf, setLF] = useState({ code: "", urlSlug: "", targetUrl: "" });
  const [aiAction, setAiAction] = useState("product_ad");
  const [aiCtx, setAiCtx] = useState({ productName: "", productDescription: "", price: "", discountPercent: "", campaignName: "", platform: "whatsapp", tone: "minimal" });
  const [aiResult, setAiResult] = useState<any>(null);

  const get = useCallback(async (path: string) => {
    const r = await fetch(path);
    return r.ok ? r.json() : null;
  }, []);

  const loadOverview = useCallback(async () => {
    const [c, an] = await Promise.all([get("/api/seller/marketing"), get("/api/seller/marketing/analytics")]);
    if (c) setCampaigns(c.campaigns || []);
    if (an) setAnalytics(an);
    const promos = await get("/api/seller/promotions");
    if (promos) setPromotions(promos.promotions || []);
  }, [get]);

  const loadAll = useCallback(async () => {
    await loadOverview();
    const [seg, ret, aff, soc, seo] = await Promise.all([
      get("/api/seller/retention/segments"), get("/api/seller/retention"),
      get("/api/seller/affiliate"), get("/api/seller/marketing/social"),
      get("/api/seller/marketing/seo"),
    ]);
    if (seg) setSegments(seg.segments || []);
    if (ret) setRetention(ret.campaigns || []);
    if (aff) setAffiliate(aff);
    if (soc) setSocialShares(soc.shares || []);
    if (seo) setSeoList(seo.seo || []);
    const prod = await get("/api/products?limit=100&status=ACTIVE");
    if (prod) setProducts(prod.products || []);
  }, [get, loadOverview]);

  useEffect(() => { if (user) loadAll(); }, [user?.id, loadAll]); // eslint-disable-line react-hooks/exhaustive-deps

  const postJson = useCallback(async (path: string, body: any) => {
    setLoading(true);
    try {
      const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { showToast(j.error || "Request failed"); return null; }
      showToast("Saved");
      return j;
    } finally { setLoading(false); }
  }, [showToast]);

  const del = useCallback(async (path: string, msg: string) => {
    setLoading(true);
    try {
      const r = await fetch(path, { method: "DELETE" });
      if (!r.ok) { const j = await r.json().catch(() => ({})); showToast(j.error || "Delete failed"); return false; }
      showToast(msg); return true;
    } finally { setLoading(false); }
  }, [showToast]);

  // ---------------- campaign form ----------------
  const createCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetProducts = cf.targetProducts.split(",").map(s => s.trim()).filter(Boolean);
    const targetCategories = cf.targetCategories.split(",").map(s => s.trim()).filter(Boolean);
    const j = await postJson("/api/seller/marketing", {
      name: cf.name, type: cf.type, status: cf.status, startAt: cf.startAt || null, endAt: cf.endAt || null,
      discountType: cf.discountType || null, discountValue: cf.discountValue ? Number(cf.discountValue) : undefined,
      couponCode: cf.couponCode || null, minOrder: cf.minOrder ? Number(cf.minOrder) : undefined,
      maxDiscount: cf.maxDiscount ? Number(cf.maxDiscount) : undefined, usageLimit: cf.usageLimit ? Number(cf.usageLimit) : undefined,
      targetProducts, targetCategories, budget: cf.budget ? Number(cf.budget) : undefined,
    });
    if (j) { setCF({ name: "", type: "custom", status: "draft", startAt: "", endAt: "", discountType: "", discountValue: "", couponCode: "", minOrder: "", maxDiscount: "", usageLimit: "", targetProducts: "", targetCategories: "", budget: "" }); loadOverview(); }
  };

  const archiveCampaign = async (id: string) => {
    if (!window.confirm("Archive this campaign?")) return;
    if (await del(`/api/seller/marketing/${id}`, "Campaign archived")) loadOverview();
  };

  // ---------------- promotion form ----------------
  const createPromotion = async (e: React.FormEvent) => {
    e.preventDefault();
    const j = await postJson("/api/seller/promotions", {
      kind: "promotion", code: pf.code, type: pf.type, value: Number(pf.value || 0), value2: pf.value2 ? Number(pf.value2) : undefined,
      maxDiscount: pf.maxDiscount ? Number(pf.maxDiscount) : undefined, minOrder: pf.minOrder ? Number(pf.minOrder) : undefined,
      startsAt: pf.startsAt || null, endsAt: pf.endsAt || null, usageLimit: pf.usageLimit ? Number(pf.usageLimit) : undefined,
      perUserLimit: pf.perUserLimit ? Number(pf.perUserLimit) : undefined, firstOrderOnly: pf.firstOrderOnly === "true",
      scopeCategory: pf.scopeCategory || null, scopeProductIds: pf.scopeProductIds.split(",").map(s => s.trim()).filter(Boolean),
      isActive: pf.isActive === "true",
    });
    if (j) { setPF({ code: "", type: "percent", value: "", value2: "", maxDiscount: "", minOrder: "", startsAt: "", endsAt: "", usageLimit: "", perUserLimit: "", firstOrderOnly: "false", scopeCategory: "", scopeProductIds: "", isActive: "true" }); loadOverview(); }
  };

  const archivePromotion = async (id: string) => {
    if (!window.confirm("Delete this promotion?")) return;
    if (await del(`/api/seller/promotions?id=${id}`, "Promotion removed")) loadOverview();
  };

  // ---------------- AI ----------------
  const runAI = async () => {
    const j = await postJson("/api/seller/ai-marketing", { action: aiAction, ...aiCtx });
    if (j) setAiResult(j.result);
  };

  // ---------------- SEO ----------------
  const saveSeo = async (e: React.FormEvent) => {
    e.preventDefault();
    const j = await postJson("/api/seller/marketing/seo", seof);
    if (j) { setSeof({ targetType: "product", targetId: "", title: "", description: "", ogImage: "", noindex: "false", canonicalUrl: "" }); loadAll(); }
  };

  // ---------------- Retention ----------------
  const createRetention = async (e: React.FormEvent) => {
    e.preventDefault();
    const j = await postJson("/api/seller/retention", {
      type: retf.type, status: retf.status, subject: retf.subject, body: retf.body,
      channels: retf.channels, segmentIds: retf.segmentIds.split(",").map(s => s.trim()).filter(Boolean),
      startsAt: retf.startsAt || null, endsAt: retf.endsAt || null,
    });
    if (j) { setRetf({ type: "follow_up", status: "draft", subject: "", body: "", channels: ["in_app"], segmentIds: "", startsAt: "", endsAt: "" }); loadAll(); }
  };

  const sendRetention = async (id: string) => {
    if (!window.confirm("Send this campaign to segment members now? Marketing consent is respected.")) return;
    const j = await postJson("/api/seller/retention", { id, action: "send" });
    if (j) { showToast(`Sent to ${j.sent} member${j.sent !== 1 ? "s" : ""}`); loadAll(); }
  };

  const createSegment = async (e: React.FormEvent) => {
    e.preventDefault();
    const j = await postJson("/api/seller/retention/segments", { name: segf.name, rule: segf.rule, isDynamic: segf.isDynamic });
    if (j) { setSegf({ name: "", rule: {}, isDynamic: true }); loadAll(); }
  };

  // ---------------- Affiliate ----------------
  const createProgram = async () => {
    const j = await postJson("/api/seller/affiliate", { action: "create-program", ...af });
    if (j) { setAF({ name: "Affiliate Programme", commissionPercent: "5", commissionKoboFlat: "0", cookieDays: "30", minPayoutKobo: "0", terms: "" }); loadAll(); }
  };
  const createLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const j = await postJson("/api/seller/affiliate", { action: "create-link", ...lf });
    if (j) { setLF({ code: "", urlSlug: "", targetUrl: "" }); loadAll(); }
  };

  // ---------------- Social ----------------
  const sharePlatforms = ["whatsapp", "facebook", "instagram", "x", "telegram"] as const;
  const [socialForm, setSocialForm] = useState({ productId: "", platform: "whatsapp" as string, message: "", refCode: "" });
  const [shareResult, setShareResult] = useState<any>(null);

  const createShare = async (e: React.FormEvent) => {
    e.preventDefault();
    const j = await postJson("/api/seller/marketing/social", socialForm);
    if (j) { setShareResult(j.share); showToast("Tracking link created"); loadAll(); }
  };

  const baseUrl = () => process.env.NEXT_PUBLIC_SITE_URL || "https://ruphl-store.vercel.app";

  if (!user) return null;
  if (user.role !== "SELLER" && user.role !== "ADMIN") return null;

  return (
    <main className="wrap-wide" style={{ paddingTop: 10 }}>
      <div className="page-head" style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
        <Megaphone size={28} style={{ color: "var(--ink)" }} />
        <div>
          <h1 style={{ margin: 0, fontSize: 28 }}>Marketing Centre</h1>
          <p className="muted" style={{ margin: 0 }}>Campaigns, promotions and growth tools for <b>{user.name}</b>\u2019s store. All data is isolated to your store.</p>
        </div>
      </div>

      <nav className="tabs" style={{ display: "flex", gap: 0, borderBottom: "1px solid var(--line-soft)", marginBottom: 22, overflowX: "auto" }}>
        {TABS.map(x => (
          <a key={x.id} href="#" className={`nav-link ${tab === x.id ? "on" : ""} hide-m`} onClick={e => { e.preventDefault(); setTab(x.id); }} style={{ padding: "10px 14px", fontSize: 13, borderBottom: tab === x.id ? "2px solid var(--btn)" : "2px solid transparent" }}>{x.icon} {x.label}</a>
        ))}
      </nav>

      {/* ---------------- Overview ---------------- */}
      {tab === "overview" && (
        <>
          <h2 style={{ fontSize: 20, margin: "0 0 10px" }}>Overview</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 12, marginBottom: 22 }}>
            <div className="stat"><span className="label">Active campaigns</span><div className="value">{campaigns.filter((c: any) => c.status === "active").length}</div><div className="sub">Currently running</div></div>
            <div className="stat"><span className="label">Impressions</span><div className="value">{analytics.events?.impressions ?? 0}</div><div className="sub">Campaign-influenced impressions</div></div>
            <div className="stat"><span className="label">Product views</span><div className="value">{analytics.events?.views ?? 0}</div><div className="sub">Campaign-influenced views</div></div>
            <div className="stat"><span className="label">Add to cart</span><div className="value">{analytics.events?.addToCart ?? 0}</div><div className="sub">From campaign traffic</div></div>
            <div className="stat"><span className="label">Purchases</span><div className="value">{analytics.events?.purchases ?? 0}</div><div className="sub">Campaign-attributed purchases</div></div>
            <div className="stat"><span className="label">Conversion rate</span><div className="value">{analytics.conversionRate ?? 0}%</div><div className="sub">Purchases ÷ views</div></div>
            <div className="stat"><span className="label">Attributed revenue</span><div className="value">{formatNGN(analytics.attributedRevenue ?? 0)}</div><div className="sub">Orders using campaign coupons</div></div>
            <div className="stat"><span className="label">Coupon redemptions</span><div className="value">{analytics.redemptionRedemptions ?? 0}</div><div className="sub">NGN {formatNGN(analytics.redemptionDiscount ?? 0)} discounted</div></div>
          </div>
          <div className="panel" style={{ marginBottom: 16 }}>
            <h3 style={{ marginTop: 0, fontSize: 17 }}>Campaign performance</h3>
            {analytics.campaigns?.length === 0 ? <p className="muted small">No campaign metrics yet. Create a campaign and start tracking events.</p> : (
              <div style={{ overflowX: "auto" }}>
                <table className="tbl" style={{ fontSize: 13 }}>
                  <thead><tr><th>Campaign</th><th>Status</th><th>Type</th><th>Impressions</th><th>Views</th><th>Add to cart</th><th>Purchases</th><th>Revenue</th><th>Conversion</th></tr></thead>
                  <tbody>
                    {analytics.campaigns.map((c: any) => (
                      <tr key={c.id}><td><b>{c.name}</b></td><td>{statusPill(c.status)}</td><td className="small">{c.type}</td><td>{c.impressions}</td><td>{c.views}</td><td>{c.addToCart}</td><td>{c.purchases}</td><td>{formatNGN(c.revenue || 0)}</td><td>{c.conversionRate}%</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <div className="panel">
            <h3 style={{ marginTop: 0, fontSize: 17 }}>Top products (campaign traffic)</h3>
            {analytics.topProducts?.length === 0 ? <p className="muted small">No product traffic yet.</p> : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {analytics.topProducts.map((p: any) => (
                  <div key={p.productId} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: "1px solid var(--line-soft)" }}>
                    <b>{p.name}</b>
                    <div style={{ flex: 1 }}></div>
                    <span className="small muted">{p.views} views · {p.addToCart} cart · {p.purchases} bought</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* ---------------- Campaigns ---------------- */}
      {tab === "campaigns" && (
        <>
          <h2 style={{ fontSize: 20, margin: "0 0 10px" }}>Campaigns</h2>
          <p className="muted small" style={{ marginBottom: 14 }}>Create and run campaigns. Draft → Scheduled → Active → Completed. Webhooks fire on creation and completion for n8n automations.</p>
          <form className="panel" onSubmit={createCampaign} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 10, marginBottom: 18 }}>
            <div className="field-block"><label>Campaign name</label><input className="input" required value={cf.name} onChange={e => setCF({ ...cf, name: e.target.value })} /></div>
            <div className="field-block"><label>Type</label><select className="input" value={cf.type} onChange={e => setCF({ ...cf, type: e.target.value })}>
              <option>custom</option><option>flash_sale</option><option>discount</option><option>seasonal</option><option>product_promo</option>
            </select></div>
            <div className="field-block"><label>Status</label><select className="input" value={cf.status} onChange={e => setCF({ ...cf, status: e.target.value })}>
              <option>draft</option><option>scheduled</option><option>active</option></select></div>
            <div className="field-block"><label>Starts at</label><input className="input" type="datetime-local" value={cf.startAt} onChange={e => setCF({ ...cf, startAt: e.target.value })} /></div>
            <div className="field-block"><label>Expires at</label><input className="input" type="datetime-local" value={cf.endAt} onChange={e => setCF({ ...cf, endAt: e.target.value })} /></div>
            <div className="field-block"><label>Discount type</label><select className="input" value={cf.discountType} onChange={e => setCF({ ...cf, discountType: e.target.value })}>
              <option value="">None</option><option value="percent">Percentage</option><option value="fixed">Fixed amount</option></select></div>
            <div className="field-block"><label>Discount value</label><input className="input" type="number" value={cf.discountValue} onChange={e => setCF({ ...cf, discountValue: e.target.value })} /></div>
            <div className="field-block"><label>Coupon code (optional)</label><input className="input" value={cf.couponCode} onChange={e => setCF({ ...cf, couponCode: e.target.value })} placeholder="SUMMER20" /></div>
            <div className="field-block"><label>Min order NGN</label><input className="input" type="number" value={cf.minOrder} onChange={e => setCF({ ...cf, minOrder: e.target.value })} /></div>
            <div className="field-block"><label>Target products (IDs)</label><input className="input" value={cf.targetProducts} onChange={e => setCF({ ...cf, targetProducts: e.target.value })} placeholder="p_1, p_2" /></div>
            <div className="field-block"><label>Target categories</label><input className="input" value={cf.targetCategories} onChange={e => setCF({ ...cf, targetCategories: e.target.value })} placeholder="phones" /></div>
            <div style={{ gridColumn: "1 / -1", display: "flex", gap: 10, alignItems: "center" }}>
              <button className="btn" type="submit" disabled={loading}>{loading ? "Creating…" : "Create campaign"}</button>
              <button className="btn btn-outline" type="button" onClick={() => setCF({ name: "", type: "custom", status: "draft", startAt: "", endAt: "", discountType: "", discountValue: "", couponCode: "", minOrder: "", maxDiscount: "", usageLimit: "", targetProducts: "", targetCategories: "", budget: "" })}>Reset</button>
            </div>
          </form>
          <div className="panel">
            <h3 style={{ marginTop: 0, fontSize: 17 }}>Your campaigns</h3>
            {campaigns.length === 0 ? <p className="muted small">No campaigns yet.</p> : (
              <div style={{ overflowX: "auto" }}>
                <table className="tbl" style={{ fontSize: 13 }}>
                  <thead><tr><th>Campaign</th><th>Type</th><th>Status</th><th>Dates</th><th>Coupon</th><th>Views</th><th>Conv.</th><th></th></tr></thead>
                  <tbody>
                    {campaigns.map((c: any) => (
                      <tr key={c.id}>
                        <td><b>{c.name}</b><div className="small muted">{fmtDate(c.createdAt)}</div></td>
                        <td className="small">{c.type}</td><td>{statusPill(c.status)}</td>
                        <td className="small">{fmtDate(c.startAt)} → {fmtDate(c.endAt)}</td>
                        <td className="small">{c.couponCode || "—"}</td>
                        <td>{c.views || 0}</td><td>{c.conversions ? Math.round(c.conversions / Math.max(1, c.views) * 1000) / 10 : 0}%</td>
                        <td style={{ whiteSpace: "nowrap" }}><button onClick={() => archiveCampaign(c.id)} className="icon-btn" style={{ color: "var(--red)" }}><Trash2 size={16} /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* ---------------- Promotions ---------------- */}
      {tab === "promotions" && (
        <>
          <h2 style={{ fontSize: 20, margin: "0 0 10px" }}>Promotions &amp; Discounts</h2>
          <p className="muted small" style={{ marginBottom: 14 }}>All discounts are validated server-side at checkout. Codes are unique per store; flash sales cannot overlap on the same product.</p>
          <form className="panel" onSubmit={createPromotion} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))", gap: 10, marginBottom: 18 }}>
            <div className="field-block"><label>Code</label><input className="input" required value={pf.code} onChange={e => setPF({ ...pf, code: e.target.value })} placeholder="WINTER25" /></div>
            <div className="field-block"><label>Type</label><select className="input" required value={pf.type} onChange={e => setPF({ ...pf, type: e.target.value })}>
              <option>percent</option><option>fixed</option><option>bogo</option><option>bundle</option><option>minimum_order</option><option>flash_sale</option>
            </select></div>
            <div className="field-block"><label>Value</label><input className="input" type="number" required value={pf.value} onChange={e => setPF({ ...pf, value: e.target.value })} />{(pf.type === "percent" && <span className="tiny muted">1–90 %</span>)}</div>
            {pf.type === "bogo" && <div className="field-block"><label>Get free per N bought</label><input className="input" type="number" value={pf.value2} onChange={e => setPF({ ...pf, value2: e.target.value })} /></div>}
            {pf.type === "bundle" && <div className="field-block"><label>Bundle % when qty ≥ N</label><input className="input" type="number" value={pf.value} onChange={e => setPF({ ...pf, value: e.target.value })} /><div className="tiny muted">Buy N → value2% off — set N below</div><input className="input" type="number" value={pf.value2} onChange={e => setPF({ ...pf, value2: e.target.value })} placeholder="threshold qty" /></div>}
            <div className="field-block"><label>Max discount NGN</label><input className="input" type="number" value={pf.maxDiscount} onChange={e => setPF({ ...pf, maxDiscount: e.target.value })} /></div>
            <div className="field-block"><label>Min order NGN</label><input className="input" type="number" value={pf.minOrder} onChange={e => setPF({ ...pf, minOrder: e.target.value })} /></div>
            <div className="field-block"><label>Starts at</label><input className="input" type="datetime-local" value={pf.startsAt} onChange={e => setPF({ ...pf, startsAt: e.target.value })} /></div>
            <div className="field-block"><label>Expires at</label><input className="input" type="datetime-local" value={pf.endsAt} onChange={e => setPF({ ...pf, endsAt: e.target.value })} /></div>
            <div className="field-block"><label>Usage limit</label><input className="input" type="number" value={pf.usageLimit} onChange={e => setPF({ ...pf, usageLimit: e.target.value })} /></div>
            <div className="field-block"><label>Per-user limit</label><input className="input" type="number" value={pf.perUserLimit} onChange={e => setPF({ ...pf, perUserLimit: e.target.value })} /></div>
            <div className="field-block"><label>First order only</label><select className="input" value={pf.firstOrderOnly} onChange={e => setPF({ ...pf, firstOrderOnly: e.target.value })}>
              <option value="false">No</option><option value="true">Yes</option></select></div>
            <div className="field-block"><label>Scope category</label><input className="input" value={pf.scopeCategory} onChange={e => setPF({ ...pf, scopeCategory: e.target.value })} placeholder="phones" /></div>
            <div className="field-block"><label>Scope product IDs</label><input className="input" value={pf.scopeProductIds} onChange={e => setPF({ ...pf, scopeProductIds: e.target.value })} placeholder="p_1, p_2" /></div>
            <div className="field-block"><label>Active</label><select className="input" value={pf.isActive} onChange={e => setPF({ ...pf, isActive: e.target.value })}>
              <option value="true">Yes</option><option value="false">No</option></select></div>
            <div style={{ gridColumn: "1 / -1", display: "flex", gap: 10, alignItems: "center" }}>
              <button className="btn" type="submit" disabled={loading}>{loading ? "Creating…" : "Create promotion"}</button>
              <button className="btn btn-outline" type="button" onClick={() => setPF({ code: "", type: "percent", value: "", value2: "", maxDiscount: "", minOrder: "", startsAt: "", endsAt: "", usageLimit: "", perUserLimit: "", firstOrderOnly: "false", scopeCategory: "", scopeProductIds: "", isActive: "true" })}>Reset</button>
            </div>
          </form>
          <div className="panel">
            <h3 style={{ marginTop: 0, fontSize: 17 }}>Your promotions</h3>
            {promotions.length === 0 ? <p className="muted small">No promotions yet.</p> : (
              <div style={{ overflowX: "auto" }}>
                <table className="tbl" style={{ fontSize: 12 }}>
                  <thead><tr><th>Code</th><th>Type</th><th>Value</th><th>Scope</th><th>Status</th><th>Used</th><th>Expires</th><th></th></tr></thead>
                  <tbody>
                    {promotions.map((p: any) => {
                      const now = Date.now();
                      const live = p.isActive && (!p.startsAt || new Date(p.startsAt).getTime() <= now) && (!p.endsAt || new Date(p.endsAt).getTime() >= now);
                      return (
                        <tr key={p.id}>
                          <td><b>{p.code}</b></td><td className="small">{p.kind === "promotion" ? p.type : p.type}</td>
                          <td>{p.kind === "promotion" && p.type === "percent" ? p.value + "%" : p.kind === "promotion" && p.type === "fixed" ? formatNGN(p.value) : p.type === "percent" ? p.value + "%" : formatNGN(p.value)}</td>
                          <td className="small">{p.scopeCategory || p.scopeProductIds?.length ? "Scoped" : "Whole store"}</td>
                          <td><span className={`pill ${live ? "green" : "grey"}`} style={{ fontSize: 10, padding: "2px 6px" }}>{live ? "Active" : "Inactive"}</span></td>
                          <td>{p.usedCount || 0}</td><td className="small">{fmtDate(p.endsAt || p.expiresAt)}</td>
                          <td style={{ whiteSpace: "nowrap" }}><button onClick={() => archivePromotion(p.id)} className="icon-btn" style={{ color: "var(--red)" }}><Trash2 size={16} /></button></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* ---------------- Analytics ---------------- */}
      {tab === "analytics" && (
        <>
          <h2 style={{ fontSize: 20, margin: "0 0 10px" }}>Marketing Analytics</h2>
          <p className="muted small" style={{ marginBottom: 14 }}>Real events from your storefront — impressions, views, add-to-cart, checkout and purchases. Nothing is fabricated.</p>
          <div style={{ display: "flex", gap: 12, marginBottom: 18 }}>
            <div className="stat"><span className="label">Impressions</span><div className="value">{analytics.events?.impressions ?? 0}</div></div>
            <div className="stat"><span className="label">Views</span><div className="value">{analytics.events?.views ?? 0}</div></div>
            <div className="stat"><span className="label">Add to cart</span><div className="value">{analytics.events?.addToCart ?? 0}</div></div>
            <div className="stat"><span className="label">Checkouts</span><div className="value">{analytics.events?.checkouts ?? 0}</div></div>
            <div className="stat"><span className="label">Purchases</span><div className="value">{analytics.events?.purchases ?? 0}</div></div>
            <div className="stat"><span className="label">Conversion rate</span><div className="value">{analytics.conversionRate ?? 0}%</div></div>
          </div>
          <div className="panel" style={{ marginBottom: 16 }}>
            <h3 style={{ marginTop: 0, fontSize: 17 }}>Traffic sources</h3>
            {analytics.trafficSources?.length === 0 ? <p className="muted small">No traffic source data yet.</p> : (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {analytics.trafficSources.map((s: any) => (
                  <div key={s.source} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0" }}><span>{s.source}</span><span>{s.count}</span></div>
                ))}
              </div>
            )}
          </div>
          <div className="panel">
            <h3 style={{ marginTop: 0, fontSize: 17 }}>Campaigns</h3>
            {analytics.campaigns?.length === 0 ? <p className="muted small">No campaigns yet.</p> : (
              <div style={{ overflowX: "auto" }}>
                <table className="tbl" style={{ fontSize: 13 }}>
                  <thead><tr><th>Campaign</th><th>Status</th><th>Impressions</th><th>Views</th><th>Purchases</th><th>Revenue</th><th>Conversion</th></tr></thead>
                  <tbody>
                    {analytics.campaigns.map((c: any) => (
                      <tr key={c.id}><td><b>{c.name}</b></td><td>{statusPill(c.status)}</td><td>{c.impressions}</td><td>{c.views}</td><td>{c.purchases}</td><td>{formatNGN(c.revenue || 0)}</td><td>{c.conversionRate}%</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* ---------------- AI Assistant ---------------- */}
      {tab === "ai" && (
        <>
          <h2 style={{ fontSize: 20, margin: "0 0 10px" }}>AI Marketing Assistant</h2>
          <p className="muted small" style={{ marginBottom: 14 }}>Generate ads, captions, promo copy and campaign ideas. Runs server-side — no AI keys are ever sent to the browser. Uses OpenAI when <code>OPENAI_API_KEY</code> is set, otherwise local copy templates.</p>
          <div style={{ display: "grid", gridTemplateColumns: "260px 1fr", gap: 16, alignItems: "start" }}>
            <div className="panel" style={{ height: "fit-content" }}>
              <h3 style={{ marginTop: 0, fontSize: 17 }}>What to create</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {["product_ad", "social_caption", "promo_description", "campaign_strategy", "campaign_ideas", "recommend_products", "platform_copy"].map((action: string) => (
                  <button key={action} onClick={() => setAiAction(action as any)} className={`btn btn-sm btn-ghost ${aiAction === action ? "on" : ""}`} style={{ textAlign: "left", width: "100%", padding: "8px 12px" }}>{action.replace(/_/g, " ")}</button>
                ))}
              </div>
              <p className="tiny muted" style={{ marginTop: 10 }}>{aiAction === "recommend_products" ? "Picks your products with real buyer interest." : aiAction === "platform_copy" ? "Adapts one message for WhatsApp, Instagram, X, Facebook and Telegram." : ""}</p>
            </div>
            <div>
              <form onSubmit={e => { e.preventDefault(); runAI(); }} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div className="field-block"><label>Product name</label><input className="input" value={aiCtx.productName} onChange={e => setAiCtx({ ...aiCtx, productName: e.target.value })} /></div>
                <div className="field-block"><label>Description</label><textarea className="input" value={aiCtx.productDescription} onChange={e => setAiCtx({ ...aiCtx, productDescription: e.target.value })} /></div>
                <div className="field-block"><label>Price (NGN)</label><input className="input" type="number" value={aiCtx.price} onChange={e => setAiCtx({ ...aiCtx, price: e.target.value })} /></div>
                <div className="field-block"><label>Discount %</label><input className="input" type="number" value={aiCtx.discountPercent} onChange={e => setAiCtx({ ...aiCtx, discountPercent: e.target.value })} /></div>
                <div className="field-block"><label>Campaign name</label><input className="input" value={aiCtx.campaignName} onChange={e => setAiCtx({ ...aiCtx, campaignName: e.target.value })} /></div>
                <div className="field-block"><label>Platform</label><select className="input" value={aiCtx.platform} onChange={e => setAiCtx({ ...aiCtx, platform: e.target.value })}>
                  <option>whatsapp</option><option>instagram</option><option>x</option><option>facebook</option><option>telegram</option></select></div>
                <div className="field-block"><label>Tone</label><select className="input" value={aiCtx.tone} onChange={e => setAiCtx({ ...aiCtx, tone: e.target.value })}>
                  <option>minimal</option><option>warm</option><option>bold</option><option>playful</option><option>premium</option></select></div>
                <button className="btn" type="submit" disabled={loading}>{loading ? "Generating…" : "Generate"}</button>
              </form>
              {aiResult && (
                <div className="panel" style={{ marginTop: 14 }}>
                  <h3 style={{ marginTop: 0, fontSize: 17 }}>Result <span className="tiny muted" style={{ marginLeft: 6 }}>{aiResult.source}</span></h3>
                  <div style={{ whiteSpace: "pre-wrap", fontSize: 14, lineHeight: 1.6, color: "var(--ink)" }}>{typeof aiResult === "string" ? aiResult : JSON.stringify(aiResult, null, 2)}</div>
                  <button className="btn btn-sm" style={{ marginTop: 10 }} onClick={() => { if (aiResult && typeof aiResult === "object") { const text = typeof aiResult === "string" ? aiResult : JSON.stringify(aiResult, null, 2); navigator.clipboard.writeText(text); showToast("Copied"); } }}>Copy result</button>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ---------------- Social ---------------- */}
      {tab === "social" && (
        <>
          <h2 style={{ fontSize: 20, margin: "0 0 10px" }}>Social Sharing</h2>
          <p className="muted small" style={{ marginBottom: 14 }}>Create campaign-tracked links for WhatsApp, Facebook, Instagram, X and Telegram. Clicks are recorded against your store. Direct publishing is only used where a platform officially supports it.</p>
          <div style={{ display: "grid", gridTemplateColumns: "260px 1fr", gap: 16, alignItems: "start" }}>
            <div className="panel" style={{ height: "fit-content" }}>
              <h3 style={{ marginTop: 0, fontSize: 17 }}>Share</h3>
              <form onSubmit={createShare} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div className="field-block"><label>Product</label><select className="input" required value={socialForm.productId} onChange={e => setSocialForm({ ...socialForm, productId: e.target.value })}>
                  <option value="">Select a product</option>
                  {products.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select></div>
                <div className="field-block"><label>Platform</label><select className="input" required value={socialForm.platform} onChange={e => setSocialForm({ ...socialForm, platform: e.target.value })}>
                  {sharePlatforms.map(pl => <option key={pl} value={pl}>{pl.charAt(0).toUpperCase() + pl.slice(1)}</option>)}
                </select></div>
                <div className="field-block"><label>Message</label><textarea className="input" value={socialForm.message} onChange={e => setSocialForm({ ...socialForm, message: e.target.value })} /></div>
                <div className="field-block"><label>Referral code (optional)</label><input className="input" value={socialForm.refCode} onChange={e => setSocialForm({ ...socialForm, refCode: e.target.value })} /></div>
                <button className="btn" type="submit" disabled={loading}>{loading ? "Creating link…" : "Create tracking link"}</button>
              </form>
            </div>
            <div>
              {shareResult && (
                <div className="panel">
                  <h3 style={{ marginTop: 0, fontSize: 17 }}>Your link</h3>
                  <div style={{ display: "flex", gap: 8, marginBottom: 8 }}><input className="input" readOnly value={shareResult.trackingUrl} style={{ flex: 1 }} /><button className="btn btn-sm" onClick={() => { navigator.clipboard.writeText(shareResult.trackingUrl); showToast("Link copied"); }}>Copy</button></div>
                  <a href={shareResult.url} target="_blank" rel="noopener" className="btn btn-outline">Open share link</a>
                  {shareResult.note && <p className="tiny muted">{shareResult.note}</p>}
                </div>
              )}
              <h3 style={{ fontSize: 17, margin: "22px 0 8px" }}>Share history</h3>
              {socialShares.length === 0 ? <p className="muted small">No shares yet.</p> : (
                <div style={{ overflowX: "auto" }}>
                  <table className="tbl" style={{ fontSize: 12 }}>
                    <thead><tr><th>Product</th><th>Platform</th><th>Clicks</th><th>Created</th></tr></thead>
                    <tbody>
                      {socialShares.map((s: any) => (
                        <tr key={s.id}><td><b>{s.productSlug}</b></td><td className="small">{s.platform}</td><td>{s.clicked || 0}</td><td className="small">{fmtDate(s.createdAt)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ---------------- SEO ---------------- */}
      {tab === "seo" && (
        <>
          <h2 style={{ fontSize: 20, margin: "0 0 10px" }}>SEO &amp; Discovery</h2>
          <p className="muted small" style={{ marginBottom: 14 }}>Custom titles, descriptions and Open Graph metadata per product. Indexing controls keep individual pages out of search results when needed.</p>
          <form className="panel" onSubmit={saveSeo} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 10, marginBottom: 18 }}>
            <div className="field-block"><label>Target type</label><select className="input" value={seof.targetType} onChange={e => setSeof({ ...seof, targetType: e.target.value })}>
              <option>product</option><option>collection</option><option>page</option></select></div>
            <div className="field-block"><label>Target (slug or id)</label><input className="input" required value={seof.targetId} onChange={e => setSeof({ ...seof, targetId: e.target.value })} /></div>
            <div className="field-block"><label>SEO title</label><input className="input" required value={seof.title} onChange={e => setSeof({ ...seof, title: e.target.value })} /></div>
            <div className="field-block"><label>SEO description</label><input className="input" value={seof.description} onChange={e => setSeof({ ...seof, description: e.target.value })} /></div>
            <div className="field-block"><label>OG image URL</label><input className="input" value={seof.ogImage} onChange={e => setSeof({ ...seof, ogImage: e.target.value })} /></div>
            <div className="field-block"><label>Canonical URL</label><input className="input" value={seof.canonicalUrl} onChange={e => setSeof({ ...seof, canonicalUrl: e.target.value })} /></div>
            <div className="field-block"><label>No index (hide from search)</label><select className="input" value={seof.noindex} onChange={e => setSeof({ ...seof, noindex: e.target.value })}>
              <option value="false">No</option><option value="true">Yes</option></select></div>
            <div style={{ gridColumn: "1 / -1", display: "flex", gap: 10, alignItems: "center" }}>
              <button className="btn" type="submit" disabled={loading}>{loading ? "Saving…" : "Save SEO settings"}</button>
            </div>
          </form>
          <div className="panel">
            <h3 style={{ marginTop: 0, fontSize: 17 }}>SEO settings</h3>
            {seoList.length === 0 ? <p className="muted small">No SEO overrides yet.</p> : (
              <div style={{ overflowX: "auto" }}>
                <table className="tbl" style={{ fontSize: 12 }}>
                  <thead><tr><th>Target</th><th>Title</th><th>No index</th><th>Updated</th></tr></thead>
                  <tbody>
                    {seoList.map((s: any) => (
                      <tr key={s.id}><td><b>{s.targetType}:{s.targetId}</b></td><td className="small">{s.title}</td><td>{String(s.noindex)}</td><td className="small">{fmtDate(s.updatedAt)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* ---------------- Retention ---------------- */}
      {tab === "retention" && (
        <>
          <h2 style={{ fontSize: 20, margin: "0 0 10px" }}>Customer Retention</h2>
          <p className="muted small" style={{ marginBottom: 14 }}>Recovery and follow-up campaigns respect marketing consent and unsubscribe preferences.</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 12, marginBottom: 16 }}>
            <div className="panel" style={{ height: "fit-content" }}>
              <h3 style={{ marginTop: 0, fontSize: 17 }}>Abandoned carts</h3>
              <p className="tiny muted" style={{ marginBottom: 10 }}>Carts with items from your store, untouched 24h+, no order placed.</p>
              <button className="btn btn-sm" onClick={async () => { const j = await get("/api/seller/retention?scan=abandoned"); if (j) setAbandoned(j.abandoned || []); }}>{loading ? "Scanning…" : "Scan abandoned carts"}</button>
              {abandoned.length === 0 ? <p className="tiny muted">None found.</p> : (
                <div style={{ marginTop: 8 }}>
                  {abandoned.map((a: any) => (
                    <div key={a.cartId} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid var(--line-soft)" }}>
                      <div><b>{a.items.length} item(s)</b><div className="tiny muted">{a.ownerKey.slice(0, 20)}</div></div>
                      <div className="small">{fmtDate(a.updatedAt)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "260px 1fr", gap: 16 }}>
            <div className="panel" style={{ height: "fit-content" }}>
              <h3 style={{ marginTop: 0, fontSize: 17 }}>Retention campaign</h3>
              <form onSubmit={createRetention} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div className="field-block"><label>Type</label><select className="input" value={retf.type} onChange={e => setRetf({ ...retf, type: e.target.value })}>
                  {["abandoned_cart", "back_in_stock", "follow_up", "repeat_offer", "new_product_announcement"].map(t => <option key={t} value={t}>{t.replace(/_/g, " ")}</option>)}
                </select></div>
                <div className="field-block"><label>Segment (comma-separated ids)</label><input className="input" value={retf.segmentIds} onChange={e => setRetf({ ...retf, segmentIds: e.target.value })} /></div>
                <div className="field-block"><label>Subject</label><input className="input" value={retf.subject} onChange={e => setRetf({ ...retf, subject: e.target.value })} /></div>
                <div className="field-block"><label>Body</label><textarea className="input" value={retf.body} onChange={e => setRetf({ ...retf, body: e.target.value })} /></div>
                <div className="field-block"><label>Status</label><select className="input" value={retf.status} onChange={e => setRetf({ ...retf, status: e.target.value })}>
                  <option>draft</option><option>scheduled</option><option>active</option></select></div>
                <button className="btn" type="submit" disabled={loading}>{loading ? "Creating…" : "Create campaign"}</button>
              </form>
              <p className="tiny muted" style={{ marginTop: 8 }}>Send to a segment above; only opted-in customers receive marketing.</p>
            </div>
            <div>
              <h3 style={{ fontSize: 17, margin: "0 0 8px" }}>Retention campaigns</h3>
              {retention.length === 0 ? <p className="muted small">No retention campaigns.</p> : (
                <div style={{ overflowX: "auto" }}>
                  <table className="tbl" style={{ fontSize: 12 }}>
                    <thead><tr><th>Type</th><th>Subject</th><th>Status</th><th>Channels</th><th>Sent</th><th></th></tr></thead>
                    <tbody>
                      {retention.map((c: any) => (
                        <tr key={c.id}><td className="small">{c.type}</td><td>{c.subject}</td><td>{statusPill(c.status)}</td><td className="small">{c.channels?.join(", ") || "—"}</td><td>{c.sentCount}</td><td style={{ whiteSpace: "nowrap" }}><button onClick={() => sendRetention(c.id)} className="btn btn-sm">Send</button></td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
          <div style={{ marginTop: 16, display: "grid", gridTemplateColumns: "260px 1fr", gap: 16 }}>
            <div className="panel" style={{ height: "fit-content" }}>
              <h3 style={{ marginTop: 0, fontSize: 17 }}>Customer segment</h3>
              <form onSubmit={createSegment} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div className="field-block"><label>Name</label><input className="input" value={segf.name} onChange={e => setSegf({ ...segf, name: e.target.value })} /></div>
                <div className="field-block"><label>Rule (JSON)</label><textarea className="input" value={JSON.stringify(segf.rule)} onChange={e => { try { setSegf({ ...segf, rule: JSON.parse(e.target.value) }); } catch {} }}>{JSON.stringify(segf.rule)}</textarea><div className="tiny muted">Example: {"{ \"minOrders\": 1, \"minSpentKobo\": 5000 }"}</div></div>
                <div className="field-block"><label>Dynamic</label><select className="input" value={String(segf.isDynamic)} onChange={e => setSegf({ ...segf, isDynamic: e.target.value === "true" })}>
                  <option value="true">Yes</option><option value="false">No</option></select></div>
                <button className="btn" type="submit" disabled={loading}>{loading ? "Creating…" : "Create segment"}</button>
              </form>
            </div>
            <div>
              <h3 style={{ fontSize: 17, margin: "0 0 8px" }}>Segments</h3>
              {segments.length === 0 ? <p className="muted small">No segments yet.</p> : (
                <div style={{ overflowX: "auto" }}>
                  <table className="tbl" style={{ fontSize: 12 }}>
                    <thead><tr><th>Name</th><th>Members</th><th>Dynamic</th><th>Created</th></tr></thead>
                    <tbody>
                      {segments.map((s: any) => (
                        <tr key={s.id}><td><b>{s.name}</b></td><td>{s.memberCount}</td><td>{String(s.isDynamic)}</td><td className="small">{fmtDate(s.createdAt)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ---------------- Affiliate ---------------- */}
      {tab === "affiliate" && (
        <>
          <h2 style={{ fontSize: 20, margin: "0 0 10px" }}>Affiliate &amp; Referrals</h2>
          <p className="muted small" style={{ marginBottom: 14 }}>Commissions are never paid automatically: approve each conversion after verifying the payment, then mark it paid manually.</p>
          {affiliate.summary && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 12, marginBottom: 16 }}>
              <div className="stat"><span className="label">Pending commission</span><div className="value">{formatNGN(affiliate.summary.pendingCommission ?? 0)}</div></div>
              <div className="stat"><span className="label">Approved</span><div className="value">{formatNGN(affiliate.summary.approvedCommission ?? 0)}</div></div>
              <div className="stat"><span className="label">Paid</span><div className="value">{formatNGN(affiliate.summary.paidCommission ?? 0)}</div></div>
              <div className="stat"><span className="label">Links</span><div className="value">{affiliate.links?.length ?? 0}</div></div>
              <div className="stat"><span className="label">Conversions</span><div className="value">{affiliate.conversions?.length ?? 0}</div></div>
            </div>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "260px 1fr", gap: 16 }}>
            <div className="panel" style={{ height: "fit-content" }}>
              <h3 style={{ marginTop: 0, fontSize: 17 }}>Programme</h3>
              <form style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div className="field-block"><label>Name</label><input className="input" value={af.name} onChange={e => setAF({ ...af, name: e.target.value })} /></div>
                <div className="field-block"><label>Commission %</label><input className="input" type="number" value={af.commissionPercent} onChange={e => setAF({ ...af, commissionPercent: e.target.value })} /></div>
                <div className="field-block"><label>Flat per sale (NGN)</label><input className="input" type="number" value={af.commissionKoboFlat} onChange={e => setAF({ ...af, commissionKoboFlat: e.target.value })} /></div>
                <div className="field-block"><label>Cookie window (days)</label><input className="input" type="number" value={af.cookieDays} onChange={e => setAF({ ...af, cookieDays: e.target.value })} /></div>
                <div className="field-block"><label>Min payout (NGN)</label><input className="input" type="number" value={af.minPayoutKobo} onChange={e => setAF({ ...af, minPayoutKobo: e.target.value })} /></div>
                <div className="field-block"><label>Terms</label><textarea className="input" value={af.terms} onChange={e => setAF({ ...af, terms: e.target.value })} /></div>
                <button className="btn" type="button" onClick={createProgram} disabled={loading}>{loading ? "Saving…" : "Save programme"}</button>
              </form>
              <p className="tiny muted" style={{ marginTop: 8 }}>Links are exposed at /r/[slug] and set a first-party referral cookie.</p>
            </div>
            <div className="panel" style={{ height: "fit-content" }}>
              <h3 style={{ marginTop: 0, fontSize: 17 }}>Create tracking link</h3>
              <form onSubmit={createLink} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div className="field-block"><label>Referral code</label><input className="input" required value={lf.code} onChange={e => setLF({ ...lf, code: e.target.value })} /></div>
                <div className="field-block"><label>URL slug</label><input className="input" required value={lf.urlSlug} onChange={e => setLF({ ...lf, urlSlug: e.target.value })} /></div>
                <div className="field-block"><label>Target URL</label><input className="input" value={lf.targetUrl} onChange={e => setLF({ ...lf, targetUrl: e.target.value })} placeholder="https://..." /></div>
                <button className="btn" type="submit" disabled={loading}>{loading ? "Creating…" : "Create link"}</button>
              </form>
            </div>
            <div>
              <h3 style={{ fontSize: 17, margin: "0 0 8px" }}>Tracking links</h3>
              {affiliate.links?.length === 0 ? <p className="muted small">No tracking links yet.</p> : (
                <div style={{ overflowX: "auto" }}>
                  <table className="tbl" style={{ fontSize: 12 }}>
                    <thead><tr><th>Code</th><th>Slug</th><th>Link</th><th>Clicks</th><th>Conversions</th><th>Commission owed</th><th></th></tr></thead>
                    <tbody>
                      {affiliate.links.map((l: any) => (
                        <tr key={l.id}><td><b>{l.code}</b></td><td className="small">{l.urlSlug}</td>
                          <td className="small">{baseUrl()}/r/{l.urlSlug}</td><td>{l.clicks}</td><td>{l.conversions}</td>
                          <td>{formatNGN(l.commissionOwedKobo || 0)}</td>
                          <td style={{ whiteSpace: "nowrap" }}><button onClick={async () => { if (await del(`/api/seller/affiliate?id=${l.id}`, "Link deactivated")) loadAll(); }} className="icon-btn" style={{ color: "var(--red)" }}><Trash2 size={16} /></button></td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <h3 style={{ fontSize: 17, margin: "22px 0 8px" }}>Conversions</h3>
              {affiliate.conversions?.length === 0 ? <p className="muted small">No conversions yet.</p> : (
                <div style={{ overflowX: "auto" }}>
                  <table className="tbl" style={{ fontSize: 12 }}>
                    <thead><tr><th>Order</th><th>Attributed</th><th>Commission</th><th>Status</th><th>Created</th><th></th></tr></thead>
                    <tbody>
                      {affiliate.conversions.map((c: any) => (
                        <tr key={c.id}><td><b>{c.orderId.slice(0, 8)}</b></td><td>{formatNGN(c.attributedKobo || 0)}</td><td>{formatNGN(c.commissionKobo || 0)}</td>
                          <td><span className={`pill ${c.status === "pending" ? "orange" : c.status === "approved" ? "blue" : c.status === "paid" ? "green" : "grey"}`} style={{ fontSize: 10, padding: "2px 6px" }}>{c.status}</span></td>
                          <td className="small">{fmtDate(c.createdAt)}</td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            {c.status === "pending" && <button onClick={() => { postJson("/api/seller/affiliate", { action: "approve-conversion", id: c.id }); loadAll(); }} className="btn btn-sm">Approve</button>}
                            {c.status === "approved" && <button onClick={() => { postJson("/api/seller/affiliate", { action: "pay-conversion", id: c.id }); loadAll(); }} className="btn btn-sm">Mark paid</button>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ---------------- Automation ---------------- */}
      {tab === "automation" && (
        <>
          <h2 style={{ fontSize: 20, margin: "0 0 10px" }}>Automation (n8n &amp; APIs)</h2>
          <p className="muted small" style={{ marginBottom: 14 }}>Each seller manages their own API keys and webhooks. Keys are shown once at creation; webhook signatures verify every delivery.</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 12, marginBottom: 16 }}>
            <div className="panel" style={{ height: "fit-content" }}>
              <h3 style={{ marginTop: 0, fontSize: 17 }}>API keys</h3>
              <p className="tiny muted">Manage keys in the <Link href="/seller" style={{ color: "var(--blue)", textDecoration: "underline" }}>Seller Dashboard → API &amp; Integrations</Link> tab.</p>
              <p className="tiny muted" style={{ marginTop: 6 }}>Scopes: products:read/write, inventory:read/write, orders:read/fulfill, analytics:read, webhooks:manage.</p>
            </div>
            <div className="panel" style={{ height: "fit-content" }}>
              <h3 style={{ marginTop: 0, fontSize: 17 }}>Webhook events</h3>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 13, color: "var(--muted)" }}>
                <li>product.created · product.updated</li>
                <li>order.created · order.paid · order.shipped</li>
                <li>order.delivered · order.cancelled</li>
                <li>promotion.created · campaign.created · campaign.completed</li>
              </ul>
            </div>
          </div>
          <div className="panel">
            <h3 style={{ marginTop: 0, fontSize: 17 }}>Documentation</h3>
            <p className="small muted">Base URL: <code style={{ fontSize: 12 }}>{baseUrl()}</code></p>
            <table className="tbl" style={{ fontSize: 12, marginTop: 8 }}>
              <thead><tr><th>Endpoint</th><th>Auth</th><th>Purpose</th></tr></thead>
              <tbody>
                <tr><td className="small">POST /api/seller/marketing</td><td className="small">Session</td><td className="small">Create campaign</td></tr>
                <tr><td className="small">GET /api/seller/marketing</td><td className="small">Session</td><td className="small">List campaigns</td></tr>
                <tr><td className="small">POST /api/seller/promotions</td><td className="small">Session</td><td className="small">Create promotion</td></tr>
                <tr><td className="small">POST /api/seller/ai-marketing</td><td className="small">Session</td><td className="small">AI copy generation</td></tr>
                <tr><td className="small">GET /api/seller/marketing/analytics</td><td className="small">Session</td><td className="small">Campaign analytics</td></tr>
                <tr><td className="small">POST /api/seller/affiliate</td><td className="small">Session</td><td className="small">Affiliate programme/links</td></tr>
                <tr><td className="small">GET /api/promotions?code=X</td><td className="small">Public</td><td className="small">Validate promotion code</td></tr>
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  );
}
