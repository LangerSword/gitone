import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";
import sharp from "sharp";

const { store, bucket } = vi.hoisted(() => {
  const store = new Map<string, Uint8Array>();
  return {
    store,
    bucket: {
      head: vi.fn(async (key: string) => (store.has(key) ? { key } : null)),
      put: vi.fn(async (key: string, value: Uint8Array) => {
        store.set(key, value);
      }),
    },
  };
});

vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: () => ({ env: { GITONE_PNGS: bucket } }),
}));

import { POST as warmPOST } from "../app/api/cache-image/route";
import { GET as tokenGET } from "../app/api/cache-image-token/route";
import { warmKey } from "@/lib/og/warmKey";
import { issueWarmToken } from "@/lib/og/warmTokens";

const SECRET = "test-secret-0123456789abcdef0123456789";
const TEASER_KEY = "poster-teaser:v51:alice/bob";

let teaserPng: Buffer;
let cardPng: Buffer;
let notPng: Buffer;

beforeAll(async () => {
  teaserPng = await makePng(1200, 630);
  // 640 wide at the card's 820:540 plate aspect, captured at 2x.
  cardPng = await makePng(640, 972);
  notPng = Buffer.alloc(300_000, 1);
});

async function makePng(width: number, height: number): Promise<Buffer> {
  // Uncompressible pixel data: the real warm images are 200KB+, and a solid
  // or smooth test PNG would trip the route's minimum size.
  const data = randomBytes(width * height * 3);
  return sharp(data, { raw: { width, height, channels: 3 } }).png().toBuffer();
}

