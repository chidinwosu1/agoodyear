import "server-only";

/**
 * Best-effort, per-instance token bucket. It stops casual abuse of costly endpoints (checkout, portal).
 * A shared limiter (e.g. Upstash Redis) replaces this when traffic justifies it — see docs/SAAS_ARCHITECTURE.md §8.
 */
const buckets = new Map<string, { tokens: number; at: number }>();

export function rateLimit(key: string, capacity = 10, refillPerMinute = 10): boolean {
  const now = Date.now();
  const b = buckets.get(key) ?? { tokens: capacity, at: now };
  b.tokens = Math.min(capacity, b.tokens + ((now - b.at) / 60_000) * refillPerMinute);
  b.at = now;
  if (b.tokens < 1) {
    buckets.set(key, b);
    return false;
  }
  b.tokens -= 1;
  buckets.set(key, b);
  if (buckets.size > 10_000) buckets.clear();
  return true;
}
