import { createHmac, timingSafeEqual } from "node:crypto";

// Short-lived HMAC bearer for client warm writes.
//
// The token is scoped to one exact cache key and one kind and dies in 60s, so
// a leaked token can't be replayed against another card or reused later. It
// proves the write came through the token endpoint, not that the caller is
// trusted — abuse is bounded by the write budget in warmRateLimit.ts.
const TTL_MS = 60_000;
const MIN_SECRET = 32;

function secret(): string | null {
  const value = process.env.GITONE_WARM_SECRET ?? "";
  return value.length >= MIN_SECRET ? value : null;
}

function sign(payload: string, key: string): string {
  return createHmac("sha256", key).update(payload).digest("base64url");
}

export function warmTokenTtlMs(): number {
  return TTL_MS;
}

export function warmSecretConfigured(): boolean {
  return secret() !== null;
}

export function issueWarmToken(
  kind: "card" | "teaser",
  key: string,
  now = Date.now(),
): string {
  const keySecret = secret();
  if (!keySecret) throw new Error("GITONE_WARM_SECRET is not configured");
  const body = JSON.stringify({ v: 1, kind, key, exp: now + TTL_MS });
  const payload = Buffer.from(body).toString("base64url");
  return `${payload}.${sign(payload, keySecret)}`;
}

export function verifyWarmToken(
  token: string,
  kind: "card" | "teaser",
  key: string,
  now = Date.now(),
): boolean {
  const keySecret = secret();
  const [payload, sig] = token.split(".");
  if (!keySecret || !payload || !sig) return false;

  const expected = sign(payload, keySecret);
  const given = Buffer.from(sig, "base64url");
  const want = Buffer.from(expected, "base64url");
  if (given.length !== want.length || !timingSafeEqual(given, want)) return false;

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      v?: number;
      kind?: string;
      key?: string;
      exp?: number;
    };
    return (
      data.v === 1 &&
      data.kind === kind &&
      data.key === key &&
      typeof data.exp === "number" &&
      data.exp > now
    );
  } catch {
    return false;
  }
}