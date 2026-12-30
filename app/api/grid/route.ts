import { identity, localRequest } from "@/lib/identity";
import { collaboration } from "@/lib/impact";
import {
  round,
  validHandle,
  classify,
  preview,
  editions,
  type Runner,
  type Snapshot,
} from "@/lib/grid";
import {
  getSession,
  putSession,
  history,
  writeRow,
  readRows,
} from "@/lib/grid-store";
import { scoutCard } from "@/lib/scout";
import { pickToken } from "@/lib/github/tokens";
export const dynamic = "force-dynamic";
const response = (obj: unknown, status = 200) =>
  Response.json(obj, { status, headers: { "Cache-Control": "no-store" } });
async function fetchWeek(handles: string[], dates: ReturnType<typeof round>) {
  if (!handles.length) return [];
  const token = pickToken(handles[0]);
  if (!token) throw Error("GitHub unavailable");
  const windowArgs = `from:"${dates.start}T00:00:00Z",to:"${dates.end}T23:59:59Z"`;
  const fields = {
    pullRequestContributions:
      "pullRequest{id mergedAt repository{isPrivate owner{login}}}",
    pullRequestReviewContributions:
      "occurredAt pullRequestReview{pullRequest{id author{login} repository{isPrivate}}}",
  };
  const types = Object.keys(fields) as (keyof typeof fields)[];
  function connection(type: keyof typeof fields, after: string | null = null) {
    return `${type}(first:100,after:${JSON.stringify(after)}){pageInfo{hasNextPage endCursor} nodes{${fields[type]}}}`;
  }
  const query = `query {${handles.map((name, i) => `p${i}:user(login:${JSON.stringify(name)}){login contributionsCollection(${windowArgs}){contributionCalendar{weeks{contributionDays{date contributionCount}}} ${types.map((t) => connection(t)).join(" ")}}}`).join(" ")}}`;
  const github = async (query: string) => {
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token.token}`,
        "User-Agent": "GitOne",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query }),
      cache: "no-store",
      signal: AbortSignal.timeout(16000),
    });
    if (!res.ok) throw Error("GitHub query failed");
    const { data } = await res.json();
    if (!data) throw Error("GitHub data unavailable");
    return data;
  };
  const data = await github(query);
  const runners: Runner[] = [];
  for (let i = 0; i < handles.length; i++) {
    const user = data["p" + i];
    if (!user?.contributionsCollection) continue;
    const week = user.contributionsCollection;
    // Advance only unfinished connections. Bound each request and retain the
    // partial flag rather than silently treating an incomplete result as final.
    for (let page = 1; page < 10; page++) {
      const pending = types.filter(
        (t) => week[t].pageInfo.hasNextPage && week[t].pageInfo.endCursor,
      );
      if (!pending.length) break;
      const more = await github(
        `query {user(login:${JSON.stringify(user.login)}){contributionsCollection(${windowArgs}){${pending.map((t) => connection(t, week[t].pageInfo.endCursor)).join(" ")}}}}`,
      );
      for (const type of pending) {
        const next = more.user?.contributionsCollection?.[type];
        if (!next || next.pageInfo.endCursor === week[type].pageInfo.endCursor)
          throw Error("Incomplete contribution page");
        week[type].nodes.push(...next.nodes);
        week[type].pageInfo = next.pageInfo;
      }
    }
    const days = user.contributionsCollection.contributionCalendar.weeks
      .flatMap((w: { contributionDays: unknown[] }) => w.contributionDays)
      .filter(
        (d: { date: string }) => d.date >= dates.start && d.date <= dates.end,
      )
      .map((d: { contributionCount: number }) => d.contributionCount);
    if (days.length === 7 && validHandle(user.login))
      runners.push({
        login: user.login,
        days,
        impact: collaboration(
          user.login,
          dates.start,
          user.contributionsCollection,
        ),
      });
  }
  return runners;
}
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const driver = sp.get("driver");
  if (driver && validHandle(driver)) {
    const records = await readRows<Runner & { start: string }>(
      `results/${driver.toLowerCase()}`,
    );
    return response({
      records: records
        .map((r) => ({ ...r, score: classify([r])[0].score }))
        .sort((a, b) => b.start.localeCompare(a.start)),
    });
  }
  const ago = Number(sp.get("ago"));
  if (!Number.isInteger(ago) || ago < 0 || ago > 52)
    return response({ error: "Unknown round" }, 400);
  const dates = round(Date.now(), ago);
  try {
    return response({
      dates,
      rows: classify(await readRows<Runner>("impact/" + dates.start)),
    });
  } catch {
    return response({ error: "Standings unavailable" }, 503);
  }
}
export async function POST(req: Request) {
  if (
    req.headers.get("sec-fetch-site") === "cross-site" ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return response({ error: "Invalid request" }, 403);
  const { mode, name, page = 1 } = (await req.json().catch(() => null)) ?? {};
  if (
    typeof name !== "string" ||
    !validHandle(name) ||
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 10000
  )
    return response({ error: "Enter a GitHub handle" }, 400);
  const id = name.toLowerCase();
  const dates = round(Date.now());
  try {
    if (mode === "save") {
      const owner = await identity();
      if (owner && !localRequest(req))
        return response({ error: "Check origin" }, 403);
      const c = await scoutCard(id);
      const date = new Date().toISOString().slice(0, 10);
      const row: Snapshot = {
        date,
        rating: c.rtg,
        form: c.formRTG,
        earned: editions(c),
      };
      await writeRow(`garage/${c.login.toLowerCase()}/${date}`, row);
      const item = { card: preview(c), history: await history(c.login) };
      if (owner) {
        const key = `owners/${owner.id}`;
        const old = (await getSession(key)) ?? [];
        await putSession(key, [
          item,
          ...old.filter(
            (o: { card: { login: string } }) => o.card.login !== c.login,
          ),
        ]);
        return response({ ...item, synced: true });
      }
      return response(item);
    }
    if (mode === "enter") {
      const existing = await getSession(`impact/${dates.start}/${id}`);
      if (existing && !existing.impact?.limited) {
        if (!(await getSession(`results/${id}/${dates.start}`)))
          await writeRow(`results/${id}/${dates.start}`, {
            start: dates.start,
            days: existing.days,
            impact: existing.impact,
          });
        return GET(new Request(req.url));
      }
      const [runner] = await fetchWeek([id], dates);
      if (!runner)
        return response(
          { error: "No complete week found for that driver" },
          404,
        );
      await writeRow(
        `impact/${dates.start}/${runner.login.toLowerCase()}`,
        runner,
      );
      await writeRow(`results/${runner.login.toLowerCase()}/${dates.start}`, {
        start: dates.start,
        days: runner.days,
        impact: runner.impact,
      });
      return GET(new Request(req.url));
    }
    if (mode === "org") {
      const key = `team2/${dates.start}/${id}/${page}`;
      const cached = await getSession(key);
      if (cached && !cached.rows.some((r: Runner) => r.impact?.limited))
        return response(cached);
      if (
        page > 1 &&
        !(await getSession(`team2/${dates.start}/${id}/${page - 1}`))?.more
      )
        return response({ error: "Start with the first roster page" }, 400);
      const members = await fetch(
        `https://api.github.com/orgs/${id}/public_members?per_page=20&page=${page}`,
        {
          headers: { "User-Agent": "GitOne" },
          signal: AbortSignal.timeout(10000),
          next: { revalidate: 900 },
        },
      );
      if (!members.ok)
        return response(
          {
            error:
              members.status === 404
                ? "Organization not found"
                : "Public roster unavailable. Try again later.",
          },
          members.status === 404 ? 404 : 503,
        );
      const handles: string[] = (await members.json())
        .map((m: { login: string }) => m.login)
        .filter(validHandle);
      const rows: Runner[] = [];
      for (let i = 0; i < handles.length; i += 5)
        rows.push(...(await fetchWeek(handles.slice(i, i + 5), dates)));
      if (handles.length && !rows.length) throw Error("No results");
      const session = {
        dates,
        rows,
        missing: handles.length - rows.length,
        more: members.headers.get("link")?.includes('rel="next"') ?? false,
      };
      await putSession(key, session);
      return response(session);
    }
    return response({ error: "Unknown action" }, 400);
  } catch (e) {
    console.error("Grid request failed", mode, (e as Error).name);
    return response(
      {
        error:
          "Could not load this profile or its activity. Check the handle and retry.",
      },
      503,
    );
  }
}
