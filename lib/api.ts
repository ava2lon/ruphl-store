import { NextResponse } from "next/server";
export const err = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });
export const ok = (data: any, status = 200) => NextResponse.json(data, { status });
export async function body(req: Request) { try { return await req.json(); } catch { return {}; } }
