import { NextResponse } from 'next/server';
import { adminRateLimited, getClientIp, isRateLimited } from '@/lib/rate-limit';
import { guardAdmin, guardOrigin } from '@/lib/security';

type RateOptions = {
  maxHits?: number;
  body?: string | null;
  retryAfter?: string | null;
};

export function tooManyRequests(
  body: string | null = 'Too Many Requests',
  retryAfter: string | null = '60',
): NextResponse {
  return new NextResponse(body, {
    status: 429,
    headers: retryAfter === null ? undefined : { 'Retry-After': retryAfter },
  });
}

// `bucket` already includes any route-specific suffix; the IP is always last.
export async function rateLimit(
  request: Request,
  bucket: string,
  { maxHits = 30, body = 'Too Many Requests', retryAfter = '60' }: RateOptions = {},
): Promise<Response | null> {
  if (await isRateLimited(`${bucket}:${getClientIp(request)}`, maxHits)) {
    return tooManyRequests(body, retryAfter);
  }
  return null;
}

// Origin first: a cross-site write must never spend a limiter bucket.
export async function guardPublicWrite(
  request: Request,
  bucket: string,
  options: RateOptions = {},
): Promise<Response | null> {
  const forbidden = guardOrigin(request);
  if (forbidden) return forbidden;
  return rateLimit(request, bucket, options);
}

// Admin routes keep their existing order: rate limit, then identity/CSRF.
export async function guardAdminRoute(
  request: Request,
  kind: 'read' | 'write',
  csrf = false,
): Promise<Response | null> {
  const limited = await adminRateLimited(kind, request);
  if (limited) return limited;
  return guardAdmin(request, { csrf });
}
