import crypto from "node:crypto";
import { dbGet, dbPut, dbFindApiKeyByHash, dbGetApiKeysForSeller, dbGetWebhookEndpointsForSeller, type Collection } from "./db";
import { getSessionUser } from "./auth";
import { NextResponse } from "next/server";
import { audit } from "./audit";
import { uid } from "./pricing";

// ---- API Key Constants ----
export const API_KEY_PREFIX = "ruphl_sk_";
export const API_KEY_LENGTH = 48;
export const API_KEY_SCOPES = [
  "products:read", "products:write",
  "inventory:read", "inventory:write",
  "orders:read", "orders:fulfill",
  "analytics:read",
  "webhooks:manage"
] as const;

export type ApiKeyScope = typeof API_KEY_SCOPES[number];

// ---- API Key Generation ----
export function generateApiKey(): { raw: string; hash: string; prefix: string } {
  const randomBytes = crypto.randomBytes(32);
  const randomPart = randomBytes.toString("base64url");
  const raw = `${API_KEY_PREFIX}${randomPart}`;
  const hash = crypto.createHash("sha256").update(raw).digest("hex");
  const prefix = raw.slice(0, 16);
  return { raw, hash, prefix };
}

// ---- Scope Validation ----
export function validateScopes(scopes: string[]): { valid: string[]; invalid: string[] } {
  const valid: string[] = [];
  const invalid: string[] = [];
  for (const s of scopes) {
    if (API_KEY_SCOPES.includes(s as ApiKeyScope)) valid.push(s);
    else invalid.push(s);
  }
  return { valid, invalid };
}

export function hasScope(keyScopes: string[], requiredScope: string): boolean {
  return keyScopes.includes(requiredScope) || keyScopes.includes("*");
}

// ---- API Key Authentication ----
export interface ApiKeyAuthResult {
  sellerId: string;
  seller: any;
  key: any;
  scopes: string[];
}

export async function authenticateApiKey(apiKey: string): Promise<ApiKeyAuthResult | null> {
  if (!apiKey || !apiKey.startsWith(API_KEY_PREFIX)) return null;

  const hash = crypto.createHash("sha256").update(apiKey).digest("hex");
  const keyRecord = await dbFindApiKeyByHash(hash);
  if (!keyRecord) return null;

  if (keyRecord.status !== "active") return null;

  if (keyRecord.expiresAt && new Date(keyRecord.expiresAt).getTime() < Date.now()) {
    await dbPut("api_keys", keyRecord.id, { ...keyRecord, status: "expired" });
    return null;
  }

  const seller = await dbGet("sellers", keyRecord.sellerId);
  if (!seller) return null;

  if (seller.status !== "APPROVED") return null;

  await dbPut("api_keys", keyRecord.id, { ...keyRecord, lastUsedAt: new Date().toISOString() });

  return {
    sellerId: seller.id,
    seller,
    key: keyRecord,
    scopes: keyRecord.scopes || []
  };
}

// ---- Authorization Middleware for API Routes ----
export interface AuthenticatedRequest extends Request {
  apiAuth?: ApiKeyAuthResult;
}

export async function requireApiKey(req: Request, requiredScope?: string): Promise<ApiKeyAuthResult | NextResponse> {
  const authHeader = req.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return apiErr("Missing or invalid Authorization header. Use: Bearer <api_key>", 401);
  }

  const apiKey = authHeader.slice(7).trim();
  const auth = await authenticateApiKey(apiKey);
  if (!auth) {
    return apiErr("Invalid, revoked, or expired API key.", 401);
  }

  if (requiredScope && !hasScope(auth.scopes, requiredScope)) {
    return apiErr(`Insufficient permissions. Required scope: ${requiredScope}`, 403);
  }

  return auth;
}

// ---- Rate Limiting for API Keys ----
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 100;

export async function checkApiRateLimit(keyId: string): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  const now = Date.now();
  const bucketKey = `ratelimit:${keyId}:${Math.floor(now / RATE_LIMIT_WINDOW_MS)}`;

  try {
    const bucket = await dbGet("rate_limit_buckets", bucketKey);
    if (!bucket || now > new Date(bucket.expiresAt).getTime()) {
      await dbPut("rate_limit_buckets", bucketKey, {
        count: 1,
        windowStart: new Date(Math.floor(now / RATE_LIMIT_WINDOW_MS) * RATE_LIMIT_WINDOW_MS).toISOString(),
        expiresAt: new Date(now + RATE_LIMIT_WINDOW_MS * 2).toISOString()
      });
      return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - 1, resetAt: Math.floor(now / RATE_LIMIT_WINDOW_MS) * RATE_LIMIT_WINDOW_MS + RATE_LIMIT_WINDOW_MS };
    }

    if (bucket.count >= RATE_LIMIT_MAX_REQUESTS) {
      return { allowed: false, remaining: 0, resetAt: new Date(bucket.windowStart).getTime() + RATE_LIMIT_WINDOW_MS };
    }

    bucket.count += 1;
    await dbPut("rate_limit_buckets", bucketKey, bucket);
    return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - bucket.count, resetAt: new Date(bucket.windowStart).getTime() + RATE_LIMIT_WINDOW_MS };
  } catch {
    return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS, resetAt: now + RATE_LIMIT_WINDOW_MS };
  }
}

// ---- Idempotency ----
export async function checkIdempotency(key: string, sellerId: string): Promise<{ exists: boolean; response?: any }> {
  const record = await dbGet("idempotency_keys", key);
  if (!record) return { exists: false };
  if (record.sellerId !== sellerId) return { exists: false };
  if (new Date(record.expiresAt).getTime() < Date.now()) {
    return { exists: false };
  }
  return { exists: true, response: { body: record.responseBody, status: record.responseStatus } };
}

export async function saveIdempotency(key: string, sellerId: string, responseBody: any, responseStatus: number): Promise<void> {
  await dbPut("idempotency_keys", key, {
    key,
    sellerId,
    responseBody,
    responseStatus,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
  });
}

// ---- Seller Session Authentication (for dashboard) ----
export async function requireSellerSession(): Promise<{ user: any; seller: any } | NextResponse> {
  const user = await getSessionUser();
  if (!user || user.role !== "SELLER") {
    return apiErr("Seller access required.", 403);
  }
  const seller = await dbGet("sellers", user.id);
  if (!seller) {
    return apiErr("Seller profile not found.", 404);
  }
  return { user, seller };
}

export async function requireAdminSession(): Promise<{ user: any } | NextResponse> {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") {
    return apiErr("Admin access required.", 403);
  }
  return { user };
}

// ---- Helper to create NextResponse error ----
export function apiErr(msg: string, status = 400): NextResponse {
  return NextResponse.json({ error: msg }, { status });
}
export function apiOk(data: any, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

// ---- Audit Helpers ----
export async function auditApiKeyAction(
  sellerId: string,
  action: string,
  keyId: string,
  meta: Record<string, any> = {}
) {
  await audit(sellerId, "SELLER", `api_key.${action}`, "api_key", keyId, meta);
}
