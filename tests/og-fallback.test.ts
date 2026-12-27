import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Buffer } from "node:buffer";

const FALLBACK_PNG = Buffer.from("fallback-png-bytes");
const FALLBACK_URI = "data:image/png;base64," + FALLBACK_PNG.toString("base64");

const { publicAssetDataUri } = vi.hoisted(() => ({ publicAssetDataUri: vi.fn() }));

vi.mock("@/lib/og/card", () => ({ publicAssetDataUri }));
vi.mock("server-only", () => ({}));

const { stored, bucket, cache } = vi.hoisted(() => {
  const stored = new Map<string, Uint8Array>();
  return {
    stored,
    bucket: {
      get: vi.fn(async (key: string) =>
        stored.has(key) ? { arrayBuffer: async () => stored.get(key)!.buffer } : null,
      ),
      put: vi.fn(async (key: string, value: Uint8Array) => {
        stored.set(key, value);
      }),
    },
    cache: {
      match: vi.fn(async () => null),
      put: vi.fn(async () => undefined),
    },
  };
});

vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: async () => ({ env: { GITONE_PNGS: bucket } }),
}));

describe("ogFallbackResponse", () => {
  beforeEach(() => {
    vi.resetModules();
    publicAssetDataUri.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("serves the branded PNG with x-og-cache: fallback", async () => {
    publicAssetDataUri.mockResolvedValue(FALLBACK_URI);
    const { ogFallbackResponse } = await import("@/lib/og/fallback");

    const res = await ogFallbackResponse();
    expect(res).not.toBeNull();
    if (!res) throw new Error("expected a fallback response");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("x-og-cache")).toBe("fallback");
    expect(Buffer.from(await res.arrayBuffer())).toEqual(FALLBACK_PNG);
  });

  it("returns null so the caller can render when the asset is missing", async () => {
    publicAssetDataUri.mockResolvedValue(null);
    const { ogFallbackResponse } = await import("@/lib/og/fallback");

    await expect(ogFallbackResponse()).resolves.toBeNull();
  });
});

describe("cachedPng cold miss", () => {
  beforeEach(() => {
    stored.clear();
    bucket.get.mockClear();
    bucket.put.mockClear();
    cache.match.mockClear();
    cache.put.mockClear();
    publicAssetDataUri.mockResolvedValue(FALLBACK_URI);
    vi.stubGlobal("WebSocketPair", class {});
    vi.stubEnv("NODE_ENV", "production");
    vi.stubGlobal("caches", { default: cache });
  });

  it("returns the fallback instead of 404 on a cold miss, then the warm render", async () => {
    const { cachedPng } = await import("@/lib/og/pngCache");
    const render = vi.fn(async () => new Response(new Uint8Array([1, 2, 3]), {
      headers: { "content-type": "image/png" },
    }));
    const onMiss = async () => ogFallbackResponseForTest();

    const cold = await cachedPng("og:v21:tester", render, undefined, onMiss);
    expect(cold.status).toBe(200);
    expect(cold.headers.get("x-og-cache")).toBe("fallback");
    expect(render).not.toHaveBeenCalled();

    // a warmer lands the real render in R2 under the same key
    stored.set("og:v21:tester", new Uint8Array([7, 7, 7]));
    const warm = await cachedPng("og:v21:tester", render, undefined, onMiss);
    expect(warm.status).toBe(200);
    expect(warm.headers.get("x-og-cache")).toBe("r2-hit");
    expect(Buffer.from(await warm.arrayBuffer())).toEqual(Buffer.from([7, 7, 7]));
    expect(render).not.toHaveBeenCalled();
  });

  it("renders and stores when no fallback is available", async () => {
    const { cachedPng } = await import("@/lib/og/pngCache");
    const render = vi.fn(async () => new Response(new Uint8Array([4, 5, 6]), {
      headers: { "content-type": "image/png" },
    }));

    const res = await cachedPng("og:v21:nowarm", render, undefined, async () => null);
    expect(res.status).toBe(200);
    expect(res.headers.get("x-og-cache")).toBe("stored");
    expect(render).toHaveBeenCalledTimes(1);
    expect(bucket.put).toHaveBeenCalledTimes(1);
    expect(Buffer.from(await res.arrayBuffer())).toEqual(Buffer.from([4, 5, 6]));
  });
});

// import after the mock so the fallback helper is the same module instance
async function ogFallbackResponseForTest(): Promise<Response | null> {
  const { ogFallbackResponse } = await import("@/lib/og/fallback");
  return ogFallbackResponse();
}