import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/redis", () => ({ redis: null }));

import { fetchProfile } from "@/lib/github/client";

const DAY_MS = 86_400_000;
const YEAR_MS = 365 * DAY_MS;

const okHeaders = {
  "x-ratelimit-remaining": "4900",
  "x-ratelimit-reset": String(Math.floor(Date.now() / 1000) + 3600),
};

function countForDate(dateStr: string): number {
  let h = 0;
  for (let i = 0; i < dateStr.length; i++) h = (h * 31 + dateStr.charCodeAt(i)) | 0;
  return (h >>> 0) % 4 === 0 ? 0 : ((h >>> 0) % 5) + 1;
}

function buildCalendar(fromMs: number, toMs: number) {
  const startDay = Math.floor(fromMs / DAY_MS) * DAY_MS;
  const endDay = Math.floor(toMs / DAY_MS) * DAY_MS;
  const weeks: { contributionDays: { date: string; contributionCount: number }[] }[] = [];
  let cur: { date: string; contributionCount: number }[] = [];
  let totalCommits = 0;
  for (let d = startDay; d <= endDay; d += DAY_MS) {
    if (cur.length > 0 && new Date(d).getUTCDay() === 0) {
      weeks.push({ contributionDays: cur });
      cur = [];
    }
    const date = new Date(d).toISOString().slice(0, 10);
    const contributionCount = countForDate(date);
    totalCommits += contributionCount;
    cur.push({ date, contributionCount });
  }
  if (cur.length > 0) weeks.push({ contributionDays: cur });
  return { weeks, totalCommits };
}

const basics = {
  login: "heavydev",
  name: "Heavy Dev",
  avatarUrl: "https://example.com/a.png",
  location: null,
  createdAt: "2025-01-01T00:00:00Z",
  followers: { totalCount: 10 },
  repositories: { totalCount: 0, nodes: [] },
};

const yearC = {
  totalCommitContributions: 10,
  totalPullRequestContributions: 1,
  totalPullRequestReviewContributions: 1,
  totalIssueContributions: 1,
  restrictedContributionsCount: 0,
};

beforeEach(() => {
  vi.stubEnv("GITHUB_TOKEN", "tokA");
  vi.stubEnv("GITHUB_TOKENS", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("windowed fallback calendar conservation and bounds", () => {
  it("conserves active days and weekly calendar totals across quarter and halved splits", async () => {
    const now = new Date("2026-07-15T12:00:00.000Z");
    const fullFrom = now.getTime() - YEAR_MS;
    const truth = buildCalendar(fullFrom, now.getTime());
    const truthActiveDays = truth.weeks.reduce(
      (s, w) => s + w.contributionDays.filter((d) => d.contributionCount > 0).length,
      0,
    );
    const truthWeeks = truth.weeks.map((w) =>
      w.contributionDays.reduce((s, d) => s + d.contributionCount, 0),
    );

    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: unknown, init?: RequestInit) => {
        const body = String(init?.body ?? "");
        if (body.includes("query Profile")) {
          return new Response(
            JSON.stringify({ errors: [{ type: "RESOURCE_LIMITS_EXCEEDED", message: "too heavy" }] }),
            { status: 200, headers: okHeaders },
          );
        }
        if (body.includes("query Basics")) {
          return new Response(JSON.stringify({ data: { user: basics } }), {
            status: 200,
            headers: okHeaders,
          });
        }
        if (body.includes("query RecentWindow")) {
          const m = body.match(/from: \\"([^"]+)\\", to: \\"([^"]+)\\"/);
          const fMs = Date.parse(m![1]);
          const tMs = Date.parse(m![2]);
          // Force the first quarter to bisect as well.
          if (tMs - fMs > 60 * DAY_MS && fMs === fullFrom) {
            return new Response(
              JSON.stringify({ errors: [{ type: "RESOURCE_LIMITS_EXCEEDED", message: "quarter heavy" }] }),
              { status: 200, headers: okHeaders },
            );
          }
          const cal = buildCalendar(fMs, tMs);
          return new Response(
            JSON.stringify({
              data: {
                user: {
                  recent: {
                    totalCommitContributions: cal.totalCommits,
                    totalPullRequestContributions: 0,
                    totalPullRequestReviewContributions: 0,
                    totalIssueContributions: 0,
                    restrictedContributionsCount: 0,
                    commitContributionsByRepository: [],
                    contributionCalendar: { weeks: cal.weeks },
                  },
                },
              },
            }),
            { status: 200, headers: okHeaders },
          );
        }
        return new Response(
          JSON.stringify({ data: { user: { y2025: yearC, y2026: yearC } } }),
          { status: 200, headers: okHeaders },
        );
      }),
    );

    const payload = await fetchProfile("heavydev", now);
    expect(payload.recentActiveDays).toBe(truthActiveDays);
    expect(payload.contributionCalendarWeeks).toEqual(truthWeeks);
  });

  it("never issues inverted from > to windows when rebuilding a dropped current year at Jan 1 UTC", async () => {
    const now = new Date("2026-01-01T00:00:00.000Z");
    const observedBounds: Array<[number, number]> = [];

    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: unknown, init?: RequestInit) => {
        const body = String(init?.body ?? "");
        if (body.includes("query Profile")) {
          return new Response(
            JSON.stringify({
              data: {
                user: {
                  ...basics,
                  recent: {
                    totalCommitContributions: 1,
                    totalPullRequestContributions: 0,
                    totalPullRequestReviewContributions: 0,
                    totalIssueContributions: 0,
                    restrictedContributionsCount: 0,
                    commitContributionsByRepository: [],
                    contributionCalendar: { weeks: [] },
                  },
                },
              },
            }),
            { status: 200, headers: okHeaders },
          );
        }
        if (body.includes("query Lifetime")) {
          return new Response(JSON.stringify({ data: { user: { y2025: yearC } } }), {
            status: 200,
            headers: okHeaders,
          });
        }
        if (body.includes("query YearWindow")) {
          const m = body.match(/from: \\"([^"]+)\\", to: \\"([^"]+)\\"/);
          const fMs = Date.parse(m![1]);
          const tMs = Date.parse(m![2]);
          observedBounds.push([fMs, tMs]);
          if (fMs > tMs) {
            return new Response(
              JSON.stringify({ errors: [{ message: "from must not be after to" }] }),
              { status: 200, headers: okHeaders },
            );
          }
          return new Response(JSON.stringify({ data: { user: { y: yearC } } }), {
            status: 200,
            headers: okHeaders,
          });
        }
        return new Response(JSON.stringify({ data: { user: {} } }), {
          status: 200,
          headers: okHeaders,
        });
      }),
    );

    const payload = await fetchProfile("heavydev", now);
    expect(observedBounds.length).toBeGreaterThan(0);
    for (const [fMs, tMs] of observedBounds) {
      expect(fMs).toBeLessThanOrEqual(tMs);
    }
    expect(payload.years.find((y) => y.year === 2026)).toBeDefined();
  });
});
