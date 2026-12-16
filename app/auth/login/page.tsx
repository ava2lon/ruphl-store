"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useStore } from "@/components/StoreContext";
function Form() {
  const router = useRouter(); const sp = useSearchParams(); const { refresh, showToast } = useStore();
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    const r = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
    const j = await r.json().catch(() => ({})); setBusy(false);
    if (!r.ok) { setError(j.error || "Sign in failed."); return; }
    await refresh();
    const next = sp.get("next");
    router.push(next || (j.user.role === "ADMIN" ? "/admin" : j.user.role === "SELLER" ? "/seller" : "/account"));
    router.refresh();
  }
  const fill = (e: string, p: string) => { setEmail(e); setPassword(p); };
  return (
    <main className="auth-wrap">
      <h1 style={{ fontSize: 36, letterSpacing: "-.02em", textAlign: "center", margin: "0 0 10px" }}>Sign in to RUPHL</h1>
      <p className="muted" style={{ textAlign: "center", marginBottom: 30 }}>One account for shopping, selling and tracking orders.</p>
      {error && <div className="err" role="alert">{error}</div>}
      <form onSubmit={submit}>
        <div className="field-block"><label htmlFor="email">Email</label><input id="email" className="input" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></div>
        <div className="field-block"><label htmlFor="password">Password</label><input id="password" className="input" type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Your password" /></div>
        <p style={{ textAlign: "right", margin: "0 0 14px" }}><Link href="/auth/forgot-password" className="chevron-link" style={{ fontSize: 14 }}>Forgot password?</Link></p>
        <button className="btn" style={{ width: "100%", padding: "14px 22px" }} disabled={busy}>{busy ? "Signing in…" : "Sign In"}</button>
      </form>
      <p className="small muted" style={{ textAlign: "center", marginTop: 20 }}>New to RUPHL? <Link href="/auth/register" className="chevron-link" style={{ fontSize: 14 }}>Create an account</Link></p>
      <div className="demo-box"><b>Demo accounts</b> (local seed — change in production)<br />
        Buyer: <button onClick={() => fill("buyer@ruphl.store", "Buyer123!")} style={{ border: 0, background: "none", color: "var(--blue)", fontSize: 13 }}>buyer@ruphl.store / Buyer123!</button><br />
        Seller: <button onClick={() => fill("seller@ruphl.store", "Seller123!")} style={{ border: 0, background: "none", color: "var(--blue)", fontSize: 13 }}>seller@ruphl.store / Seller123!</button><br />
        Admin: <button onClick={() => fill("admin@ruphl.store", "Admin123!")} style={{ border: 0, background: "none", color: "var(--blue)", fontSize: 13 }}>admin@ruphl.store / Admin123!</button></div>
    </main>
  );
}
export default function LoginPage() { return <Suspense fallback={<main className="auth-wrap"><div className="skel" style={{ height: 300 }} /></main>}><Form /></Suspense>; }
