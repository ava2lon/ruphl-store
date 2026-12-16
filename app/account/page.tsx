"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Package, Heart, User, LogOut, ChevronRight, Bell, Clock, Star, Gift, LifeBuoy } from "lucide-react";
import { useStore } from "@/components/StoreContext";
import { formatNGN } from "@/lib/pricing";
import ProductCard from "@/components/ProductCard";

const statusPill = (s: string) => s === "DELIVERED" ? "green" : s === "CANCELLED" ? "red" : s === "PENDING_PAYMENT" ? "orange" : "blue";
export default function AccountPage() {
  const { user, logout, showToast, refresh } = useStore(); const router = useRouter();
  const [tab, setTab] = useState<"orders" | "wishlist" | "profile" | "notifications" | "recent" | "reviews" | "rewards" | "support">("orders");
  const [orders, setOrders] = useState<any[]>([]); const [products, setProducts] = useState<any[]>([]); const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<any[]>([]); const [unread, setUnread] = useState(0);
  const [recent, setRecent] = useState<any[]>([]); const [myReviews, setMyReviews] = useState<any[]>([]); const [loyalty, setLoyalty] = useState<any>(null);
  const [prefs, setPrefs] = useState<any>({ marketing: true, priceAlerts: true, backInStock: true, emailMarketing: true });
  const [addresses, setAddresses] = useState<any[]>([]); const [addrForm, setAddrForm] = useState({ label: "Home", fullName: "", phone: "", line1: "", line2: "", city: "", state: "", country: "Nigeria" });
  const [tickets, setTickets] = useState<any[]>([]); const [ticketForm, setTicketForm] = useState({ category: "order", subject: "", message: "" });
  const [pw, setPw] = useState({ current: "", next: "" });
  const [profile, setProfile] = useState({ name: "", phone: "", fullName: "", addrPhone: "", line1: "", line2: "", city: "", state: "", country: "Nigeria" });
  const [syncedFor, setSyncedFor] = useState("");
  if (user && syncedFor !== user.id) {
    setSyncedFor(user.id);
    setProfile({ name: user.name || "", phone: user.phone || "", fullName: user.address?.fullName || user.name || "", addrPhone: user.address?.phone || "", line1: user.address?.line1 || "", line2: user.address?.line2 || "", city: user.address?.city || "", state: user.address?.state || "", country: user.address?.country || "Nigeria" });
  }
  useEffect(() => {
    if (!user) return;
    if (tab === "recent") fetch("/api/recommendations?kind=recent").then(r => r.json()).then(j => setRecent(j.products || [])).catch(() => {});
    if (tab === "reviews") fetch("/api/reviews?mine=1").then(r => r.json()).then(j => setMyReviews(j.reviews || [])).catch(() => {});
    if (tab === "rewards") fetch("/api/loyalty").then(r => r.json()).then(j => setLoyalty(j.loyalty || null)).catch(() => {});
    if (tab === "notifications") fetch("/api/notifications/preferences").then(r => r.json()).then(j => { if (j.preferences) setPrefs(j.preferences); }).catch(() => {});
    if (tab === "profile") fetch("/api/account/addresses").then(r => r.json()).then(j => setAddresses(j.addresses || [])).catch(() => {});
    if (tab === "support") fetch("/api/support").then(r => r.json()).then(j => setTickets(j.tickets || [])).catch(() => {});
  }, [tab, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!user) return;
    Promise.all([fetch("/api/orders").then(r => r.json()).catch(() => ({ orders: [] })), fetch("/api/products?limit=200").then(r => r.json()).catch(() => ({ products: [] }))])
      .then(([o, p]) => { setOrders(o.orders || []); setProducts(p.products || []); }).finally(() => setLoading(false));
    fetch("/api/notifications").then(r => r.json()).catch(() => ({})) .then(j => { setNotifications(j.notifications || []); setUnread(j.unread || 0); });
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!user) return <main className="wrap"><div className="empty-state"><User size={40} color="#86868b" /><h2>Sign in to your account.</h2><p className="muted">Track orders, manage your wishlist and profile.</p><Link href="/auth/login?next=/account" className="btn" style={{ marginTop: 16 }}>Sign in</Link></div></main>;
  const saved = products.filter(p => (user.wishlist || []).includes(p.id));
  async function savePref(k: string, v: boolean) {
    const next = { ...prefs, [k]: v }; setPrefs(next);
    await fetch("/api/notifications/preferences", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ [k]: v }) });
  }
  async function saveAddress(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch("/api/account/addresses", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(addrForm) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { showToast(j.error || "Could not save address"); return; }
    setAddresses(j.addresses || []); showToast("Address saved"); refresh();
  }
  async function deleteAddress(id: string) { const r = await fetch(`/api/account/addresses?id=${id}`, { method: "DELETE" }); if (r.ok) { const j = await r.json(); setAddresses(j.addresses || []); } }
  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch("/api/auth/change-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ currentPassword: pw.current, newPassword: pw.next }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { showToast(j.error || "Could not change password"); return; }
    setPw({ current: "", next: "" }); showToast("Password changed");
  }
  async function createTicket(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch("/api/support", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ticketForm) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { showToast(j.error || "Could not create ticket"); return; }
    setTicketForm({ category: "order", subject: "", message: "" }); setTickets([j.ticket, ...tickets]); showToast("Ticket created — we’ll reply here");
  }
  async function replyTicket(id: string) {
    const body = prompt("Your reply:");
    if (!body) return;
    const r = await fetch("/api/support", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action: "reply", body }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { showToast(j.error || "Could not reply"); return; }
    setTickets(tickets.map(t => t.id === id ? j.ticket : t));
  }
  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch("/api/auth/me", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: profile.name, phone: profile.phone, address: { fullName: profile.fullName, phone: profile.addrPhone, line1: profile.line1, line2: profile.line2, city: profile.city, state: profile.state, country: profile.country } }) });
    if (!r.ok) { showToast("Could not save profile"); return; }
    showToast("Profile saved"); refresh();
  }
  async function cancelOrder(id: string) {
    if (!confirm("Cancel this order?")) return;
    const r = await fetch(`/api/orders/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "CANCELLED" }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { showToast(j.error || "Could not cancel"); return; }
    setOrders(orders.map(o => o.id === id ? j.order : o)); showToast("Order cancelled");
  }
  async function requestRefund(o: any) {
    const amtStr = prompt(`Refund amount in NGN (full order total is ${formatNGN(o.total)}; leave empty for full refund):`);
    if (amtStr === null) return;
    const reason = prompt("Reason for the refund request:");
    if (reason === null) return;
    const amount = amtStr.trim() ? Math.round(Number(amtStr.replace(/,/g, ""))) : undefined;
    if (amtStr.trim() && !(amount! > 0)) { showToast("Enter a valid amount"); return; }
    const r = await fetch(`/api/orders/${o.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "request-refund", amount, reason }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { showToast(j.error || "Could not request refund"); return; }
    setOrders(orders.map(x => x.id === o.id ? j.order : x)); showToast("Refund requested — RUPHL admin will review it");
  }
  async function confirmDelivery(o: any) {
    const r = await fetch(`/api/orders/${o.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "confirm-delivery" }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { showToast(j.error || "Could not confirm delivery"); return; }
    setOrders(orders.map(x => x.id === o.id ? j.order : x)); showToast("Delivery confirmed");
  }
  async function markAllRead() {
    const r = await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ all: true }) });
    if (r.ok) { setNotifications(notifications.map(n => ({ ...n, read: true }))); setUnread(0); }
  }
async function resendVerification() {
    const r = await fetch("/api/auth/resend-verification", { method: "POST" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { showToast(j.error || "Could not resend verification email"); return; }
    showToast(j.message || "Verification email sent");
  }
  const set = (k: string) => (e: any) => setProfile({ ...profile, [k]: e.target.value });
  return (
    <main className="wrap-wide" style={{ paddingBottom: 90 }}>
      <div className="page-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "end", flexWrap: "wrap", gap: 16 }}>
        <div><h1 style={{ marginBottom: 6 }}>Hello, {(user.name || "").split(" ")[0]}.</h1><p>{user.email} · {user.role === "SELLER" ? "Seller account" : user.role === "ADMIN" ? "Admin account" : "Buyer account"}</p>{user.emailVerified === false && <p className="small" style={{ marginTop: 8 }}>Your email isn’t verified yet. <button type="button" onClick={resendVerification} className="chevron-link" style={{ fontSize: 13 }}>Resend verification email</button></p>}</div>
        <button className="btn btn-outline btn-sm" onClick={async () => { await logout(); router.push("/"); }}><LogOut size={15} /> Sign out</button>
      </div>
      <div className="tabs" role="tablist">
        <button className={`chip ${tab === "orders" ? "on" : ""}`} onClick={() => setTab("orders")}><Package size={14} style={{ verticalAlign: -2 }} /> Orders</button>
        <button className={`chip ${tab === "wishlist" ? "on" : ""}`} onClick={() => setTab("wishlist")}><Heart size={14} style={{ verticalAlign: -2 }} /> Wishlist ({saved.length})</button>
        <button className={`chip ${tab === "profile" ? "on" : ""}`} onClick={() => setTab("profile")}><User size={14} style={{ verticalAlign: -2 }} /> Profile &amp; addresses</button>
        <button className={`chip ${tab === "notifications" ? "on" : ""}`} onClick={() => setTab("notifications")}><Bell size={14} style={{ verticalAlign: -2 }} /> Notifications{unread > 0 ? ` (${unread})` : ""}</button>
        <button className={`chip ${tab === "recent" ? "on" : ""}`} onClick={() => setTab("recent")}><Clock size={14} style={{ verticalAlign: -2 }} /> Recently viewed</button>
        <button className={`chip ${tab === "reviews" ? "on" : ""}`} onClick={() => setTab("reviews")}><Star size={14} style={{ verticalAlign: -2 }} /> My reviews</button>
        <button className={`chip ${tab === "rewards" ? "on" : ""}`} onClick={() => setTab("rewards")}><Gift size={14} style={{ verticalAlign: -2 }} /> Rewards</button>
        <button className={`chip ${tab === "support" ? "on" : ""}`} onClick={() => setTab("support")}><LifeBuoy size={14} style={{ verticalAlign: -2 }} /> Support</button>
        {user.role === "SELLER" && <Link href="/seller" className="chip">Seller Dashboard <ChevronRight size={13} /></Link>}
        {user.role === "ADMIN" && <Link href="/admin" className="chip">Admin Dashboard <ChevronRight size={13} /></Link>}
      </div>
      {tab === "orders" && (loading ? <div className="skel" style={{ height: 260 }} /> : orders.length === 0 ? (
        <div className="empty-state" style={{ background: "var(--grey)", borderRadius: 20 }}><Package size={40} color="#86868b" /><h2>No orders yet.</h2><p className="muted">Your orders and live tracking will appear here.</p><Link href="/store" className="btn" style={{ marginTop: 14 }}>Start shopping</Link></div>
      ) : orders.map((o: any) => (
        <article className="panel" key={o.id}>
          <div className="row-between" style={{ flexWrap: "wrap", gap: 10 }}><div><b>Order {o.id.slice(0, 14)}…</b><span className="muted small" style={{ marginLeft: 10 }}>{new Date(o.createdAt).toLocaleString("en-NG")}</span></div><span className={`pill ${statusPill(o.status)}`}>{o.status.replaceAll("_", " ")}</span></div>
          <div style={{ margin: "14px 0" }}>{o.items.map((i: any, idx: number) => (
            <div key={idx} style={{ display: "flex", gap: 12, alignItems: "center", padding: "8px 0", borderBottom: idx < o.items.length - 1 ? "1px solid var(--line-soft)" : "none" }}>
              <img src={i.image} alt="" style={{ width: 52, height: 52, objectFit: "cover", borderRadius: 10, background: "var(--grey)" }} />
              <div style={{ flex: 1 }}><b style={{ fontSize: 14 }}>{i.name}</b><span className="muted small" style={{ display: "block" }}>{i.variantLabel} · Qty {i.qty}</span></div><span className="small">{formatNGN(i.price * i.qty)}</span>
            </div>))}</div>
          <div className="row-between small" style={{ flexWrap: "wrap", gap: 8 }}><span className="muted">Total {formatNGN(o.total)} · {o.payment?.provider} · Ref {o.payment?.reference}</span>
            <span style={{ display: "flex", gap: 8 }}>{o.status === "PENDING_PAYMENT" && <button className="btn btn-sm btn-outline" onClick={async () => { const r = await fetch(`/api/payments/${o.payment.provider}/initialize`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId: o.id }) }); const j = await r.json().catch(() => ({})); if (j.authorization_url) location.href = j.authorization_url; else showToast(j.error || "Payment unavailable"); }}>Pay now</button>}
            {["PROCESSING", "READY_FOR_DISPATCH", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"].includes(o.status) && <button className="btn btn-sm btn-outline" onClick={() => requestRefund(o)}>Request refund</button>}
            {(o.status === "SHIPPED" || o.status === "OUT_FOR_DELIVERY") && <button className="btn btn-sm btn-outline" onClick={() => confirmDelivery(o)}>Confirm delivery</button>}
            {o.status === "PENDING_PAYMENT" && <button className="btn btn-sm btn-ghost" style={{ color: "var(--red)" }} onClick={() => cancelOrder(o.id)}>Cancel order</button>}</span></div>
          <div className="timeline" style={{ marginTop: 18 }}>{(o.timeline || []).map((t: any, i: number) => <div key={i} className="t-item done"><b className="small">{t.status.replaceAll("_", " ")}</b><span className="muted tiny" style={{ display: "block" }}>{new Date(t.at).toLocaleString("en-NG")} — {t.note}</span></div>)}
            {o.tracking && o.tracking !== "Not shipped yet" && <p className="small muted">Tracking: {o.tracking}</p>}</div>
        </article>
      )))}
      {tab === "wishlist" && (saved.length === 0 ? <div className="empty-state" style={{ background: "var(--grey)", borderRadius: 20 }}><Heart size={36} color="#86868b" /><h2>Your wishlist is empty.</h2><Link href="/store" className="btn" style={{ marginTop: 12 }}>Explore the store</Link></div> : <div className="grid-products">{saved.map((p: any) => <ProductCard key={p.id} p={p} />)}</div>)}
      {tab === "notifications" && (
        <div className="panel" style={{ maxWidth: 760 }}>
          <div className="row-between" style={{ marginBottom: 10 }}><h2 style={{ margin: 0, fontSize: 21 }}>Notifications</h2>{unread > 0 && <button className="btn btn-sm btn-outline" onClick={markAllRead}>Mark all read ({unread})</button>}</div>
          <div style={{ borderBottom: "1px solid var(--line-soft)", paddingBottom: 12, marginBottom: 4 }}>
            <b className="small">Preferences</b>
            {([["marketing", "Promotional emails & offers"], ["priceAlerts", "Price-drop alerts for saved items"], ["backInStock", "Back-in-stock alerts"], ["emailMarketing", "Marketing by email (in-app always on)"]] as const).map(([k, label]) => (
              <label key={k} className="row-between small" style={{ padding: "8px 0" }}><span>{label}</span><input type="checkbox" checked={!!prefs[k]} onChange={e => savePref(k, e.target.checked)} aria-label={label} /></label>
            ))}
            <p className="tiny muted">Order, payment and security updates are always sent. Marketing requires your consent and every email includes an unsubscribe link.</p>
          </div>
          {notifications.length === 0 ? <p className="muted small">No notifications yet. Order and payment updates will appear here.</p> : notifications.map((n: any) => (
            <div key={n.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--line-soft)", opacity: n.read ? 0.75 : 1 }}><b className="small">{n.title}</b>{!n.read && <span className="pill blue" style={{ marginLeft: 8 }}>New</span>}<span className="muted tiny" style={{ display: "block" }}>{new Date(n.createdAt).toLocaleString("en-NG")}</span><span className="small muted" style={{ display: "block" }}>{n.body}</span></div>
          ))}
        </div>
      )}
      {tab === "recent" && (recent.length === 0 ? <div className="empty-state" style={{ background: "var(--grey)", borderRadius: 20 }}><Clock size={36} color="#86868b" /><h2>Nothing viewed yet.</h2><p className="muted">Products you view will show up here.</p></div> : <div className="grid-products">{recent.map((p: any) => <ProductCard key={p.id} p={p} />)}</div>)}
      {tab === "reviews" && (
        <div className="panel" style={{ maxWidth: 760 }}>
          <h2 style={{ marginTop: 0, fontSize: 21 }}>My reviews</h2>
          {myReviews.length === 0 ? <p className="muted small">You haven’t written any reviews yet.</p> : myReviews.map((r: any) => (
            <div key={r.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--line-soft)" }}><b className="small">{products.find((p: any) => p.id === r.productId)?.name || "Product"}</b> <span className={`pill ${r.status === "visible" ? "green" : r.status === "pending" ? "orange" : "blue"}`}>{r.status}</span>{r.verifiedPurchase && <span className="pill green">Verified purchase</span>}<span className="muted tiny" style={{ display: "block" }}>{r.rating}★ · {new Date(r.createdAt).toLocaleDateString("en-NG")}</span><span className="small">{r.comment}</span></div>
          ))}
        </div>
      )}
      {tab === "rewards" && (
        <div className="panel" style={{ maxWidth: 760 }}>
          <h2 style={{ marginTop: 0, fontSize: 21 }}>RUPHL Rewards</h2>
          {!loyalty ? <div className="skel" style={{ height: 120 }} /> : <>
            <div className="stats">
              <div className="stat"><span className="label">Points balance</span><div className="value">{loyalty.points}</div><div className="sub">= {formatNGN(loyalty.points * (loyalty.config?.pointValueNGN || 1))} at checkout</div></div>
              <div className="stat"><span className="label">Tier</span><div className="value">{loyalty.tier}</div><div className="sub">{loyalty.lifetimeEarned} points earned all-time</div></div>
            </div>
            <p className="small">Invite friends with code <b>{loyalty.referralCode}</b> — earn {loyalty.config?.referralBonus} points when they complete their first order. Points expire after {loyalty.config?.expiryDays} days.</p>
            <h3 style={{ marginBottom: 8 }}>History</h3>
            {loyalty.transactions.length === 0 ? <p className="muted small">No reward activity yet. Points are earned on verified purchases.</p> : loyalty.transactions.map((t: any) => (
              <div key={t.id} className="row-between small" style={{ padding: "7px 0", borderBottom: "1px solid var(--line-soft)" }}><span>{t.reason || t.type}<span className="muted tiny" style={{ display: "block" }}>{new Date(t.createdAt).toLocaleDateString("en-NG")}{t.expiresAt ? ` · expires ${new Date(t.expiresAt).toLocaleDateString("en-NG")}` : ""}</span></span><b style={{ color: t.points > 0 ? "var(--green, #008a00)" : "inherit" }}>{t.points > 0 ? `+${t.points}` : t.points}</b></div>
            ))}
          </>}
        </div>
      )}
      {tab === "support" && (
        <div className="panel" style={{ maxWidth: 760 }}>
          <h2 style={{ marginTop: 0, fontSize: 21 }}>Support</h2>
          <form onSubmit={createTicket}>
            <div className="form-2">
              <div className="field-block"><label>Category</label><select className="input" value={ticketForm.category} onChange={e => setTicketForm({ ...ticketForm, category: e.target.value })}>{["order", "payment", "refund", "delivery", "product", "account", "seller", "other"].map(c => <option key={c} value={c}>{c}</option>)}</select></div>
              <div className="field-block"><label>Subject</label><input className="input" required value={ticketForm.subject} onChange={e => setTicketForm({ ...ticketForm, subject: e.target.value })} /></div>
            </div>
            <div className="field-block"><label>Message</label><textarea className="input" rows={3} required value={ticketForm.message} onChange={e => setTicketForm({ ...ticketForm, message: e.target.value })} /></div>
            <button className="btn btn-sm">Open ticket</button>
          </form>
          <h3 style={{ marginTop: 22 }}>Your tickets</h3>
          {tickets.length === 0 ? <p className="muted small">No tickets yet.</p> : tickets.map((t: any) => (
            <div key={t.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--line-soft)" }}>
              <div className="row-between"><b className="small">{t.subject}</b><span className={`pill ${t.status === "resolved" ? "green" : t.status === "closed" ? "red" : "orange"}`}>{t.status.replaceAll("_", " ")}</span></div>
              <span className="muted tiny">{t.category} · {new Date(t.createdAt).toLocaleDateString("en-NG")}</span>
              {(t.messages || []).map((m: any, i: number) => <p key={i} className="small" style={{ margin: "6px 0" }}><b>{m.role === "ADMIN" ? "RUPHL Support" : m.role === "SELLER" ? "Seller" : "You"}:</b> {m.body}</p>)}
              {t.status !== "closed" && <button className="btn btn-ghost btn-sm" onClick={() => replyTicket(t.id)}>Reply</button>}
            </div>
          ))}
        </div>
      )}
      {tab === "profile" && (<>
        <form className="panel" onSubmit={saveProfile} style={{ maxWidth: 640 }}>
          <h2 style={{ marginTop: 0, fontSize: 21 }}>Profile</h2>
          <div className="form-2">
            <div className="field-block"><label>Full name</label><input className="input" value={profile.name} onChange={set("name")} /></div>
            <div className="field-block"><label>Phone</label><input className="input" value={profile.phone} onChange={set("phone")} placeholder="+234 …" /></div>
          </div>
          <h3 style={{ margin: "10px 0 14px" }}>Default delivery address</h3>
          <div className="field-block"><label>Recipient name</label><input className="input" value={profile.fullName} onChange={set("fullName")} /></div>
          <div className="field-block"><label>Street address</label><input className="input" value={profile.line1} onChange={set("line1")} placeholder="House / street" /></div>
          <div className="form-2">
            <div className="field-block"><label>City</label><input className="input" value={profile.city} onChange={set("city")} /></div>
            <div className="field-block"><label>State</label><input className="input" value={profile.state} onChange={set("state")} /></div>
          </div>
          <div className="form-2">
            <div className="field-block"><label>Country</label><input className="input" value={profile.country} onChange={set("country")} /></div>
            <div className="field-block"><label>Delivery phone</label><input className="input" value={profile.addrPhone} onChange={set("addrPhone")} /></div>
          </div>
          <button className="btn">Save changes</button>
        </form>
        <div className="panel" style={{ maxWidth: 640, marginTop: 18 }}>
          <h3 style={{ marginTop: 0 }}>Saved addresses</h3>
          {addresses.length === 0 ? <p className="muted small">No saved addresses yet.</p> : addresses.map((a: any) => (
            <div key={a.id} className="row-between small" style={{ padding: "8px 0", borderBottom: "1px solid var(--line-soft)" }}><span><b>{a.label}</b> — {a.fullName}, {a.line1}, {a.city}{a.state ? `, ${a.state}` : ""}</span><button type="button" className="btn btn-ghost btn-sm" style={{ color: "var(--red)" }} onClick={() => deleteAddress(a.id)}>Delete</button></div>
          ))}
          <form onSubmit={saveAddress} style={{ marginTop: 14 }}>
            <div className="form-2">
              <div className="field-block"><label>Label</label><input className="input" value={addrForm.label} onChange={e => setAddrForm({ ...addrForm, label: e.target.value })} /></div>
              <div className="field-block"><label>Recipient</label><input className="input" required value={addrForm.fullName} onChange={e => setAddrForm({ ...addrForm, fullName: e.target.value })} /></div>
            </div>
            <div className="field-block"><label>Street address</label><input className="input" required value={addrForm.line1} onChange={e => setAddrForm({ ...addrForm, line1: e.target.value })} /></div>
            <div className="form-2">
              <div className="field-block"><label>City</label><input className="input" required value={addrForm.city} onChange={e => setAddrForm({ ...addrForm, city: e.target.value })} /></div>
              <div className="field-block"><label>State</label><input className="input" value={addrForm.state} onChange={e => setAddrForm({ ...addrForm, state: e.target.value })} /></div>
            </div>
            <div className="field-block"><label>Phone</label><input className="input" value={addrForm.phone} onChange={e => setAddrForm({ ...addrForm, phone: e.target.value })} /></div>
            <button className="btn btn-outline btn-sm" type="submit">Save address</button>
          </form>
          <h3 style={{ margin: "22px 0 10px" }}>Security</h3>
          <form onSubmit={changePassword}>
            <div className="form-2">
              <div className="field-block"><label>Current password</label><input className="input" type="password" required value={pw.current} onChange={e => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" /></div>
              <div className="field-block"><label>New password</label><input className="input" type="password" required value={pw.next} onChange={e => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" placeholder="8+ characters" /></div>
            </div>
            <button className="btn btn-outline btn-sm" type="submit">Change password</button>
          </form>
        </div>
      </>)}
    </main>
  );
}
