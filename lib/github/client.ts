import "server-only";
import { tokenPool, pickToken, pickFailover, recordTokenHealth, benchToken, type PoolToken } from "./tokens";
import type { YearBreakdown } from "@/lib/racing/types";

// Server-only GitHub client, on the GraphQL API (api.github.com/graphql).
// GraphQL is authenticated-only, so a token is REQUIRED — which also puts
// us on the ~5,000 req/hr tier instead of the ~60/hr unauthenticated REST tier.
// Tokens come from the pool in ./tokens (GITHUB_TOKENS, or GITHUB_TOKEN as a
// pool of one): each scout is hash-sharded to one token, with a single
// failover retry if that token turns out to be rate-limited.
//
// Lifetime contributions need one contributionsCollection window per calendar
// year (each window must span ≤1yr). GitHub's resolver times out (~10s) if too
// many windows share a request, so we fetch the profile in one fast query,
// then the years in small parallel batches. A year GitHub drops from the
// aliased batch is rebuilt from sequential date windows instead of being
// omitted, so the lifetime total and seasons-on-the-grid never quietly
// undercount an overactive profile.
//
// GitHub also rejects contributionsCollection outright (RESOURCE_LIMITS_EXCEEDED)
// when the window holds too many contribution events. Only hyperactive
// profiles trip it, but for them the one-shot profile query dies — so
// fetchProfile falls back to rebuilding the same payload from date-windowed
// slices, each small enough to fit the budget (see fetchProfileWindowed).

export type GithubErrorType =
  | "invalid"
  | "notfound"
  | "resource"
  | "ratelimit"
  | "network"
  | "config";

export interface GithubError {
  type: GithubErrorType;
  message: string;
  // True for a 5xx or request timeout: the cheap windowed rebuild can cure
  // these, while a 404, bad token or GraphQL error cannot.
  fallbackable?: boolean;
}

export interface RawRepo {
  stars: number;
  language: string | null;
  createdAt: string;
  pushedAt: string;
}

export interface RawRepoLanguage {
  language: string | null;
}

// Flat, normalized profile — all fields below are real GitHub data.
export interface RawPayload {
  login: string;
  name: string | null;
  avatarUrl: string;
  location: string | null;
  createdAt: string;
  followers: number;
  publicRepos: number;
  repos: RawRepo[];
  languageRepos: RawRepoLanguage[];
  recentCommits: number; // the "recent" fields cover the last 365 days
  recentPRs: number;
  recentReviews: number;
  recentIssues: number;
  recentRestricted: number; // last-year private contributions (count only)
  recentActiveDays: number;
  contributionCalendarWeeks: number[]; // per-week lap totals, oldest first
  lifetimeContributions: number;
  years: YearBreakdown[];
}

const ENDPOINT = "https://api.github.com/graphql";
const VALID = /^(?=.*[a-z\d])[a-z\d-]{1,39}$/i;
const GITHUB_EPOCH_YEAR = 2008;
const LIFETIME_BATCH = 4;
const MIN_CONTRIBUTED_LANG_COMMITS = 3;
const REQUEST_TIMEOUT_MS = 8_000;

const fail = (type: GithubErrorType, message: string, fallbackable = false): never => {
  throw { type, message, ...(fallbackable ? { fallbackable: true } : {}) } satisfies GithubError;
};

const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms));

// --- GraphQL response shapes (only the fields we read) ---
interface UserNode {
  login: string;
  name: string | null;
  avatarUrl: string;
  location: string | null;
  createdAt: string;
  followers: { totalCount: number };
  repositories: {
    totalCount: number;
    nodes: {
      nameWithOwner: string;
      stargazerCount: number;
      primaryLanguage: { name: string } | null;
      createdAt: string;
      pushedAt: string;
    }[];
  };
  recent: {
    totalCommitContributions: number;
    totalPullRequestContributions: number;
    totalPullRequestReviewContributions: number;
    totalIssueContributions: number;
    restrictedContributionsCount: number;
    commitContributionsByRepository: {
      contributions: { totalCount: number };
      repository: {
        nameWithOwner: string;
        isFork: boolean;
        isPrivate: boolean;
        primaryLanguage: { name: string } | null;
      };
    }[];
    contributionCalendar: {
      weeks: { contributionDays: { date?: string; contributionCount: number }[] }[];
    };
  };
}

