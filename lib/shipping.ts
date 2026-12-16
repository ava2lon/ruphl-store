// Configurable shipping: fees and free-shipping threshold come from
// marketplace settings (admin-configurable), with the original Phase 1
// constants as defaults. Pure helpers — safe to import from client code.
export const NIGERIAN_STATES = ["Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","FCT - Abuja","Gombe","Imo","Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa","Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba","Yobe","Zamfara"];

export interface ShippingConfig {
  standardFee?: number; expressFee?: number; pickupFee?: number; freeAbove?: number;
  stateFees?: Record<string, number>; // optional per-state standard-delivery override (NGN)
}
export function shippingConfig(settings: any): Required<Omit<ShippingConfig, "stateFees">> & { stateFees: Record<string, number> } {
  const c: ShippingConfig = (settings?.shipping || settings?.shippingConfig || {}) as ShippingConfig;
  return {
    standardFee: Number(c.standardFee ?? 2500),
    expressFee: Number(c.expressFee ?? 6500),
    pickupFee: Number(c.pickupFee ?? 0),
    freeAbove: Number(c.freeAbove ?? settings?.freeShippingThreshold ?? 100000),
    stateFees: c.stateFees || {},
  };
}
export function shippingFeeFor(subtotalAfterDiscount: number, method: string, state: string | undefined, settings: any) {
  const c = shippingConfig(settings);
  if (method === "express") return { fee: c.expressFee, freeShipping: false };
  if (method === "pickup") return { fee: c.pickupFee, freeShipping: c.pickupFee === 0 };
  const stateFee = state ? c.stateFees[state] : undefined;
  const base = stateFee !== undefined ? Number(stateFee) : c.standardFee;
  const free = subtotalAfterDiscount >= c.freeAbove;
  return { fee: free ? 0 : base, freeShipping: free };
}
function addBusinessDays(from: Date, days: number) {
  const d = new Date(from); let added = 0;
  while (added < days) { d.setDate(d.getDate() + 1); const day = d.getDay(); if (day !== 0 && day !== 6) added++; }
  return d;
}
const iso = (d: Date) => d.toISOString().slice(0, 10);
export function estimatedDelivery(method: string, from = new Date()) {
  if (method === "express") { const d = addBusinessDays(from, 1); return { from: iso(d), to: iso(d), label: `Next business day (${iso(d)})` }; }
  if (method === "pickup") { const d = addBusinessDays(from, 1); return { from: iso(d), to: iso(d), label: `Ready for pickup within 1 business day (${iso(d)})` }; }
  const a = addBusinessDays(from, 2), b = addBusinessDays(from, 4);
  return { from: iso(a), to: iso(b), label: `Estimated ${iso(a)} – ${iso(b)}` };
}
