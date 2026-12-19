"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Upload, ShieldCheck, Download, Truck } from "lucide-react";
import { useStore } from "./StoreContext";

export default function ProductForm({ initial, productId }: { initial?: any; productId?: string }) {
  const router = useRouter(); const { showToast } = useStore();
  const [cats, setCats] = useState<any[]>([]);
  const [f, setF] = useState({ name: "", brand: "RUPHL", category: "accessories", tagline: "", description: "", price: "", compareAt: "", featured: false, isNew: false, productType: "physical" as "physical" | "digital", fileUrl: "", fileName: "download", fileMime: "", fileSize: 0, downloadLimit: 0, downloadExpiry: null as string | null });
  const [imagesText, setImagesText] = useState("");
  const [variants, setVariants] = useState<any[]>([{ label: "Standard", colorName: "Standard", hex: "#e3e4e6", modifier: 0, stock: 10 }]);
  const [specs, setSpecs] = useState<any[]>([{ k: "", v: "" }]);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { fetch("/api/categories").then(r => r.json()).then(j => setCats(j.categories || [])).catch(() => {}); }, []);
  const [formFor, setFormFor] = useState("");
  if (initial && formFor !== initial.id) {
    setFormFor(initial.id);
    setF({ name: initial.name || "", brand: initial.brand || "RUPHL", category: initial.category || "accessories", tagline: initial.tagline || "", description: initial.description || "", price: String(initial.price || ""), compareAt: initial.compareAt ? String(initial.compareAt) : "", featured: !!initial.featured, isNew: !!initial.isNew, productType: initial.productType || "physical", fileUrl: initial.fileUrl || "", fileName: initial.fileName || "download", fileMime: initial.fileMime || "", fileSize: Number(initial.fileSize || 0), downloadLimit: Number(initial.downloadLimit || 0), downloadExpiry: initial.downloadExpiry || null });
    setImagesText((initial.images || []).join("\n"));
    if (initial.variants?.length) setVariants(initial.variants);
    if (initial.specs?.length) setSpecs(initial.specs);
  }
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  async function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files || [])].slice(0, 4);
    for (const file of files) {
      if (file.size > 2 * 1024 * 1024) { showToast(file.name + " is over 2MB"); continue; }
      const dataUrl = await new Promise<string>((resolve, reject) => { const rd = new FileReader(); rd.onload = () => resolve(String(rd.result)); rd.onerror = reject; rd.readAsDataURL(file); });
      let url = dataUrl;
      try {
        const r = await fetch("/api/uploads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: file.name, mime: file.type, dataUrl }) });
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.url) url = j.url; else if (j.error) showToast(j.error);
      } catch { /* keep the validated inline data URL */ }
      setImagesText(t => [t, url].filter(Boolean).join("\n"));
    }
  }
  async function submit(ev: React.FormEvent) {
    ev.preventDefault(); setBusy(true); setError("");
    const payload = { ...f, price: Number(f.price), compareAt: f.compareAt ? Number(f.compareAt) : null, images: imagesText.split("\n").map(s => s.trim()).filter(Boolean), variants: variants.map(v => ({ ...v, modifier: Number(v.modifier || 0), stock: Number(v.stock || 0) })), specs: specs.filter(s => s.k && s.v) };
    const r = productId ? await fetch(`/api/products/${productId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
      : await fetch("/api/products", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const j = await r.json().catch(() => ({})); setBusy(false);
    if (!r.ok) { setError(j.error || "Could not save product."); return; }
    showToast(productId ? "Product updated — awaiting review" : "Product submitted for review");
    router.push("/seller"); router.refresh();
  }
  const vSet = (i: number, k: string) => (e: any) => setVariants(variants.map((v, idx) => idx === i ? { ...v, [k]: e.target.value } : v));
  const sSet = (i: number, k: string) => (e: any) => setSpecs(specs.map((s, idx) => idx === i ? { ...s, [k]: e.target.value } : s));
  const isDigital = f.productType === "digital";
  return (
    <form onSubmit={submit} style={{ maxWidth: 780 }}>
      {error && <div className="err" role="alert">{error}</div>}
      <div className="field-block"><label>Product name</label><input className="input" required value={f.name} onChange={set("name")} placeholder="e.g. Nova Speaker Mini" /></div>
      <div className="form-2">
        <div className="field-block"><label>Brand</label><input className="input" required value={f.brand} onChange={set("brand")} /></div>
        <div className="field-block"><label>Category</label><select className="select" value={f.category} onChange={set("category")}>{cats.map((c: any) => <option key={c.id} value={c.slug}>{c.name}</option>)}{!cats.length && <option value="accessories">Accessories</option>}</select></div>
      </div>
      <div className="field-block">
        <label>Product type</label>
        <div style={{ display: "flex", gap: 16, marginTop: 8 }}>
          <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}>
            <input type="radio" name="productType" value="physical" checked={f.productType === "physical"} onChange={() => setF({ ...f, productType: "physical" })} />
            <span style={{ fontWeight: 500 }}><Truck size={16} /> Physical</span>
          </label>
          <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}>
            <input type="radio" name="productType" value="digital" checked={f.productType === "digital"} onChange={() => setF({ ...f, productType: "digital" })} />
            <span style={{ fontWeight: 500 }}><Download size={16} /> Digital</span>
          </label>
        </div>
        <p className="tiny muted" style={{ marginTop: 6 }}>Physical items ship to customers. Digital items are delivered as secure downloads after payment.</p>
      </div>
      <div className="field-block"><label>Tagline</label><input className="input" value={f.tagline} onChange={set("tagline")} placeholder="One short, compelling line" /></div>
      <div className="field-block"><label>Description</label><textarea className="input" rows={4} value={f.description} onChange={set("description")} placeholder="Tell the story of this product…" /></div>
      <div className="form-2">
        <div className="field-block"><label>Price (NGN)</label><input className="input" required type="number" min="100" step="1" value={f.price} onChange={set("price")} placeholder="85000" /></div>
        <div className="field-block"><label>Compare-at price <span className="hint">(optional, for sales)</span></label><input className="input" type="number" min="0" step="1" value={f.compareAt} onChange={set("compareAt")} placeholder="99000" /></div>
      </div>
      <div className="field-block"><label>Image URLs <span className="hint">one per line — or upload below (max 2MB each)</span></label><textarea className="input" rows={3} value={imagesText} onChange={e => setImagesText(e.target.value)} placeholder="https://images.unsplash.com/…" /></div>
      <div className="field-block"><span style={{ display: "flex", gap: 8, alignItems: "center" }}><Upload size={16} /> Upload images</span><input type="file" accept="image/*" multiple onChange={onFiles} aria-label="Upload product images" /></div>

      {isDigital ? (
        <>
          <h3 style={{ margin: "26px 0 6px" }}>Digital file</h3>
          <div className="field-block"><label>Download file URL <span className="hint">Secure HTTPS URL for the downloadable file</span></label><input className="input" required type="url" value={f.fileUrl || ""} onChange={set("fileUrl")} placeholder="https://your-storage.com/files/ebook.pdf" /></div>
          <div className="field-block"><label>File name</label><input className="input" value={f.fileName || "download"} onChange={set("fileName")} placeholder="ebook.pdf" /></div>
          <div className="form-2">
            <div className="field-block"><label>MIME type</label><input className="input" value={f.fileMime || "application/pdf"} onChange={set("fileMime")} placeholder="application/pdf" /></div>
            <div className="field-block"><label>File size (bytes)</label><input className="input" type="number" min="1" value={String(f.fileSize || "")} onChange={set("fileSize")} placeholder="1048576" /></div>
          </div>
          <div className="form-2">
            <div className="field-block"><label>Download limit <span className="hint">0 = unlimited</span></label><input className="input" type="number" min="0" value={String(f.downloadLimit || "")} onChange={set("downloadLimit")} placeholder="5" /></div>
            <div className="field-block"><label>Access expires <span className="hint">ISO date, optional</span></label><input className="input" type="datetime-local" value={f.downloadExpiry ? f.downloadExpiry.slice(0, 16) : ""} onChange={e => setF({ ...f, downloadExpiry: e.target.value || null })} /></div>
          </div>
          <p className="tiny muted" style={{ marginTop: 8 }}>Digital files are delivered via secure, expiring download links after payment is verified.</p>
        </>
      ) : (
        <>
          <h3 style={{ margin: "26px 0 6px" }}>Options &amp; stock</h3>
          <p className="tiny muted" style={{ marginTop: 0 }}>Each row is a purchasable option (colour / size / configuration). Price modifier is added to the base price.</p>
          {variants.map((v: any, i: number) => (
            <div key={i} style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr .6fr .7fr .7fr auto", gap: 8, marginBottom: 8 }} className="var-row">
              <input className="input" placeholder="Label e.g. 256GB · Black" value={v.label} onChange={vSet(i, "label")} aria-label={`Option ${i + 1} label`} />
              <input className="input" placeholder="Colour name" value={v.colorName} onChange={vSet(i, "colorName")} aria-label={`Option ${i + 1} colour`} />
              <input className="input" type="color" value={/^#[0-9a-f]{6}$/i.test(v.hex || "") ? v.hex : "#e3e4e6"} onChange={vSet(i, "hex")} aria-label={`Option ${i + 1} colour swatch`} style={{ padding: 4 }} />
              <input className="input" type="number" placeholder="± price" value={v.modifier} onChange={vSet(i, "modifier")} aria-label={`Option ${i + 1} price modifier`} />
              <input className="input" type="number" min="0" placeholder="Stock" value={v.stock} onChange={vSet(i, "stock")} aria-label={`Option ${i + 1} stock`} />
              <button type="button" className="icon-btn" aria-label="Remove option" onClick={() => setVariants(variants.filter((_, idx) => idx !== i))}><Trash2 size={16} /></button>
            </div>
          ))}
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setVariants([...variants, { label: "", colorName: "", hex: "#e3e4e6", modifier: 0, stock: 0 }])}><Plus size={15} /> Add option</button>

          <h3 style={{ margin: "26px 0 12px" }}>Specifications</h3>
          {specs.map((s: any, i: number) => (
            <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 1.4fr auto", gap: 8, marginBottom: 8 }}>
              <input className="input" placeholder="Name e.g. Battery" value={s.k} onChange={sSet(i, "k")} aria-label={`Spec ${i + 1} name`} />
              <input className="input" placeholder="Value e.g. 36 hours" value={s.v} onChange={sSet(i, "v")} aria-label={`Spec ${i + 1} value`} />
              <button type="button" className="icon-btn" aria-label="Remove spec" onClick={() => setSpecs(specs.filter((_, idx) => idx !== i))}><Trash2 size={16} /></button>
            </div>
          ))}
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setSpecs([...specs, { k: "", v: "" }])}><Plus size={15} /> Add spec</button>
        </>
      )}

      <div style={{ display: "flex", gap: 22, marginTop: 24 }}>
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 500 }}><input type="checkbox" checked={f.featured} onChange={set("featured")} style={{ width: 17, height: 17, accentColor: "var(--btn)" }} /> Featured</label>
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 500 }}><input type="checkbox" checked={f.isNew} onChange={set("isNew")} style={{ width: 17, height: 17, accentColor: "var(--btn)" }} /> New arrival</label>
      </div>
      <p className="tiny muted" style={{ marginTop: 14 }}>Seller listings are submitted for admin review before appearing in the store. Editing a live product sends it back for review.</p>
      <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
        <button className="btn" disabled={busy}>{busy ? "Saving…" : productId ? "Save changes" : "Submit for review"}</button>
        <button type="button" className="btn btn-outline" onClick={() => router.push("/seller")}>Cancel</button>
      </div>
    </form>
  );
}
