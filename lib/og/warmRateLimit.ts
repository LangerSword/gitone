// Per-IP and global write budgets for client warms.
//
// These are instance-local (module memory), so on serverless each isolate gets
// its own counters: they cap a single hot loop or burst, not the worldwide
// total. A hard global cap needs KV/D1; the documented defaults are 30 writes
// per minute per IP and 300 per minute per isolate, configurable with
// WARM_RATE_LIMIT_PER_IP / WARM_RATE_LIMIT_GLOBAL.
const WINDOW_MS = 60_000;
const PER_IP = Number(process.env.WARM_RATE_LIMIT_PER_IP ?? 30);
const GLOBAL = Number(process.env.WARM_RATE_LIMIT_GLOBAL ?? 300);

const perIp = new Map<string, number[]>();
const globalHits: number[] = [];

export function clientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

function prune(times: number[], now: number): void {
  while (times.length > 0 && now - times[0] > WINDOW_MS) times.shift();
}

export function consumeWarmBudget(ip: string): { allowed: boolean; retryAfter?: number } {
  const now = Date.now();
  prune(globalHits, now);

  if (globalHits.length >= GLOBAL) {
    return { allowed: false, retryAfter: Math.max(1, Math.ceil((globalHits[0] + WINDOW_MS - now) / 1000)) };
  }

  const hits = perIp.get(ip) ?? [];
  prune(hits, now);
  if (hits.length >= PER_IP) {
    perIp.set(ip, hits);
    return { allowed: false, retryAfter: Math.max(1, Math.ceil((hits[0] + WINDOW_MS - now) / 1000)) };
  }

  hits.push(now);
  globalHits.push(now);
  perIp.set(ip, hits);

  // Don't let the map grow without bound on a botnet of unique IPs.
  if (perIp.size > 5000) {
    for (const [key, times] of perIp) if (times.length === 0) perIp.delete(key);
  }
  return { allowed: true };
}

export function logWarmReject(
  reason: string,
  meta: { ip: string; kind: string; key: string },
): void {
  console.warn(
    JSON.stringify({
      level: "warn",
      event: "warm.reject",
      reason,
      ip: meta.ip,
      kind: meta.kind,
      key: meta.key,
      at: new Date().toISOString(),
    }),
  );
}