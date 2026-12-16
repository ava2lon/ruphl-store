// Append-only audit trail for sensitive marketplace actions (admin changes,
// seller catalogue edits, order fulfilment, payments, auth events).
import { dbPut, dbAll } from "./db";
import { uid } from "./pricing";

export async function audit(actorId: string | null | undefined, actorRole: string | undefined, action: string, targetType: string, targetId: string, meta: Record<string, any> = {}) {
  try {
    const id = uid("aud");
    await dbPut("audit_logs", id, { id, actorId: actorId || "anonymous", actorRole: actorRole || "GUEST", action, targetType, targetId: String(targetId || ""), meta, createdAt: new Date().toISOString() });
  } catch { /* audit failures must never break the underlying operation */ }
}

export async function listAudit(limit = 50) {
  const all = await dbAll("audit_logs");
  return all.sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, limit);
}
