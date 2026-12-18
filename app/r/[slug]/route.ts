import { dbAll, dbPut } from "@/lib/db";

// Affiliate tracking links: /r/<slug> records the click, sets a first-party
// referral cookie (valid for the programme's cookie window) and redirects to
// the target URL. No publishing is simulated; this is a plain redirect.

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const links = await dbAll("affiliate_links");
  const link = links.find((l: any) => l.url_slug === slug && l.is_active !== false && (!l.expires_at || new Date(l.expires_at).getTime() > Date.now()));
  if (!link) {
    return new Response(null, { status: 302, headers: { Location: "/store" } });
  }

  const program = (await dbAll("affiliate_programs")).find((p: any) => p.id === link.program_id);
  const cookieDays = program ? Number(program.cookie_days || 30) : 30;

  await dbPut("affiliate_links", link.id, { ...link, clicks: (link.clicks || 0) + 1, updated_at: new Date().toISOString() });

  const cookie = `ruphl_ref=${JSON.stringify({ code: link.code, ts: Date.now() })}; Path=/; Max-Age=${cookieDays * 86400}; SameSite=Lax`;

  return new Response(null, {
    status: 302,
    headers: { "Set-Cookie": cookie, Location: link.target_url || `/store/${link.url_slug}` },
  });
}
