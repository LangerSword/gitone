import { getCloudflareContext } from "@opennextjs/cloudflare";
import { clientIp, consumeWarmBudget, logWarmReject } from "@/lib/og/warmRateLimit";
import { readWarmParams, warmKey } from "@/lib/og/warmKey";
import { validateWarmPng } from "@/lib/og/warmImage";
import { verifyWarmToken } from "@/lib/og/warmTokens";

export const runtime = "nodejs";

const MIN_BYTES = 200_000;
const MAX_BYTES = 4_000_000;

type Store = {
  head(key: string): Promise<unknown>;
  put(key: string, value: Uint8Array, options?: unknown): Promise<unknown>;
};

// Client-rendered warm cache. The browser does the expensive rasterisation;
// this route only stores the bytes under the exact key the OG route reads.
//
// Every write needs a short-lived token scoped to that exact key (see
// app/api/cache-image-token), must be a correctly sized PNG for the kind, and
// counts against the write budget. Reads stay public.
export async function POST(req: Request) {
  const url = new URL(req.url);
  const params = readWarmParams(url);
  const key = warmKey(params);
  if (!key) return new Response("invalid", { status: 400 });

  const ip = clientIp(req);
  const budget = consumeWarmBudget(ip);
  if (!budget.allowed) {
    logWarmReject("rate-limit", { ip, kind: params.kind, key });
    return new Response("too many warm writes", {
      status: 429,
      headers: {
        "Retry-After": String(budget.retryAfter ?? 60),
        "Cache-Control": "no-store",
      },
    });
  }

  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const kind = params.kind === "card" ? "card" : params.kind === "teaser" ? "teaser" : null;
  if (!kind || !verifyWarmToken(token, kind, key)) {
    logWarmReject("missing-or-invalid-token", { ip, kind: params.kind, key });
    return new Response("unauthorized", { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length < MIN_BYTES || bytes.length > MAX_BYTES) {
    logWarmReject("bad-size", { ip, kind, key });
    return new Response("bad size", { status: 400 });
  }

  const image = validateWarmPng(kind, bytes);
  if (!image.ok) {
    logWarmReject(image.reason, { ip, kind, key });
    return new Response("bad image", { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  try {
    const { env } = getCloudflareContext() as { env?: { GITONE_PNGS?: Store } };
    const store = env?.GITONE_PNGS;
    if (!store) return new Response("no store", { status: 202 });
    if (await store.head(key)) return new Response("cached", { status: 200 });
    await store.put(key, bytes, {
      httpMetadata: { contentType: "image/png" },
      customMetadata: { source: "client-warm" },
    });
    return new Response("stored", { status: 201 });
  } catch {
    return new Response("store failed", { status: 202 });
  }
}