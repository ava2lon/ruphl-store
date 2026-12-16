// Transactional email. Uses Resend when RESEND_API_KEY is configured;
// otherwise logs to the server console (development only — no real mail sent).
export async function sendEmail(opts: { to: string; subject: string; text: string }): Promise<{ delivered: boolean; dev: boolean }> {
  const key = process.env.RESEND_API_KEY;
  if (key) {
    try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: process.env.MAIL_FROM || "RUPHL <onboarding@resend.dev>", to: [opts.to], subject: opts.subject, text: opts.text }),
      });
      if (r.ok) return { delivered: true, dev: false };
      console.error("[mail] Resend responded", r.status);
    } catch (e) { console.error("[mail] Resend error", e); }
  }
  console.log(`[mail:dev] to=${opts.to} subject="${opts.subject}" (set RESEND_API_KEY for real delivery)`);
  return { delivered: false, dev: true };
}
