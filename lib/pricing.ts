export const formatNGN = (n: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(n);
export const FREE_SHIPPING_THRESHOLD = 100000;
export const STANDARD_SHIPPING = 2500;
export function shippingFor(subtotal: number, method = "standard") {
  if (method === "express") return 6500;
  if (method === "pickup") return 0;
  return subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING;
}
export const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
export const uid = (prefix: string) => prefix + "_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
