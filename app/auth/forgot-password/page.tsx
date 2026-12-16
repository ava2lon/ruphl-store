"use client";
import { useState } from "react";
import Link from "next/link";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState(""); const [message, setMessage] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setMessage("");
    const r = await fetch("/api/auth/forgot-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
    const j = await r.json().catch(() => ({})); setBusy(false);
    if (!r.ok) { setError(j.error || "Could not send reset email."); return; }
    setMessage(j.message || "If an account exists for that email, a password reset link has been sent.");
  }
  return (
    <main className="auth-wrap">
      <h1 style={{ fontSize: 36, letterSpacing: "-.02em", textAlign: "center", margin: "0 0 10px" }}>Reset your password</h1>
      <p className="muted" style={{ textAlign: "center", marginBottom: 30 }}>Enter the email for your RUPHL account and we’ll send you a reset link.</p>
      {error && <div className="err" role="alert">{error}</div>}
      {message && <div className="ok-box" role="status">{message}</div>}
      <form onSubmit={submit}>
        <div className="field-block"><label htmlFor="email">Email</label><input id="email" className="input" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></div>
        <button className="btn" style={{ width: "100%", padding: "14px 22px" }} disabled={busy}>{busy ? "Sending…" : "Send reset link"}</button>
      </form>
      <p className="small muted" style={{ textAlign: "center", marginTop: 20 }}>Remembered it? <Link href="/auth/login" className="chevron-link" style={{ fontSize: 14 }}>Sign in</Link></p>
    </main>
  );
}
