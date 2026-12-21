import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const redisState = vi.hoisted(() => {
  const store = new Map<string, string>();
  let pending: Array<{ key: string; value: string; resolve: () => void }> = [];
  let reverseFlush = false;

  const flush = () => {
    const batch = pending;
    pending = [];
    if (reverseFlush) batch.reverse();
    for (const item of batch) {
      store.set(item.key, item.value);
      item.resolve();
    }
  };

  return {
    store,
    flush,
    setReverse(v: boolean) {
      reverseFlush = v;
    },
    reset() {
      store.clear();
      pending = [];
      reverseFlush = false;
    },
    client: {
      async get(key: string) {
        flush();
        return store.get(key) ?? null;
      },
      set(key: string, value: string) {
        return new Promise<string>((resolve) => {
          pending.push({ key, value, resolve: () => resolve("OK") });
          queueMicrotask(flush);
        });
      },
      async incr(key: string) {
        const next = (Number(store.get(key)) || 0) + 1;
        store.set(key, String(next));
        return next;
      },
    },
  };
});

vi.mock("@/lib/redis", () => ({ redis: redisState.client }));

import { fetchProfile } from "@/lib/github/client";
import { hashLogin, pickFailover, tokenPool } from "@/lib/github/tokens";

const NOW = new Date("2026-06-15T12:00:00Z");

// Pick a login that deterministically hashes to token index 0 in a 3-token pool.
const LOGIN = (() => {
  for (let i = 0; i < 100; i++) {
    const candidate = `driver${i}`;
    if (hashLogin(candidate) % 3 === 0) return candidate;
  }
  return "driver0";
})();

const baseUser = {
  login: LOGIN,
  name: "Test Driver",
  avatarUrl: "https://example.com/a.png",
  location: null,
  createdAt: "2022-01-01T00:00:00Z",
  followers: { totalCount: 10 },
  repositories: { totalCount: 0, nodes: [] },
  recent: {
    totalCommitContributions: 10,
    totalPullRequestContributions: 2,
    totalPullRequestReviewContributions: 1,
    totalIssueContributions: 1,
    restrictedContributionsCount: 0,
    commitContributionsByRepository: [],
    contributionCalendar: { weeks: [] },
  },
};

const yearC = {
  totalCommitContributions: 10,
  totalPullRequestContributions: 1,
  totalPullRequestReviewContributions: 1,
  totalIssueContributions: 1,
  restrictedContributionsCount: 0,
};

function okHeaders() {
  return {
    "x-ratelimit-remaining": "4900",
    "x-ratelimit-reset": String(Math.floor(Date.now() / 1000) + 3600),
  };
}

function secondaryRateLimitResponse() {
  return new Response(JSON.stringify({ message: "secondary rate limit" }), {
    status: 403,
    headers: {
      "x-ratelimit-remaining": "4800",
      "x-ratelimit-reset": String(Math.floor(Date.now() / 1000) + 3600),
      "retry-after": "120",
    },
  });
}

beforeEach(() => {
  redisState.reset();
  vi.stubEnv("GITHUB_TOKENS", "tok0,tok1,tok2");
  vi.stubEnv("GITHUB_TOKEN", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("GitHub token pool benching and multi-step failover", () => {
  it("keeps a secondary-rate-limited token benched even when async cache writes reorder", async () => {
    redisState.setReverse(true);

    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: unknown, init?: RequestInit) => {
        const auth = (init?.headers as Record<string, string>)?.Authorization ?? "";
        const body = String(init?.body ?? "");
        if (auth.endsWith("tok0")) return secondaryRateLimitResponse();
        if (body.includes("query Profile")) {
          return new Response(JSON.stringify({ data: { user: baseUser } }), {
            status: 200,
            headers: okHeaders(),
          });
        }
        const years: Record<string, unknown> = {};
        for (const y of [2022, 2023, 2024, 2025, 2026]) {
          if (body.includes(`y${y}:`)) years[`y${y}`] = yearC;
        }
        return new Response(JSON.stringify({ data: { user: years } }), {
          status: 200,
          headers: okHeaders(),
        });
      }),
    );

    const payload = await fetchProfile(LOGIN, NOW);
    expect(payload.login).toBe(LOGIN);

    await new Promise((r) => setTimeout(r, 0));
    redisState.flush();

    const health = JSON.parse(redisState.store.get("gitone:ghtoken:v1:0") ?? "{}");
    expect(health.remaining).toBe(0);
    // Token 0 must stay excluded when another token fails over.
    const next = await pickFailover(1, tokenPool());
    expect(next?.idx).toBe(2);
  });

  it("fails over across multiple rate-limited tokens in a 3+ token pool", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: unknown, init?: RequestInit) => {
        const auth = (init?.headers as Record<string, string>)?.Authorization ?? "";
        const body = String(init?.body ?? "");
        if (auth.endsWith("tok0") || auth.endsWith("tok1")) {
          return secondaryRateLimitResponse();
        }
        if (body.includes("query Profile")) {
          return new Response(JSON.stringify({ data: { user: baseUser } }), {
            status: 200,
            headers: okHeaders(),
          });
        }
        const years: Record<string, unknown> = {};
        for (const y of [2022, 2023, 2024, 2025, 2026]) {
          if (body.includes(`y${y}:`)) years[`y${y}`] = yearC;
        }
        return new Response(JSON.stringify({ data: { user: years } }), {
          status: 200,
          headers: okHeaders(),
        });
      }),
    );

    const payload = await fetchProfile(LOGIN, NOW);
    expect(payload.login).toBe(LOGIN);
    expect(payload.years).toHaveLength(5);
  });

  it("fails over cleanly during fetchYears without amplifying retries on a rate-limited token", async () => {
    const callsByTok: Record<string, number> = { tok0: 0, tok1: 0, tok2: 0 };

    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: unknown, init?: RequestInit) => {
        const auth = (init?.headers as Record<string, string>)?.Authorization ?? "";
        const tok = auth.replace(/^Bearer\s+/, "");
        callsByTok[tok] = (callsByTok[tok] ?? 0) + 1;
        const body = String(init?.body ?? "");

        if (body.includes("query Profile")) {
          return new Response(JSON.stringify({ data: { user: baseUser } }), {
            status: 200,
            headers: okHeaders(),
          });
        }
        if (tok === "tok0") {
          return secondaryRateLimitResponse();
        }
        const years: Record<string, unknown> = {};
        for (const y of [2022, 2023, 2024, 2025, 2026]) {
          if (body.includes(`y${y}:`)) years[`y${y}`] = yearC;
        }
        return new Response(JSON.stringify({ data: { user: years } }), {
          status: 200,
          headers: okHeaders(),
        });
      }),
    );

    const payload = await fetchProfile(LOGIN, NOW);
    expect(payload.login).toBe(LOGIN);
    expect(payload.years).toHaveLength(5);
    // tok0 did 1 Profile + at most 2 parallel Lifetime batches before failing over — never single-year/window amplification.
    expect(callsByTok.tok0).toBeLessThanOrEqual(3);
  });
});
