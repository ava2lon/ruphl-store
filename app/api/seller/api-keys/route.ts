import { dbAll, dbGet, dbPut } from "@/lib/db";
import { ensureSeed, getSellerForUser } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { generateApiKey, validateScopes, API_KEY_SCOPES, auditApiKeyAction } from "@/lib/api-auth";
import { uid } from "@/lib/pricing";

export async function GET() {
  await ensureSeed();
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return err("Seller access required.", 403);
  const seller = await getSellerForUser(user.id);
  if (!seller) return err("Seller profile not found.", 404);

  const keys = await dbAll("api_keys");
  const sellerKeys = keys
    .filter((k: any) => k.sellerId === seller.id)
    .map((k: any) => ({
      id: k.id,
      name: k.name,
      keyPrefix: k.keyPrefix,
      scopes: k.scopes || [],
      status: k.status,
      lastUsedAt: k.lastUsedAt || null,
      expiresAt: k.expiresAt || null,
      createdAt: k.createdAt
    }))
    .sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt)));

  return ok({ keys, availableScopes: API_KEY_SCOPES });
}

export async function POST(req: Request) {
  await ensureSeed();
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") return err("Seller access required.", 403);
  const seller = await getSellerForUser(user.id);
  if (!seller) return err("Seller profile not found.", 404);

  const b = await body(req);
  const name = String(b.name || "Default Key").trim().slice(0, 80);
  const requestedScopes = Array.isArray(b.scopes) ? b.scopes : [];
  const { valid, invalid } = validateScopes(requestedScopes);
  if (invalid.length > 0) return err(`Invalid scopes: ${invalid.join(", ")}`, 400);
  if (valid.length === 0) return err("At least one valid scope is required.", 400);

  const { raw, hash, prefix } = generateApiKey();
  const keyId = `key_${uid("")}`;

  const keyRecord = {
    id: keyId,
    sellerId: seller.id,
    name,
    keyHash: hash,
    keyPrefix: prefix,
    scopes: valid,
    status: "active",
    createdBy: user.id,
    createdAt: new Date().toISOString()
  };

  await dbPut("api_keys", keyId, keyRecord);
  await auditApiKeyAction(seller.id, "created", keyId, { name, scopes: valid });

  return ok({ key: { ...keyRecord, rawKey: raw } }, 201);
}
