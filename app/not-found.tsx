import Link from "next/link";
export default function NotFound() {
  return <main className="wrap"><div className="empty-state"><p className="tiny muted" style={{ fontWeight: 700 }}>404</p><h2>The page you’re looking for<br />isn’t here.</h2><p className="muted">It may have moved, or the link may be mistyped.</p><Link href="/store" className="btn" style={{ marginTop: 16 }}>Continue shopping</Link></div></main>;
}
