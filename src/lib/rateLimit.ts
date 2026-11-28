const buckets = new Map<string, number[]>();

export function rateLimit(key: string, limit = 10, windowMs = 60_000, now = Date.now()): boolean {
  const hits = (buckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
  if (hits.length >= limit) {
    buckets.set(key, hits);
    return false;
  }
  hits.push(now);
  buckets.set(key, hits);
  return true;
}

export function resetRateLimit() {
  buckets.clear();
}

const LOCAL_IPS = new Set(["local", "::1", "127.0.0.1", "::ffff:127.0.0.1"]);

/** Local requests in mock mode (e2e tests, offline dev) are not rate limited. */
export function isLocalMock(ip: string): boolean {
  return process.env.GEMINI_MOCK === "1" && LOCAL_IPS.has(ip);
}
