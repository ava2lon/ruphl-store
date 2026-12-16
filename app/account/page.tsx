"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Package, Heart, User, LogOut, ChevronRight, Bell } from "lucide-react";
import { useStore } from "@/components/StoreContext";
import { formatNGN } from "@/lib/pricing";
import ProductCard from "@/components/ProductCard";

const statusPill = (s: string) => s === "DELIVERED" ? "green" : s === "CANCELLED" ? "red" : s === "PENDING_PAYMENT" ? "orange" : "blue";
export default function AccountPage() {
  const { user, logout, showToast, refresh } = useStore(); const router = useRouter();
  const [tab, setTab] = useState<"orders" | "wishlist" | "profile" | "notifications">("orders");
  const [orders, setOrders] = useState<any[]>([]); const [products, setProducts] = useState<any[]>([]); const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<any[]>([]); const [unread, setUnread] = useState(0);
  const [profile, setProfile] = useState({ name: "", phone: "", fullName: "", addrPhone: "", line1: "", line2: "", city: "", state: "", country: "Nigeria" });
  const [syncedFor, setSyncedFor] = useState("");
  if (user && syncedFor !== user.id) {
    setSyncedFor(user.id);
    setProfile({ name: user.name || "", phone: user.phone || "", fullName: user.address?.fullName || user.name || "", addrPhone: user.address?.phone || "", line1: user.address?.line1 || "", line2: user.address?.line2 || "", city: user.address?.city || "", state: user.address?.state || "", country: user.address?.country || "Nigeria" });
  }
  useEffect(() => {
    if (!user) return;
    Promise.all([fetch("/api/orders").then(r => r.json()).catch(() => ({ orders: [] })), fetch("/api/products?limit=200").then(r => r.json()).catch(() => ({ products: [] }))])
      .then(([o, p]) => { setOrders(o.orders || []); setProducts(p.products || []); }).finally(() => setLoading(false));
    fetch("/api/notifications").then(r => r.json()).catch(() => ({})) .then(j => { setNotifications(j.notifications || []); setUnread(j.unread || 0); });
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!user) return <main className="wrap"><div className="empty-state"><User size={40} color="#86868b" /><h2>Sign in to your account.</h2><p className="muted">Track orders, manage your wishlist and profile.</p><Link href="/auth/login?next=/account" className="btn" style={{ marginTop: 16 }}>Sign in</Link></div></main>;
  const saved = products.filter(p => (user.wishlist || []).includes(p.id));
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
          {notifications.length === 0 ? <p className="muted small">No notifications yet. Order and payment updates will appear here.</p> : notifications.map((n: any) => (
            <div key={n.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--line-soft)", opacity: n.read ? 0.75 : 1 }}><b className="small">{n.title}</b>{!n.read && <span className="pill blue" style={{ marginLeft: 8 }}>New</span>}<span className="muted tiny" style={{ display: "block" }}>{new Date(n.createdAt).toLocaleString("en-NG")}</span><span className="small muted" style={{ display: "block" }}>{n.body}</span></div>
          ))}
        </div>
      )}
      {tab === "profile" && (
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
      )}
    </main>
  );
}
