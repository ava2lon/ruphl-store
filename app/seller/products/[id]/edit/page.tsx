"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import ProductForm from "@/components/ProductForm";
export default function EditProductPage() {
  const { id } = useParams() as { id: string };
  const [p, setP] = useState<any>(null); const [error, setError] = useState("");
  useEffect(() => { fetch(`/api/products/${id}`).then(r => r.json()).then(j => { if (j.product) setP(j.product); else setError(j.error || "Product not found"); }).catch(() => setError("Could not load product")); }, [id]);
  return <main className="wrap-wide" style={{ padding: "42px 22px 90px" }}><h1 style={{ fontSize: 32 }}>Edit product</h1><p className="muted" style={{ marginBottom: 26 }}>Saving sends this product back for review.</p>{error ? <div className="err">{error}</div> : !p ? <div className="skel" style={{ height: 400 }} /> : <ProductForm initial={p} productId={p.id} />}</main>;
}
