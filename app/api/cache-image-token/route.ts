import { readWarmParams, warmKey } from "@/lib/og/warmKey";
import { issueWarmToken, warmSecretConfigured } from "@/lib/og/warmTokens";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Issues a short-lived, single-key token for the client warm. Public by
// design (warming is anonymous), but the token is scoped to one key and 60s,
// and the write endpoint still validates the bytes and the write budget.
export async function GET(req: Request) {
  const params = readWarmParams(new URL(req.url));
  const key = warmKey(params);
  if (!key) return new Response("invalid", { status: 400 });
  if (!warmSecretConfigured()) {
    return new Response("warm signing not configured", { status: 503 });
  }

  const token = issueWarmToken(params.kind as "card" | "teaser", key);
  return new Response(JSON.stringify({ token, expiresIn: 60 }), {
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}