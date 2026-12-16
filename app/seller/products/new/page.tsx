import ProductForm from "@/components/ProductForm";
export default function NewProductPage() {
  return <main className="wrap-wide" style={{ padding: "42px 22px 90px" }}><h1 style={{ fontSize: 32 }}>New product</h1><p className="muted" style={{ marginBottom: 26 }}>Submitted listings are reviewed by RUPHL admin before they go live.</p><ProductForm /></main>;
}
