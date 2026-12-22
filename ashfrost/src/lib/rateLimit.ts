/** Sliding window kept in memory, so the limit applies per server instance. */
export function createRateLimiter(max: number, windowMs: number, now: () => number = Date.now) {
  const hits = new Map<string, number[]>();
  return (key: string): { ok: true } | { ok: false; retryAfter: number } => {
    const t = now();
    if (hits.size > 5000) for (const [k, v] of hits) if (v[v.length - 1] <= t - windowMs) hits.delete(k);
    const recent = (hits.get(key) ?? []).filter((x) => x > t - windowMs);
    if (recent.length >= max) {
      hits.set(key, recent);
      return { ok: false, retryAfter: Math.ceil((recent[0] + windowMs - t) / 1000) };
    }
    recent.push(t);
    hits.set(key, recent);
    return { ok: true };
  };
}
