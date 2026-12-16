export default function Loading() {
  return <main className="wrap-wide" aria-busy="true"><div className="skel" style={{ height: 420, margin: "40px 0 24px" }} /><div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 18 }}>{[1, 2, 3].map(i => <div key={i} className="skel" style={{ height: 320 }} />)}</div></main>;
}
