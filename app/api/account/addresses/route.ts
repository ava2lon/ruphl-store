import { dbGet, dbPut } from "@/lib/db";
import { ensureSeed, publicUser } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { uid } from "@/lib/pricing";

function clean(a: any, prev: any = {}) {
  return {
    id: String(a.id || prev.id || uid("addr")),
    label: String(a.label || prev.label || "Home").slice(0, 40),
    fullName: String(a.fullName || prev.fullName || "").trim(),
    phone: String(a.phone ?? prev.phone ?? ""),
    line1: String(a.line1 ?? prev.line1 ?? "").trim(),
    line2: String(a.line2 ?? prev.line2 ?? ""),
    city: String(a.city ?? prev.city ?? "").trim(),
    state: String(a.state ?? prev.state ?? ""),
    country: String(a.country ?? prev.country ?? "Nigeria"),
  };
}

export async function GET() {
  await ensureSeed(); const u = await getSessionUser(); if (!u) return err("Sign in required.", 401);
  const full = await dbGet("users", u.id);
  return ok({ addresses: full?.addresses || [], defaultAddress: full?.address || null });
}

export async function POST(req: Request) {
  await ensureSeed(); const u = await getSessionUser(); if (!u) return err("Sign in required.", 401);
  const b = await body(req);
  const full = await dbGet("users", u.id); if (!full) return err("User not found.", 404);
  const a = clean(b);
  if (!a.fullName || !a.line1 || !a.city) return err("Recipient name, street address and city are required.");
  const list = [...(full.addresses || [])];
  const idx = list.findIndex((x: any) => x.id === a.id);
  if (idx >= 0) list[idx] = a; else list.push(a);
  const makeDefault = b.setDefault === true || list.length === 1;
  const next = { ...full, addresses: list.slice(0, 10), address: makeDefault ? { fullName: a.fullName, phone: a.phone, line1: a.line1, line2: a.line2, city: a.city, state: a.state, country: a.country } : full.address };
  await dbPut("users", u.id, next);
  return ok({ addresses: next.addresses, defaultAddress: next.address, user: publicUser(next) });
}

export async function DELETE(req: Request) {
  await ensureSeed(); const u = await getSessionUser(); if (!u) return err("Sign in required.", 401);
  const id = new URL(req.url).searchParams.get("id") || "";
  const full = await dbGet("users", u.id); if (!full) return err("User not found.", 404);
  const list = (full.addresses || []).filter((x: any) => x.id !== id);
  await dbPut("users", u.id, { ...full, addresses: list });
  return ok({ addresses: list });
}