function warmRequest(
  params: Record<string, string>,
  body: Uint8Array,
  token?: string,
  ip = "203.0.113.11",
): Request {
  const qs = new URLSearchParams(params).toString();
  return new Request(`http://localhost/api/cache-image?${qs}`, {
    method: "POST",
    headers: {
      "content-type": "image/png",
      "x-forwarded-for": ip,
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: new Blob([new Uint8Array(body)]),
  });
}

function tokenRequest(params: Record<string, string>, ip = "203.0.113.10"): Request {
  const qs = new URLSearchParams(params).toString();
  return new Request(`http://localhost/api/cache-image-token?${qs}`, {
    headers: { "x-forwarded-for": ip },
  });
}

describe("POST /api/cache-image", () => {
  beforeEach(() => {
    vi.stubEnv("GITONE_WARM_SECRET", SECRET);
    store.clear();
    bucket.head.mockClear();
    bucket.put.mockClear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects an unsigned write with 401 and stores nothing", async () => {
    const res = await warmPOST(
      warmRequest({ kind: "teaser", a: "alice", b: "bob" }, teaserPng, undefined, "203.0.113.11"),
    );
    expect(res.status).toBe(401);
    expect(bucket.put).not.toHaveBeenCalled();
  });

  it("rejects an expired token with 401", async () => {
    const token = issueWarmToken("teaser", TEASER_KEY, Date.now() - 120_000);
    const res = await warmPOST(
      warmRequest({ kind: "teaser", a: "alice", b: "bob" }, teaserPng, token, "203.0.113.12"),
    );
    expect(res.status).toBe(401);
    expect(bucket.put).not.toHaveBeenCalled();
  });

  it("rejects a token signed with another secret", async () => {
    const token = issueWarmToken("teaser", TEASER_KEY);
    vi.stubEnv("GITONE_WARM_SECRET", "a-completely-different-secret-value-0123456789");
    const res = await warmPOST(
      warmRequest({ kind: "teaser", a: "alice", b: "bob" }, teaserPng, token, "203.0.113.13"),
    );
    expect(res.status).toBe(401);
    expect(bucket.put).not.toHaveBeenCalled();
  });

  it("rejects a token minted for a different key", async () => {
    const token = issueWarmToken("card", warmKey({ kind: "card", login: "carol" }) ?? "");
    const res = await warmPOST(
      warmRequest({ kind: "teaser", a: "alice", b: "bob" }, teaserPng, token, "203.0.113.14"),
    );
    expect(res.status).toBe(401);
    expect(bucket.put).not.toHaveBeenCalled();
  });

  it("stores a valid teaser warm under the poster key", async () => {
    const token = issueWarmToken("teaser", TEASER_KEY);
    const res = await warmPOST(
      warmRequest({ kind: "teaser", a: "alice", b: "bob" }, teaserPng, token, "203.0.113.15"),
    );
    expect(res.status).toBe(201);
    expect(bucket.put).toHaveBeenCalledTimes(1);
    expect(bucket.put).toHaveBeenCalledWith(
      TEASER_KEY,
      expect.any(Uint8Array),
      expect.objectContaining({ httpMetadata: { contentType: "image/png" } }),
    );
  });

  it("stores a valid card warm under the card key", async () => {
    const key = warmKey({ kind: "card", login: "carol" }) ?? "";
    const token = issueWarmToken("card", key);
    const res = await warmPOST(
      warmRequest({ kind: "card", login: "carol" }, cardPng, token, "203.0.113.16"),
    );
    expect(res.status).toBe(201);
    expect(bucket.put).toHaveBeenCalledWith(key, expect.any(Uint8Array), expect.any(Object));
  });

  it("rejects a non-PNG body with 400 and stores nothing", async () => {
    const token = issueWarmToken("teaser", TEASER_KEY);
    const res = await warmPOST(
      warmRequest({ kind: "teaser", a: "alice", b: "bob" }, notPng, token, "203.0.113.17"),
    );
    expect(res.status).toBe(400);
    expect(bucket.put).not.toHaveBeenCalled();
  });

  it("rejects a PNG with the wrong dimensions for the kind", async () => {
    const token = issueWarmToken("card", warmKey({ kind: "card", login: "carol" }) ?? "");
    // 1200x630 is the teaser contract, not the card's 820:540 plate.
    const res = await warmPOST(
      warmRequest({ kind: "card", login: "carol" }, teaserPng, token, "203.0.113.18"),
    );
    expect(res.status).toBe(400);
    expect(bucket.put).not.toHaveBeenCalled();
  });

  it("rate-limits writes per IP", async () => {
    const ip = "203.0.113.200";
    const statuses: number[] = [];
    for (let i = 0; i < 31; i += 1) {
      // distinct keys so every allowed request is a real write, not a cache hit
      const token = issueWarmToken("teaser", `poster-teaser:v51:alice/bob${i}`);
      const res = await warmPOST(
        warmRequest({ kind: "teaser", a: "alice", b: `bob${i}` }, teaserPng, token, ip),
      );
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 30).every((s) => s === 201)).toBe(true);
    expect(statuses[30]).toBe(429);
    expect(bucket.put).toHaveBeenCalledTimes(30);
  });
});

describe("GET /api/cache-image-token", () => {
  beforeEach(() => {
    vi.stubEnv("GITONE_WARM_SECRET", SECRET);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("mints a token the write endpoint accepts", async () => {
    store.clear();
    const tokenRes = await tokenGET(tokenRequest({ kind: "teaser", a: "alice", b: "bob" }));
    expect(tokenRes.status).toBe(200);
    const { token, expiresIn } = await tokenRes.json();
    expect(expiresIn).toBe(60);
    expect(typeof token).toBe("string");

    const res = await warmPOST(
      warmRequest({ kind: "teaser", a: "alice", b: "bob" }, teaserPng, token, "203.0.113.19"),
    );
    expect(res.status).toBe(201);
  });

  it("rejects an unknown kind", async () => {
    const res = await tokenGET(tokenRequest({ kind: "evil", login: "alice" }));
    expect(res.status).toBe(400);
  });

  it("fails closed when the signing secret is missing", async () => {
    vi.stubEnv("GITONE_WARM_SECRET", "");
    const res = await tokenGET(tokenRequest({ kind: "teaser", a: "alice", b: "bob" }));
    expect(res.status).toBe(503);
  });
});