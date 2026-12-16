"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

function Form() {
  const sp = useSearchParams(); const token = sp.get("token") || "";
  const [password, setPassword] = useState(""); const [confirm, setConfirm] = useState(""); const [error, setError] = useState(""); const [done, setDone] = useState(false); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError("");
    if (password !== confirm) { setError("Passwords do not match."); return; }
    setBusy(true);
    const r = await fetch("/api/auth/reset-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, password }) });
    const j = await r.json().catch(() => ({})); setBusy(false);
    if (!r.ok) { setError(j.error || "Could not reset your password."); return; }
    setDone(true);
  }
  return (
    <main className="auth-wrap">
      <h1 style={{ fontSize: 36, letterSpacing: "-.02em", textAlign: "center", margin: "0 0 10px" }}>Choose a new password</h1>
      <p className="muted" style={{ textAlign: "center", marginBottom: 30 }}>At least 8 characters. This link works once and expires within an hour.</p>
      {error && <div className="err" role="alert">{error}</div>}
      {done ? <>
        <div className="ok-box" role="status">Your password has been updated.</div>
        <p style={{ textAlign: "center", marginTop: 20 }}><Link href="/auth/login" className="btn">Sign in</Link></p>
      </> : <form onSubmit={submit}>
        <div className="field-block"><label htmlFor="password">New password</label><input id="password" className="input" type="password" required minLength={8} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} /></div>
        <div className="field-block"><label htmlFor="confirm">Confirm new password</label><input id="confirm" className="input" type="password" required minLength={8} autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} /></div>
        <button className="btn" style={{ width: "100%", padding: "14px 22px" }} disabled={busy || !token}>{busy ? "Updating…" : "Update password"}</button>
        {!token && <p className="small muted" style={{ marginTop: 14 }}>This page needs a reset link from your email. <Link href="/auth/forgot-password" className="chevron-link" style={{ fontSize: 13 }}>Request a new link</Link></p>}
      </form>}
    </main>
  );
}
export default function ResetPasswordPage() { return <Suspense fallback={<main className="auth-wrap"><div className="skel" style={{ height: 300 }} /></main>}><Form /></Suspense>; }
