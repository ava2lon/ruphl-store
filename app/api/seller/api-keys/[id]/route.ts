import { dbGet, dbPut, dbDelete } from "@/lib/db";
import { ensureSeed, getSellerForUser } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { generateApiKey, validateScopes, API_KEY_SCOPES, auditApiKeyAction } from "@/lib/api-auth";
import { uid } from "@/lib/pricing";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  await ensureSeed();
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return err("Seller access required.", 403);
  const seller = await getSellerForUser(user.id);
  if (!seller) return err("Seller profile not found.", 404);

  const { id } = await params;
  const key = await dbGet("api_keys", id);
  if (!key || key.sellerId !== seller.id) return err("API key not found.", 404);

  const b = await body(req);
  const action = String(b.action || "");

  if (action === "revoke") {
    if (key.status === "revoked") return err("Key already revoked.", 400);
    await dbPut("api_keys", id, { ...key, status: "revoked", updatedAt: new Date().toISOString() });
    await auditApiKeyAction(seller.id, "revoked", id, {});
    return ok({ key: { ...key, status: "revoked" } });
  }

  if (action === "regenerate") {
    await dbPut("api_keys", id, { ...key, status: "revoked", updatedAt: new Date().toISOString() });
    await auditApiKeyAction(seller.id, "revoked", id, { reason: "regenerated" });

    const { raw, hash, prefix } = generateApiKey();
    const newKeyId = `key_${uid("")}`;
    const newKey = {
      id: newKeyId,
      sellerId: seller.id,
      name: key.name,
      keyHash: hash,
      keyPrefix: prefix,
      scopes: key.scopes || [],
      status: "active",
      createdBy: user.id,
      createdAt: new Date().toISOString()
    };
    await dbPut("api_keys", newKeyId, newKey);
    await auditApiKeyAction(seller.id, "created", newKeyId, { name: key.name, scopes: key.scopes, regeneratedFrom: id });

    return ok({ key: { ...newKey, rawKey: raw } }, 201);
  }

  if (action === "update") {
    const name = String(b.name || key.name).trim().slice(0, 80);
    const requestedScopes = Array.isArray(b.scopes) ? b.scopes : key.scopes;
    const { valid, invalid } = validateScopes(requestedScopes);
    if (invalid.length > 0) return err(`Invalid scopes: ${invalid.join(", ")}`, 400);
    if (valid.length === 0) return err("At least one valid scope is required.", 400);

    await dbPut("api_keys", id, { ...key, name, scopes: valid, updatedAt: new Date().toISOString() });
    await auditApiKeyAction(seller.id, "updated", id, { name, scopes: valid });
    return ok({ key: { ...key, name, scopes: valid } });
  }

  return err("Unknown action. Use: revoke, regenerate, or update.", 400);
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  await ensureSeed();
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return err("Seller access required.", 403);
  const seller = await getSellerForUser(user.id);
  if (!seller) return err("Seller profile not found.", 404);

  const { id } = await params;
  const key = await dbGet("api_keys", id);
  if (!key || key.sellerId !== seller.id) return err("API key not found.", 404);

  await dbDelete("api_keys", id);
  await auditApiKeyAction(seller.id, "deleted", id, { name: key.name });
  return ok({ done: true });
}
