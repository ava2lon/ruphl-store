"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useStore } from "@/components/StoreContext";
import { Shield, Lock } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const sp = useSearchParams();
  const { refresh, showToast } = useStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");

    const r = await fetch("/api/admin/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    const j = await r.json().catch(() => ({}));
    setBusy(false);

    if (!r.ok) {
      setError(j.error || "Admin sign in failed.");
      return;
    }

    await refresh();
    const next = sp.get("next");
    router.push(next || "/admin");
    router.refresh();
  }

  return (
    <main className="auth-wrap" style={{ maxWidth: 420 }}>
      <div style={{ textAlign: "center", marginBottom: 24 }}>
        <div style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 56, height: 56, borderRadius: 14, background: "var(--blue10)", marginBottom: 16 }}>
          <Shield size={28} color="#2563eb" />
        </div>
        <h1 style={{ fontSize: 28, letterSpacing: "-.02em", margin: "0 0 6px" }}>Admin Sign In</h1>
        <p className="muted" style={{ margin: 0 }}>RUPHL Marketplace Administration</p>
      </div>

      {error && <div className="err" role="alert" style={{ marginBottom: 16 }}>{error}</div>}

      <form onSubmit={submit}>
        <div className="field-block">
          <label htmlFor="email">Email</label>
          <div style={{ position: "relative" }}>
            <Lock size={17} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "var(--muted)" }} />
            <input
              id="email"
              className="input"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="admin@yourdomain.com"
              style={{ paddingLeft: 42 }}
            />
          </div>
        </div>

        <div className="field-block">
          <label htmlFor="password">Password</label>
          <div style={{ position: "relative" }}>
            <Lock size={17} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "var(--muted)" }} />
            <input
              id="password"
              className="input"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Admin password"
              style={{ paddingLeft: 42 }}
            />
          </div>
        </div>

        <button className="btn" style={{ width: "100%", padding: "14px 22px", marginTop: 8 }} disabled={busy}>
          {busy ? "Signing in…" : "Sign In"}
        </button>
      </form>

      <p className="small muted" style={{ textAlign: "center", marginTop: 24 }}>
        Credentials are configured via <code>RUPHL_ADMIN_EMAIL</code> and <code>RUPHL_ADMIN_PASSWORD</code> environment variables.
      </p>

      <p className="small muted" style={{ textAlign: "center", marginTop: 12 }}>
        <a href="/auth/login" style={{ color: "var(--blue)" }}>Back to customer/seller login</a>
      </p>
    </main>
  );
}
