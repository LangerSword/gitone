"use client";
import { useEffect, useState, useRef } from "react";
import {
  classify,
  rules,
  validHandle,
  type Runner,
  type Collection,
} from "@/lib/grid";
import { DriverLogin, account } from "./DriverLogin";
import { DriverCard26 } from "./DriverCard26";
import { Monoposto } from "./Monoposto";
import {RoutePending} from "./RoutePending";
import Link from "next/link";

const key = "gitone:garage:v1";
const modes = { save: "Garage", enter: "Championship", org: "Org weekend" };
type Mode = keyof typeof modes;
type Board = {
  rows: Runner[];
  dates: { start: string; end: string };
  missing?: number;
  more?: boolean;
};
async function request(mode: Mode, name: string, page = 1) {
  const response = await fetch("/api/grid", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode, name, page }),
  });
  const body = await response.json();
  if (!response.ok) throw Error(body.error);
  return body;
}
function garage(): Collection[] {
  return JSON.parse(localStorage.getItem(key) || "[]");
}
async function save(name: string) {
  const data: Collection & { synced?: boolean } = await request("save", name);
  if (data.synced) {
    const res = await fetch("/api/driver", { cache: "no-store" });
    if (!res.ok) throw Error("Could not sync garage");
    return (await res.json()).saved;
  }
  const next = [
    data,
    ...garage().filter((c) => c.card.login !== data.card.login),
  ];
  localStorage.setItem(key, JSON.stringify(next));
  return next;
}
export function SaveDriver({ login }: { login: string }) {
  const [status, setStatus] = useState("Save to garage");
  return (
    <div className="save-driver">
      <button
        disabled={status === "Saving…"}
        onClick={async () => {
          setStatus("Saving…");
          try {
            await save(login);
            setStatus("Saved ✓");
          } catch {
            setStatus("Retry save");
          }
        }}
      >
        {status}
      </button>
      <Link href="/grid/garage">Open garage ↗</Link>
    </div>
  );
}
function RecordBook({ login }: { login: string }) {
  const [results, set] = useState<{ start: string; score: number }[]>([]);
  useEffect(() => {
    let active = true;
    fetch("/api/grid?driver=" + encodeURIComponent(login))
      .then((r) => r.json())
      .then((d) => {
        if (active) set(d.records ?? []);
      })
      .catch(() => {
        if (active) set([]);
      });
    return () => {
      active = false;
    };
  }, [login]);
  return (
    <details className="record-book">
      <summary>
        Championship record · {results.length}{" "}
        {results.length === 1 ? "round" : "rounds"}
      </summary>
      {results.length ? (
        results.map((r) => (
          <p key={r.start}>
            Week of {r.start} · {r.score}/70 points
          </p>
        ))
      ) : (
        <p>Enter a weekly race to record a result.</p>
      )}
    </details>
  );
}
function Garage({
  items,
  update,
}: {
  items: Collection[];
  update: (items: Collection[]) => void;
}) {
  const [choice, choose] = useState<Record<string, string>>({});
  if (!items.length)
    return (
      <p>Save a GitHub profile to start its rating history on this browser.</p>
    );
  return (
    <div>
      {items.map(({ card, history }) => {
        const editions = Array.from(new Set(history.flatMap((h) => h.earned)));
        const active = choice[card.login] ?? editions[0] ?? "";
        const earned = history.find((h) => h.earned.includes(active));
        return (
          <article className="parked" key={card.login}>
            <div className="collector" data-finish={active}>
              <DriverCard26 card={card} edition={earned ? active : undefined} />
              {earned && (
                <div className="seal">
                  {active} · {earned.date}
                </div>
              )}
            </div>
            <div>
              <Link className="driver-name" href={"/" + card.login}>
                @{card.login} ↗
              <RoutePending login={card.login}/></Link>
              <h2>
                {card.rtg} <small>RTG</small>
              </h2>
              <div className="variants">
                {["", ...editions].map((e) => (
                  <button
                    key={e}
                    aria-pressed={e === active}
                    onClick={() => choose({ ...choice, [card.login]: e })}
                  >
                    {e || "Standard"}
                  </button>
                ))}
              </div>
              <p>
                {rules[active] ||
                  (editions.length
                    ? "Choose a finish to see its requirements."
                    : "Unlock Endurance with 12 active weeks, Pit Crew with 100 reviews in a year or Millennium with 1,000 commits in a year.")}
              </p>
              <RecordBook login={card.login} />
              <h3>Rating history</h3>
              <div className="logbook">
                {history
                  .slice()
                  .reverse()
                  .map((h) => (
                    <div key={h.date}>
                      <span>{h.date}</span>
                      <i style={{ width: h.rating + "%" }} />
                      <b>{h.rating}</b>
                      <span>Form {h.form}</span>
                    </div>
                  ))}
              </div>
              {history.length === 1 && (
                <p>
                  First snapshot saved. Save again on another day to compare.
                </p>
              )}
              <div className="garage-tools">
                <Link href={`/grid/weekly?driver=${card.login}`}>
                  Enter weekly race ↗
                </Link>
                <button
                  onClick={async () => {
                    const auth = await fetch("/api/driver", {
                      cache: "no-store",
                    });
                    if (!auth.ok) return;
                    if ((await auth.json()).user) {
                      await account("remove", { name: card.login });
                      update(items.filter((i) => i.card.login !== card.login));
                      return;
                    }
                    const next = garage().filter(
                      (c) => c.card.login !== card.login,
                    );
                    localStorage.setItem(key, JSON.stringify(next));
                    update(next);
                  }}
                >
                  Remove
                </button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
function RaceMap({ rows }: { rows: ReturnType<typeof classify> }) {
  const loop =
    "M28 68L86 30H402Q430 30 444 48L506 124Q522 153 475 153H342L275 110L226 150L166 119L125 158L32 106Q10 85 28 68Z";
  return (
    <div className="week-map">
      <svg
        viewBox="0 0 540 186"
        role="img"
        aria-label="Top three drivers by points earned so far"
      >
        <defs>
          <pattern
            id="trackgrass"
            width="16"
            height="16"
            patternUnits="userSpaceOnUse"
          >
            <path d="M0 16L16 0" stroke="#ffffff07" strokeWidth="7" />
          </pattern>
        </defs>
        <rect width="540" height="186" fill="url(#trackgrass)" />
        <path d={loop} fill="none" stroke="#07090c" strokeWidth="32" />
        <path
          d="M115 9H347M120 14H346M385 172H469M387 178H463"
          stroke="#c2b699"
          strokeDasharray="3 2"
          strokeWidth="3"
          opacity=".55"
        />
        <path
          d="M134 20H340L368 34"
          fill="none"
          stroke="#c1c3cc"
          opacity=".68"
        />
        <path
          d="M42 42l18 26M36 46l18 26"
          stroke="#eee"
          strokeWidth="4"
          strokeDasharray="4 4"
        />
        <path
          d="M28 68L86 30H402Q430 30 444 48L506 124Q522 153 475 153H342L275 110L226 150L166 119L125 158L32 106Q10 85 28 68Z"
          fill="none"
          stroke="#c4bba844"
          strokeWidth="16"
        />
        {rows.slice(0, 3).map((r, i) => (
          <path
            key={r.login}
            d="M28 68L86 30H402Q430 30 444 48L506 124Q522 153 475 153H342L275 110L226 150L166 119L125 158L32 106Q10 85 28 68Z"
            fill="none"
            pathLength="70"
            strokeDasharray={`${r.score} 70`}
            stroke={["#efd1a1", "#96d7ed", "#e48c72"][i]}
            strokeWidth="3"
            transform={`translate(0 ${i * 5 - 5})`}
          />
        ))}
        {rows.slice(0, 3).map((r, i) => (
          <g
            className="track-car"
            key={r.login}
            style={{
              offsetPath: `path('${loop}')`,
              offsetDistance: `${(100 * r.score) / 70}%`,
              offsetAnchor: "0px 0px",
            }}
          >
            <g transform={`translate(0 ${(i - 1) * 8})`}>
              <path
                d="M-8-3H2L10 0L2 3H-8Z"
                fill={["#efd1a1", "#96d7ed", "#e48c72"][i]}
              />
              <path d="M-6-5v10M5-5v10" stroke="#080808" strokeWidth="3" />
              <path d="M-9-3v6" stroke="#fc5748" strokeWidth="2" />
            </g>
          </g>
        ))}
        <text
          x="256"
          y="78"
          fill="#ece3d3"
          textAnchor="middle"
          fontSize="17"
          fontWeight="bold"
          fontStyle="italic"
        >
          GITONE
        </text>
      </svg>
      <div>
        <small>Front three · 70 pts per lap</small>
        {rows.slice(0, 3).map((r, i) => (
          <b
            style={{ color: ["#efd1a1", "#96d7ed", "#e48c72"][i] }}
            key={r.login}
          >
            @{r.login} · {r.score}
          </b>
        ))}
      </div>
    </div>
  );
}
function Standings({ board }: { board: Board }) {
  const [day, setDay] = useState(7);
  const [run, setRun] = useState(false);
  useEffect(() => {
    if (!run) return;
    const t = setTimeout(() => {
      if (day === 7) setRun(false);
      else setDay(day + 1);
    }, 850);
    return () => clearTimeout(t);
  }, [day, run]);
  const rows = classify(
    board.rows.map((r) => ({ ...r, days: r.days.slice(0, day) })),
  );
  return (
    <section className="standings">
      <div className="race-date">
        <b>
          {board.dates.start} — {board.dates.end} UTC
        </b>
        <span>{rows.length} drivers</span>
      </div>
      {rows.some((r) => r.impact?.limited) && (
        <p>
          Partial impact data: over 1,000 PRs or reviews
          for some drivers.
        </p>
      )}
      {!!board.missing && (
        <p>{board.missing} profiles unavailable · partial classification</p>
      )}
      {!rows.length ? (
        <p>No entries for this round.</p>
      ) : (
        <>
          <div className="race-controls">
            <button
              onClick={() => {
                if (!run && day === 7) setDay(1);
                setRun(!run);
              }}
            >
              {run ? "Pause" : "Replay"}
            </button>
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) => (
              <button
                key={d}
                aria-pressed={i + 1 === day}
                onClick={() => {
                  setRun(false);
                  setDay(i + 1);
                }}
              >
                {d}
              </button>
            ))}
          </div>
          <RaceMap rows={rows} />
          <div className="race-field" style={{ height: rows.length * 70 }}>
            {rows.map((r, i) => (
              <Link
                prefetch={false}
                className="timing-row"
                key={r.login}
                href={"/" + r.login}
                style={{ transform: `translateY(${i * 70}px)` }}
              >
                <strong>{String(r.rank).padStart(2, "0")}</strong>
                <span>
                  @{r.login}
                  {r.impact && (
                    <small className="receipts">
                      {r.impact.merged.slice(0, day).reduce((a, b) => a + b, 0)}{" "}
                      merged ·{" "}
                      {r.impact.reviewed
                        .slice(0, day)
                        .reduce((a, b) => a + b, 0)}{" "}
                      reviewed
                    </small>
                  )}
                </span>
                <div className="tarmac">
                  <div
                    style={{
                      transform: `translateX(${(100 * r.score) / 70}%)`,
                    }}
                  >
                    <Monoposto
                      paint={r.rank === 1 ? "#e9c995" : "#a0b9cc"}
                      number={r.rank}
                    />
                  </div>
                </div>
                <b>{r.score}</b>
              <RoutePending login={r.login}/></Link>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
export function Paddock({ mode }: { mode: Mode }) {
  const [items, update] = useState<Collection[]>([]);
  const [name, setName] = useState("");
  const [board, setBoard] = useState<Board>();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [ago, week] = useState(0);
  const [org, setOrg] = useState("");
  const [copied, copy] = useState(false);
  const task = useRef(0);
  function stop() {
    task.current += 1;
  }
  async function loadRound(offset: number) {
    const id = ++task.current;
    setBusy("Loading standings");
    setError("");
    try {
      const res = await fetch(`/api/grid?ago=${offset}`, { cache: "no-store" });
      if (!res.ok) throw Error("Standings unavailable");
      const data = await res.json();
      if (id === task.current) {
        setBoard(data);
        week(offset);
      }
    } catch {
      if (id === task.current) setError("Could not load standings");
    } finally {
      if (id === task.current) setBusy("");
    }
  }
  useEffect(() => {
    if (mode !== "enter" || busy || ago !== 0) return;
    const refresh = setInterval(async () => {
      if (document.hidden) return;
      const id = task.current;
      try {
        const res = await fetch("/api/grid", { cache: "no-store" });
        if (!res.ok) throw Error();
        const data = await res.json();
        if (id === task.current) setBoard(data);
      } catch {
        if (id === task.current)
          setError("Refresh failed · showing last standings");
      }
    }, 60000);
    return () => clearInterval(refresh);
  }, [mode, busy, ago]);
  async function race(input: string) {
    const id = ++task.current;
    setError("");
    setBusy("Reading public roster");
    setBoard(undefined);
    setOrg(input);
    copy(false);
    const seen = new Map<string, Runner>();
    let missing = 0;
    try {
      for (let page = 1; id === task.current; page++) {
        const data: Board = await request("org", input, page);
        if (id !== task.current) return;
        for (const row of data.rows) seen.set(row.login, row);
        missing += data.missing || 0;
        setBoard({ ...data, rows: [...seen.values()], missing });
        if (!data.more) break;
        setBusy(`${seen.size} drivers loaded · reading next group`);
      }
    } catch (e) {
      if (id === task.current)
        setError((e as Error).message + " · incomplete roster");
    } finally {
      if (id === task.current) setBusy("");
    }
  }
  useEffect(() => {
    const sp = new URLSearchParams(location.search);
    const input = sp.get("org") || "";
    const t = setTimeout(() => {
      try {
        if (mode === "enter") {
          setName(sp.get("driver") || "");
          void loadRound(0);
        }
        if (mode === "org" && validHandle(input)) {
          setName(input);
          void race(input);
        }
      } catch {
        setError("Browser storage unavailable");
      }
    }, 0);
    return () => {
      clearTimeout(t);
      stop();
    };
  }, [mode]);
  return (
    <div className="club">
      <nav>
        {(Object.keys(modes) as Mode[]).map((m) => (
          <Link
            aria-current={mode === m ? "page" : undefined}
            key={m}
            href={
              "/grid/" + { save: "garage", enter: "weekly", org: "weekend" }[m]
            }
          >
            {modes[m]}
          </Link>
        ))}
      </nav>
      <div className="race-entry">
        <h1 className="display">{modes[mode]}</h1>
        {mode === "save" && <DriverLogin sync={update} />}
        <p>
          {mode === "save"
            ? "One rating snapshot per UTC day, starting when you save. Guest saves stay on this browser. Signed-in saves sync across devices."
            : mode === "org"
              ? "Race every public member of a GitHub organization on their profile activity, not just work in that organization."
              : "Race on last week’s GitHub activity. New round every Monday at 00:00 UTC."}
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const input = name.trim().replace(/^@/, "");
            if (!validHandle(input) || busy) return;
            setError("");
            if (mode === "org") {
              window.history.replaceState(null, "", "?org=" + input);
              return race(input);
            }
            setBusy("Reading GitHub");
            try {
              if (mode === "save") update(await save(input));
              else {
                setBoard(await request("enter", input));
                week(0);
              }
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy("");
            }
          }}
        >
          <input
            aria-label={mode === "org" ? "Organization" : "GitHub username"}
            placeholder={
              mode === "org" ? "GitHub organization" : "GitHub username"
            }
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
          />
          <button
            disabled={!!busy || !validHandle(name.trim().replace(/^@/, ""))}
          >
            {mode === "save"
              ? "Save driver"
              : mode === "org"
                ? "Start race"
                : "Enter grid"}
          </button>
        </form>
        {mode !== "save" && (
          <details className="points-guide">
            <summary>How the 70 points work</summary>
            <p>
              Each day: 1 point per contribution (up to 3), 4 for an external
              public PR opened and merged during the round, and 3 for reviewing
              another author’s public PR. Each PR counts once for reviews. Tied
              scores share a place.
            </p>
          </details>
        )}
        {mode === "enter" && (
          <div className="garage-tools">
            <button
              disabled={!!busy || ago === 52}
              onClick={() => loadRound(ago + 1)}
            >
              ← Previous week
            </button>
            <button
              disabled={!!busy || !ago}
              onClick={() => loadRound(ago - 1)}
            >
              Next week →
            </button>
          </div>
        )}
        {mode === "org" && org && (
          <div className="garage-tools">
            <b>@{org}</b>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(location.href);
                  copy(true);
                } catch {
                  setError("Copy the address from your browser");
                }
              }}
            >
              {copied ? "Link copied" : "Copy race link"}
            </button>
          </div>
        )}
        {busy && (
          <p role="status">
            {busy}…{" "}
            {mode === "org" && (
              <button
                onClick={() => {
                  stop();
                  setBusy("");
                  setError("Stopped · partial roster");
                }}
              >
                Stop
              </button>
            )}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      {mode === "save" ? (
        <Garage items={items} update={update} />
      ) : (
        board && <Standings key={org + board.dates.start} board={board} />
      )}
    </div>
  );
}