interface YearContrib {
  totalCommitContributions: number;
  totalIssueContributions: number;
  totalPullRequestContributions: number;
  totalPullRequestReviewContributions: number;
  restrictedContributionsCount: number;
}

// POSTs a query, retrying transient failures. Terminal failures (bad token,
// not found, rate limit) throw a GithubError; success returns the user node.
async function gql<T>(
  query: string,
  login: string,
  tok: PoolToken,
  retries = 1,
): Promise<{ user: T | null }> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    let res: Response;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
    try {
      res = await fetch(ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tok.token}`,
          "Content-Type": "application/json",
          "User-Agent": "gitone-scout/1.0",
        },
        body: JSON.stringify({ query, variables: { login } }),
        signal: ctrl.signal,
      });
    } catch {
      if (attempt < retries) {
        await delay();
        continue;
      }
      return fail("network", "Couldn't reach GitHub — check your connection.", true);
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 401) return fail("config", "GitHub token is invalid or expired.");
    if (res.status === 403 || res.status === 429) {
      await benchToken(tok.idx, res.headers);
      return fail("ratelimit", "GitHub rate limit hit. Try again shortly.");
    }
    if (res.status >= 500) {
      recordTokenHealth(tok.idx, res.headers);
      if (attempt < retries) {
        await delay();
        continue;
      }
      return fail("network", `GitHub is unavailable (${res.status}).`, true);
    }
    if (!res.ok) {
      recordTokenHealth(tok.idx, res.headers);
      return fail("network", `GitHub returned an error (${res.status}).`);
    }

    let body: { data?: { user: T | null }; errors?: { type?: string; message?: string }[] };
    try {
      body = await res.json();
    } catch {
      recordTokenHealth(tok.idx, res.headers);
      if (attempt < retries) {
        await delay();
        continue;
      }
      return fail("network", "GitHub returned a malformed response.");
    }

    if (body.errors?.some((e) => e.type === "RATE_LIMITED" || e.type === "RATE_LIMIT")) {
      await benchToken(tok.idx, res.headers);
      return fail("ratelimit", "GitHub rate limit hit. Try again shortly.");
    }
    recordTokenHealth(tok.idx, res.headers); // fire-and-forget, only on non-rate-limited responses
    if (body.errors?.length && !body.data?.user) {
      if (body.errors.every((e) => e.type === "NOT_FOUND")) return { user: null };
      if (body.errors.some((e) => e.type === "RESOURCE_LIMITS_EXCEEDED"))
        return fail("resource", "This profile's contribution history is too heavy for one query.");
      return fail("network", body.errors[0]?.message ?? "GitHub returned a GraphQL error.");
    }
    return { user: body.data?.user ?? null };
  }
  return fail("network", "GitHub request failed."); // unreachable; satisfies the type checker
}

function profileQuery(): string {
  return `
    query Profile($login: String!) {
      user(login: $login) {
        login
        name
        avatarUrl(size: 960)
        location
        createdAt
        followers { totalCount }
        repositories(ownerAffiliations: OWNER, isFork: false, first: 100, orderBy: { field: STARGAZERS, direction: DESC }) {
          totalCount
          nodes { nameWithOwner stargazerCount primaryLanguage { name } createdAt pushedAt }
        }
        recent: contributionsCollection {
          totalCommitContributions
          totalPullRequestContributions
          totalPullRequestReviewContributions
          totalIssueContributions
          restrictedContributionsCount
          commitContributionsByRepository(maxRepositories: 100) {
            contributions { totalCount }
            repository { nameWithOwner isFork isPrivate primaryLanguage { name } }
          }
          contributionCalendar { weeks { contributionDays { contributionCount } } }
        }
      }
    }`;
}

type RecentNode = UserNode["recent"];
type BasicsNode = Omit<UserNode, "recent">;

const RECENT_YEAR_MS = 365 * 86_400_000;
const RECENT_WINDOW_SPLITS = 2;

function basicsQuery(): string {
  return `
    query Basics($login: String!) {
      user(login: $login) {
        login
        name
        avatarUrl(size: 960)
        location
        createdAt
        followers { totalCount }
        repositories(ownerAffiliations: OWNER, isFork: false, first: 100, orderBy: { field: STARGAZERS, direction: DESC }) {
          totalCount
          nodes { nameWithOwner stargazerCount primaryLanguage { name } createdAt pushedAt }
        }
      }
    }`;
}

function recentWindowQuery(fromIso: string, toIso: string): string {
  return `
    query RecentWindow($login: String!) {
      user(login: $login) {
        recent: contributionsCollection(from: "${fromIso}", to: "${toIso}") {
          totalCommitContributions
          totalPullRequestContributions
          totalPullRequestReviewContributions
          totalIssueContributions
          restrictedContributionsCount
          commitContributionsByRepository(maxRepositories: 100) {
            contributions { totalCount }
            repository { nameWithOwner isFork isPrivate primaryLanguage { name } }
          }
          contributionCalendar { weeks { contributionDays { date contributionCount } } }
        }
      }
    }`;
}

function emptyRecent(): RecentNode {
  return {
    totalCommitContributions: 0,
    totalPullRequestContributions: 0,
    totalPullRequestReviewContributions: 0,
    totalIssueContributions: 0,
    restrictedContributionsCount: 0,
    commitContributionsByRepository: [],
    contributionCalendar: { weeks: [] },
  };
}

function mergeCalendarWeeks(
  parts: RecentNode[],
): RecentNode["contributionCalendar"]["weeks"] {
  const datedDays = new Map<string, number>();
  const undatedWeeks: RecentNode["contributionCalendar"]["weeks"] = [];
  for (const p of parts) {
    for (const w of p.contributionCalendar.weeks) {
      const hasDates = w.contributionDays.length > 0 && w.contributionDays.every((d) => typeof d.date === "string" && d.date.length > 0);
      if (!hasDates) {
        undatedWeeks.push(w);
        continue;
      }
      for (const d of w.contributionDays) {
        const key = d.date as string;
        const prev = datedDays.get(key) ?? 0;
        if (d.contributionCount > prev || !datedDays.has(key)) {
          datedDays.set(key, Math.max(prev, d.contributionCount));
        }
      }
    }
  }
  if (datedDays.size === 0) return undatedWeeks;
  const sortedDates = [...datedDays.keys()].sort();
  const merged: RecentNode["contributionCalendar"]["weeks"] = [];
  let current: { date: string; contributionCount: number }[] = [];
  for (const date of sortedDates) {
    if (current.length > 0 && new Date(`${date}T00:00:00Z`).getUTCDay() === 0) {
      merged.push({ contributionDays: current });
      current = [];
    }
    current.push({ date, contributionCount: datedDays.get(date)! });
  }
  if (current.length > 0) merged.push({ contributionDays: current });
  return [...merged, ...undatedWeeks];
}

function combineRecent(parts: RecentNode[]): RecentNode {
  const out = emptyRecent();
  const byRepo = new Map<
    string,
    RecentNode["commitContributionsByRepository"][number]
  >();
  for (const p of parts) {
    out.totalCommitContributions += p.totalCommitContributions;
    out.totalPullRequestContributions += p.totalPullRequestContributions;
    out.totalPullRequestReviewContributions += p.totalPullRequestReviewContributions;
    out.totalIssueContributions += p.totalIssueContributions;
    out.restrictedContributionsCount += p.restrictedContributionsCount;
    for (const c of p.commitContributionsByRepository ?? []) {
      const seen = byRepo.get(c.repository.nameWithOwner);
      if (seen) seen.contributions.totalCount += c.contributions.totalCount;
      else
        byRepo.set(c.repository.nameWithOwner, {
          contributions: { totalCount: c.contributions.totalCount },
          repository: c.repository,
        });
    }
  }
  out.contributionCalendar.weeks = mergeCalendarWeeks(parts);
  out.commitContributionsByRepository = [...byRepo.values()];
  return out;
}

async function fetchRecentWindow(
  login: string,
  tok: PoolToken,
  from: Date,
  to: Date,
  splitsLeft: number,
): Promise<RecentNode> {
  try {
    const { user } = await gql<{ recent: RecentNode }>(
      recentWindowQuery(from.toISOString(), to.toISOString()),
      login,
      tok,
    );
    return user?.recent ?? emptyRecent();
  } catch (e) {
    const err = e as GithubError;
    // Resource, 5xx or timeout on a wide window all mean one request has too
    // much work. Halve and retry; zero the slice only at the floor.
    if (err.type !== "resource" && !err.fallbackable) throw e;
    if (splitsLeft === 0 || to.getTime() - from.getTime() < 2) return emptyRecent(); // over budget at the floor — zeros beat no card
    const midMs = Math.floor((from.getTime() + to.getTime()) / 2);
    const left = await fetchRecentWindow(login, tok, from, new Date(midMs), splitsLeft - 1);
    const right = await fetchRecentWindow(login, tok, new Date(midMs + 1), to, splitsLeft - 1);
    return combineRecent([left, right]);
  }
}

async function fetchProfileWindowed(
  login: string,
  tok: PoolToken,
  now: Date,
): Promise<UserNode | null> {
  const { user } = await gql<BasicsNode>(basicsQuery(), login, tok);
  if (!user) return null;
  // Start the fallback at quarter-year slices; heavy profiles blow the 8s
  // budget on half-year windows, then spend another 8s on each retry.
  const sliceMs = RECENT_YEAR_MS / 4;
  const from = new Date(now.getTime() - RECENT_YEAR_MS);
  const parts: RecentNode[] = [];
  for (let i = 0; i < 4; i++) {
    const start = new Date(from.getTime() + i * sliceMs + (i ? 1 : 0));
    const end = new Date(from.getTime() + (i + 1) * sliceMs);
    parts.push(await fetchRecentWindow(login, tok, start, end, RECENT_WINDOW_SPLITS));
  }
  return { ...user, recent: combineRecent(parts) };
}

function lifetimeQuery(years: number[], currentYear: number, nowIso: string): string {
  const aliases = years
    .map((y) => {
      const to = y === currentYear ? nowIso : `${y}-12-31T23:59:59Z`;
      return `        y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${to}") { totalCommitContributions totalIssueContributions totalPullRequestContributions totalPullRequestReviewContributions restrictedContributionsCount }`;
    })
    .join("\n");
  return `
    query Lifetime($login: String!) {
      user(login: $login) {
${aliases}
      }
    }`;
}

