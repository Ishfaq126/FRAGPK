import "server-only";

/**
 * In-memory sliding-window rate limiter — fine for a single-instance dev/v1
 * deployment. If this app ever runs multi-instance, swap the Map for Redis
 * (e.g. Upstash) so limits are shared across processes.
 */
const buckets = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfterMs?: number } {
  const now = Date.now();
  const windowStart = now - windowMs;
  const timestamps = (buckets.get(key) ?? []).filter((t) => t > windowStart);

  if (timestamps.length >= limit) {
    return { ok: false, retryAfterMs: timestamps[0] + windowMs - now };
  }

  timestamps.push(now);
  buckets.set(key, timestamps);
  return { ok: true };
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() ?? "unknown";
}
