import { NextResponse } from "next/server";
import { requireApiKey, checkApiRateLimit, checkIdempotency, saveIdempotency, type ApiKeyAuthResult, apiErr, apiOk } from "./api-auth";

export interface V1RequestContext {
  auth: ApiKeyAuthResult;
  rateLimit: { allowed: boolean; remaining: number; resetAt: number };
}

export async function authenticateV1Request(req: Request, requiredScope?: string): Promise<V1RequestContext | NextResponse> {
  const authResult = await requireApiKey(req, requiredScope);
  if (authResult instanceof NextResponse) return authResult;

  const auth = authResult as ApiKeyAuthResult;

  const rateLimit = await checkApiRateLimit(auth.key.id);
  if (!rateLimit.allowed) {
    return apiErr(`Rate limit exceeded. Try again after ${new Date(rateLimit.resetAt).toISOString()}`, 429);
  }

  return { auth, rateLimit };
}

export function addRateLimitHeaders(response: NextResponse, rateLimit: { remaining: number; resetAt: number }): NextResponse {
  response.headers.set("X-RateLimit-Remaining", String(rateLimit.remaining));
  response.headers.set("X-RateLimit-Reset", String(Math.ceil(rateLimit.resetAt / 1000)));
  return response;
}

export function addIdempotencyHeader(response: NextResponse, idempotencyKey: string): NextResponse {
  response.headers.set("Idempotency-Key", idempotencyKey);
  return response;
}

// Re-export from api-auth for convenience
export { apiErr, apiOk } from "./api-auth";
