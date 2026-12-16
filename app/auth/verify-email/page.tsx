"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useStore } from "@/components/StoreContext";

function Form() {
  const sp = useSearchParams(); const token = sp.get("token") || "";
  const { refresh } = useStore();
  const [state, setState] = useState<"loading" | "ok" | "error">("loading"); const [message, setMessage] = useState("");
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!token) { setState("error"); setMessage("This verification link is missing its token."); return; }
      const r = await fetch("/api/auth/verify-email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) });
      const j = await r.json().catch(() => ({}));
      if (cancelled) return;
      if (r.ok) { setState("ok"); setMessage(j.message || "Email verified."); refresh(); }
      else { setState("error"); setMessage(j.error || "Verification failed."); }
    })();
    return () => { cancelled = true; };
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <main className="auth-wrap" style={{ textAlign: "center" }}>
      <h1 style={{ fontSize: 34, letterSpacing: "-.02em", margin: "0 0 12px" }}>{state === "ok" ? "Email verified" : state === "error" ? "Link problem" : "Verifying…"}</h1>
      <p className="muted">{state === "loading" ? "Confirming your email address…" : message}</p>
      {state === "ok" && <p style={{ marginTop: 22 }}><Link href="/account" className="btn">Go to your account</Link></p>}
      {state === "error" && <p className="small muted" style={{ marginTop: 18 }}>Sign in and resend a verification email from your account page, or <Link href="/auth/forgot-password" className="chevron-link" style={{ fontSize: 13 }}>reset your password</Link> if you’re locked out.</p>}
    </main>
  );
}
export default function VerifyEmailPage() { return <Suspense fallback={<main className="auth-wrap"><div className="skel" style={{ height: 240 }} /></main>}><Form /></Suspense>; }