const emptyYearContrib = (): YearContrib => ({
  totalCommitContributions: 0,
  totalIssueContributions: 0,
  totalPullRequestContributions: 0,
  totalPullRequestReviewContributions: 0,
  restrictedContributionsCount: 0,
});

const addYearContrib = (a: YearContrib, b: YearContrib): YearContrib => ({
  totalCommitContributions: a.totalCommitContributions + b.totalCommitContributions,
  totalIssueContributions: a.totalIssueContributions + b.totalIssueContributions,
  totalPullRequestContributions: a.totalPullRequestContributions + b.totalPullRequestContributions,
  totalPullRequestReviewContributions: a.totalPullRequestReviewContributions + b.totalPullRequestReviewContributions,
  restrictedContributionsCount: a.restrictedContributionsCount + b.restrictedContributionsCount,
});

function yearWindowQuery(fromIso: string, toIso: string): string {
  return `
    query YearWindow($login: String!) {
      user(login: $login) {
        y: contributionsCollection(from: "${fromIso}", to: "${toIso}") {
          totalCommitContributions
          totalIssueContributions
          totalPullRequestContributions
          totalPullRequestReviewContributions
          restrictedContributionsCount
        }
      }
    }`;
}

// A calendar year GitHub drops from the aliased batch is rebuilt from four
// sequential quarter windows; a quarter that still trips the resource budget
// is halved once more before it is zeroed. Never omit a heavy year silently:
// a missing year silently understates both the lifetime total and the
// seasons-on-the-grid signal.
async function fetchYearWindow(
  login: string,
  tok: PoolToken,
  year: number,
  currentYear: number,
  nowIso: string,
): Promise<YearBreakdown> {
  const startMs = Date.UTC(year, 0, 1);
  const endMs = Math.max(
    startMs,
    Date.parse(year === currentYear ? nowIso : `${year}-12-31T23:59:59Z`),
  );
  const spanMs = endMs - startMs;

  const fetchSlice = async (
    from: Date,
    to: Date,
    splitsLeft: number,
  ): Promise<YearContrib> => {
    try {
      const { user } = await gql<{ y: YearContrib | null }>(
        yearWindowQuery(from.toISOString(), to.toISOString()),
        login,
        tok,
        0,
      );
      return user?.y ?? emptyYearContrib();
    } catch (e) {
      const err = e as GithubError;
      if (err.type !== "resource" && !err.fallbackable) throw e;
      if (splitsLeft === 0 || to.getTime() - from.getTime() < 2) return emptyYearContrib();
      const midMs = Math.floor((from.getTime() + to.getTime()) / 2);
      const left = await fetchSlice(from, new Date(midMs), splitsLeft - 1);
      const right = await fetchSlice(
        new Date(midMs + 1),
        to,
        splitsLeft - 1,
      );
      return addYearContrib(left, right);
    }
  };

  let total = emptyYearContrib();
  if (spanMs < 4) {
    total = await fetchSlice(new Date(startMs), new Date(endMs), 0);
  } else {
    for (let i = 0; i < 4; i++) {
      const fromMs = startMs + Math.floor((spanMs * i) / 4) + (i ? 1 : 0);
      const toMs = startMs + Math.floor((spanMs * (i + 1)) / 4);
      if (fromMs > toMs) continue;
      total = addYearContrib(total, await fetchSlice(new Date(fromMs), new Date(toMs), 1));
    }
  }
  return {
    year,
    commits: total.totalCommitContributions,
    prs: total.totalPullRequestContributions,
    reviews: total.totalPullRequestReviewContributions,
    issues: total.totalIssueContributions,
    restricted: total.restrictedContributionsCount,
  };
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export const yearTotal = (y: YearBreakdown) =>
  y.commits + y.prs + y.reviews + y.issues + y.restricted;

// Every year's contribution breakdown — the substrate for the lifetime total.
// Each batch is best-effort: a year that fails after its retry is OMITTED
// (not zeroed), so "quiet year" stays distinguishable from "unknown year".
interface TokenCursor {
  current: PoolToken;
  readonly pool: PoolToken[];
  readonly tried: Set<number>;
  switching: Promise<PoolToken | null> | null;
}

async function advanceToken(cursor: TokenCursor, failedIdx: number): Promise<boolean> {
  cursor.tried.add(failedIdx);
  if (cursor.current.idx !== failedIdx) return true;
  if (!cursor.switching) {
    cursor.switching = (async () => {
      if (cursor.pool.length <= cursor.tried.size) return null;
      const fallback = await pickFailover(cursor.tried, cursor.pool);
      if (fallback) {
        cursor.tried.add(fallback.idx);
        cursor.current = fallback;
      }
      return fallback;
    })().finally(() => {
      cursor.switching = null;
    });
  }
  const next = await cursor.switching;
  return next !== null || cursor.current.idx !== failedIdx;
}

async function withRateLimitFailover<T>(
  cursor: TokenCursor,
  run: (t: PoolToken) => Promise<T>,
): Promise<T> {
  while (true) {
    const active = cursor.current;
    try {
      return await run(active);
    } catch (e) {
      if ((e as GithubError).type !== "ratelimit") throw e;
      if (!(await advanceToken(cursor, active.idx))) throw e;
    }
  }
}

async function fetchYears(
  login: string,
  cursor: TokenCursor,
  createdYear: number,
  currentYear: number,
  nowIso: string,
): Promise<YearBreakdown[]> {
  const wanted: number[] = [];
  for (let y = Math.max(createdYear, GITHUB_EPOCH_YEAR); y <= currentYear; y++) wanted.push(y);

  const yearRows = async (batch: number[]): Promise<YearBreakdown[]> => {
    const { user } = await withRateLimitFailover(cursor, (t) =>
      gql<Record<string, YearContrib | null>>(
        lifetimeQuery(batch, currentYear, nowIso),
        login,
        t,
        0, // the year-by-year fallback below is safer than a blind retry
      ),
    );
    if (!user) return [];
    const rows: YearBreakdown[] = [];
    for (const y of batch) {
      const c = user[`y${y}`];
      if (c) {
        rows.push({
          year: y,
          commits: c.totalCommitContributions,
          prs: c.totalPullRequestContributions,
          reviews: c.totalPullRequestReviewContributions,
          issues: c.totalIssueContributions,
          restricted: c.restrictedContributionsCount,
        });
      } else {
        // GitHub drops over-budget years from the aliased batch — and may
        // drop the single-year retry too. Rebuild from windows rather than
        // shipping a card that quietly pretends the year never happened.
        rows.push(
          await withRateLimitFailover(cursor, (t) =>
            fetchYearWindow(login, t, y, currentYear, nowIso),
          ),
        );
      }
    }
    return rows;
  };

  const rows = await Promise.all(
    chunk(wanted, LIFETIME_BATCH).map(async (batch) => {
      try {
        return await yearRows(batch);
      } catch (e) {
        const err = e as GithubError;
        // Only resource/transient batch failures warrant single-year and
        // windowed fallback — never amplify rate-limit or auth errors.
        if (err.type !== "resource" && !err.fallbackable) throw e;
        // Aliased years pool their resource cost, so one hyperactive year
        // sinks its whole batch — retry each year alone and rebuild only
        // the truly over-budget ones from windows.
        const singles: YearBreakdown[] = [];
        for (const y of batch) {
          try {
            singles.push(...(await yearRows([y])));
          } catch (singleErr) {
            const se = singleErr as GithubError;
            if (se.type !== "resource" && !se.fallbackable) throw singleErr;
            singles.push(
              await withRateLimitFailover(cursor, (t) =>
                fetchYearWindow(login, t, y, currentYear, nowIso),
              ),
            );
          }
        }
        return singles;
      }
    }),
  );
  return rows.flat().sort((a, b) => a.year - b.year);
}

export async function fetchProfile(username: string, now = new Date()): Promise<RawPayload> {
  const login = username.trim().replace(/^@/, "");
  if (!VALID.test(login)) return fail("invalid", "That doesn't look like a GitHub username.");

  const pool = tokenPool();
  if (!pool.length) return fail("config", "Server is missing a GitHub token.");

  const initial = pickToken(login, pool) as PoolToken;
  const cursor: TokenCursor = {
    current: initial,
    pool,
    tried: new Set([initial.idx]),
    switching: null,
  };

  const fetchUser = async (t: PoolToken): Promise<UserNode | null> => {
    try {
      const { user } = await gql<UserNode>(profileQuery(), login, t, 0);
      return user;
    } catch (e) {
      const err = e as GithubError;
      // A 5xx or 8s abort on the full-year query is the heavy-profile failure
      // the cheap basics + windowed rebuild is designed to answer.
      if (err.type !== "resource" && !err.fallbackable) throw e;
      return fetchProfileWindowed(login, t, now);
    }
  };

  const user = await withRateLimitFailover(cursor, fetchUser);
  if (!user) return fail("notfound", "No GitHub user by that name.");

  const createdYear = new Date(user.createdAt).getUTCFullYear();
  const years = await fetchYears(
    login,
    cursor,
    createdYear,
    now.getUTCFullYear(),
    now.toISOString(),
  );

  return normalize(user, years);
}

function normalize(user: UserNode, years: YearBreakdown[]): RawPayload {
  const lifetimeContributions = years.reduce((s, y) => s + yearTotal(y), 0);
  const repos: RawRepo[] = user.repositories.nodes.map((n) => ({
    stars: n.stargazerCount ?? 0,
    language: n.primaryLanguage?.name ?? null,
    createdAt: n.createdAt,
    pushedAt: n.pushedAt,
  }));

  // Language diversity is scored over the UNION of the repos a user *owns*
  // and the public repos they've recently *committed to*, deduped by repo.
  const languageByRepo = new Map<string, string | null>();
  for (const n of user.repositories.nodes) {
    languageByRepo.set(n.nameWithOwner, n.primaryLanguage?.name ?? null);
  }
  for (const c of user.recent.commitContributionsByRepository ?? []) {
    const r = c.repository;
    if (r.isFork || r.isPrivate || !r.primaryLanguage) continue;
    if (c.contributions.totalCount < MIN_CONTRIBUTED_LANG_COMMITS) continue;
    if (languageByRepo.has(r.nameWithOwner)) continue;
    languageByRepo.set(r.nameWithOwner, r.primaryLanguage.name);
  }
  const languageRepos: RawRepoLanguage[] = [...languageByRepo.values()].map((language) => ({ language }));

  const recentActiveDays = user.recent.contributionCalendar.weeks.reduce(
    (days, w) => days + w.contributionDays.filter((d) => d.contributionCount > 0).length,
    0,
  );
  const contributionCalendarWeeks = user.recent.contributionCalendar.weeks.map(
    (w) => w.contributionDays.reduce((s, d) => s + d.contributionCount, 0),
  );

  return {
    login: user.login,
    name: user.name,
    avatarUrl: user.avatarUrl,
    location: user.location,
    createdAt: user.createdAt,
    followers: user.followers.totalCount,
    publicRepos: user.repositories.totalCount,
    repos,
    languageRepos,
    recentCommits: user.recent.totalCommitContributions,
    recentPRs: user.recent.totalPullRequestContributions,
    recentReviews: user.recent.totalPullRequestReviewContributions,
    recentIssues: user.recent.totalIssueContributions,
    recentRestricted: user.recent.restrictedContributionsCount,
    recentActiveDays,
    contributionCalendarWeeks,
    lifetimeContributions,
    years,
  };
}
