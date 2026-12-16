// AES-256-GCM encryption for sensitive stored values (seller bank account
// numbers). Key is derived from AUTH_SECRET so no extra key management is
// needed; ciphertext is stored as v1:<iv>.<tag>.<ciphertext> (base64url).
import crypto from "node:crypto";

function key() {
  return crypto.createHash("sha256").update(process.env.AUTH_SECRET || "ruphl-dev-secret-change-me-in-production").digest();
}
export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `v1:${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${enc.toString("base64url")}`;
}
export function decryptSecret(stored: string): string | null {
  try {
    const [v, ivB64, tagB64, dataB64] = String(stored).split(":");
    if (v !== "v1" || !ivB64 || !tagB64 || !dataB64) return null;
    const decipher = crypto.createDecipheriv("aes-256-gcm", key(), Buffer.from(ivB64, "base64url"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(dataB64, "base64url")), decipher.final()]).toString("utf8");
  } catch { return null; }
}
