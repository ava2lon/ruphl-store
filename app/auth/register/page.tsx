"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useStore } from "@/components/StoreContext";
function Form() {
  const router = useRouter(); const sp = useSearchParams(); const { refresh } = useStore();
  const [role, setRole] = useState(sp.get("role") === "seller" ? "seller" : "buyer");
  const [f, setF] = useState({ name: "", email: "", phone: "", password: "", storeName: "", description: "" });
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    const r = await fetch("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, role }) });
    const j = await r.json().catch(() => ({})); setBusy(false);
    if (!r.ok) { setError(j.error || "Could not create account."); return; }
    await refresh();
    router.push(role === "seller" ? "/seller" : "/account"); router.refresh();
  }
  return (
    <main className="auth-wrap">
      <h1 style={{ fontSize: 36, letterSpacing: "-.02em", textAlign: "center", margin: "0 0 10px" }}>Create your RUPHL account</h1>
      <p className="muted" style={{ textAlign: "center", marginBottom: 26 }}>Shop as a buyer, or open a store and sell to Nigeria.</p>
      {error && <div className="err" role="alert">{error}</div>}
      <div className="field-block"><span>I want to</span><div className="seg" role="radiogroup" aria-label="Account type">
        <button type="button" className={role === "buyer" ? "on" : ""} onClick={() => setRole("buyer")} aria-pressed={role === "buyer"}>Shop</button>
        <button type="button" className={role === "seller" ? "on" : ""} onClick={() => setRole("seller")} aria-pressed={role === "seller"}>Sell</button>
      </div></div>
      <form onSubmit={submit}>
        <div className="field-block"><label htmlFor="name">Full name</label><input id="name" className="input" required autoComplete="name" value={f.name} onChange={set("name")} placeholder="Adaeze Buyer" /></div>
        <div className="field-block"><label htmlFor="email">Email</label><input id="email" className="input" type="email" required autoComplete="email" value={f.email} onChange={set("email")} placeholder="you@example.com" /></div>
        <div className="field-block"><label htmlFor="phone">Phone <span className="hint">(optional)</span></label><input id="phone" className="input" type="tel" autoComplete="tel" value={f.phone} onChange={set("phone")} placeholder="+234 …" /></div>
        <div className="field-block"><label htmlFor="password">Password</label><input id="password" className="input" type="password" required autoComplete="new-password" minLength={8} value={f.password} onChange={set("password")} placeholder="At least 8 characters" /></div>
        {role === "seller" && (<>
          <div className="field-block"><label htmlFor="storeName">Store name</label><input id="storeName" className="input" required value={f.storeName} onChange={set("storeName")} placeholder="My Store" /></div>
          <div className="field-block"><label htmlFor="description">Store description</label><textarea id="description" className="input" rows={3} value={f.description} onChange={set("description")} placeholder="What do you sell?" /></div>
          <p className="tiny muted" style={{ marginBottom: 16 }}>Seller accounts are reviewed by the RUPHL team before you can list products.</p>
        </>)}
        <button className="btn" style={{ width: "100%", padding: "14px 22px" }} disabled={busy}>{busy ? "Creating account…" : role === "seller" ? "Create seller account" : "Create account"}</button>
      </form>
      <p className="small muted" style={{ textAlign: "center", marginTop: 20 }}>Already have an account? <Link href="/auth/login" className="chevron-link" style={{ fontSize: 14 }}>Sign in</Link></p>
    </main>
  );
}
export default function RegisterPage() { return <Suspense fallback={<main className="auth-wrap"><div className="skel" style={{ height: 300 }} /></main>}><Form /></Suspense>; }
