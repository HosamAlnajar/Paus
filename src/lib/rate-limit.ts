import "server-only";

type Bucket = { hits: number[] };
const g = globalThis as unknown as { __pausRateLimit?: Map<string, Bucket> };
const store: Map<string, Bucket> = g.__pausRateLimit ?? new Map();
g.__pausRateLimit = store;

/**
 * In-memory sliding-window rate limiter (single Node process).
 * Returns true if the request is allowed and records it.
 */
export function rateLimit(key: string, max: number, windowMs: number, now = Date.now()): boolean {
  const bucket = store.get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((t) => now - t < windowMs);
  if (bucket.hits.length >= max) {
    store.set(key, bucket);
    return false;
  }
  bucket.hits.push(now);
  store.set(key, bucket);
  // Opportunistic cleanup to keep memory bounded.
  if (store.size > 5000) {
    for (const [k, b] of store) if (b.hits.every((t) => now - t >= windowMs)) store.delete(k);
  }
  return true;
}

export function resetRateLimits() {
  store.clear();
}
