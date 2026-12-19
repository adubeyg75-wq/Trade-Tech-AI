/**
 * Tiny fixed-window rate limiter kept in memory (per process / per Worker isolate).
 * Good enough to blunt form spam on a marketing site. For multi-instance production, put
 * Cloudflare's rate limiting rules (or the Workers Rate Limiting binding) in front as well.
 */
export interface RateLimiter {
  /** Returns remaining hits, or the seconds to wait when the key is over its limit. */
  hit(key: string): { ok: true; remaining: number } | { ok: false; retryAfter: number };
}

export function createRateLimiter({ limit, windowMs, now = () => Date.now() }: { limit: number; windowMs: number; now?: () => number }): RateLimiter {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  return {
    hit(key) {
      const t = now();
      if (buckets.size > 5000) for (const [k, b] of buckets) if (b.resetAt <= t) buckets.delete(k);
      const b = buckets.get(key);
      if (!b || b.resetAt <= t) {
        buckets.set(key, { count: 1, resetAt: t + windowMs });
        return { ok: true, remaining: limit - 1 };
      }
      if (b.count >= limit) return { ok: false, retryAfter: Math.max(1, Math.ceil((b.resetAt - t) / 1000)) };
      b.count += 1;
      return { ok: true, remaining: limit - b.count };
    },
  };
}

/** Constant-time string compare for the admin token. */
export function safeEqual(a: string, b: string): boolean {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}
