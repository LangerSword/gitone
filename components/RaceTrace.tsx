"use client";
import { Monoposto } from "./Monoposto";

import type { Duel } from "@/lib/duel";
import { STAT_NAMES, STAT_LABELS } from "@/lib/racing/constants";

export function RaceTrace({
  duel,
  shown,
  settled,
  seek,
}: {
  duel: Duel;
  shown: number;
  settled: boolean;
  seek: (n: number) => void;
}) {
  const { rows, challenger, opponent } = duel;
  const n = shown;
  const row = rows[n - 1];
  const points = [{ a: 0, b: 0 }];
  for (const r of rows.slice(0, n)) {
    const last = points[points.length - 1];
    points.push({
      a: last.a + Number(r.winner === "challenger"),
      b: last.b + Number(r.winner === "opponent"),
    });
  }
  const end = points[n];
  const prev = points[n - 1];
  const leader = end.a > end.b ? challenger : opponent;
  const gap = Math.abs(end.a - end.b);
  const note = !row
    ? "Waiting for the first sector"
    : gap === 0
      ? "Level on sectors"
      : `@${leader.login} ${prev.a === prev.b ? "takes the lead" : "leads"} by ${gap}`;
  return (
    <section className="race-trace" aria-label="Sector replay">
      <div className="race-key">
        <span>@{challenger.login}</span>
        <span>@{opponent.login}</span>
      </div>
      <div
        className="straights"
        role="img"
        aria-label={`Sectors won: ${challenger.login}: ${end.a}, ${opponent.login}: ${end.b}`}
      >
        {[challenger, opponent].map((card, i) => (
          <div className="runway" key={i}>
            <div
              style={{
                transform: `translateX(${((i ? end.b : end.a) * 100) / 6}%)`,
              }}
            >
              <Monoposto
                number={card.number}
                paint={i ? "#78d8ff" : "#ff816d"}
              />
            </div>
          </div>
        ))}
      </div>
      <svg
        viewBox="0 0 360 96"
        preserveAspectRatio="none"
        role="img"
        aria-label={`Cumulative sectors won: ${end.a} to ${end.b}`}
      >
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <path
            key={i}
            d={`M${18 + i * 54} 6V90 M18 ${90 - i * 14}H342`}
            stroke="#ffffff18"
          />
        ))}
        {(["a", "b"] as const).map((k, i) => (
          <g key={k} color={i ? "var(--ice)" : "var(--heat)"}>
            <polyline
              fill="none"
              stroke="currentColor"
              strokeWidth={i ? 2 : 4}
              points={points
                .map((p, j) => `${18 + j * 54},${90 - p[k] * 14}`)
                .join(" ")}
            />
            <circle
              cx={18 + n * 54}
              cy={90 - end[k] * 14}
              r={i ? 3 : 5}
              fill="currentColor"
            />
          </g>
        ))}
      </svg>
      <div className="race-steps">
        {rows.map((r, i) => (
          <button
            key={r.key}
            disabled={!settled}
            aria-label={`Review ${STAT_NAMES[r.key]}`}
            aria-pressed={i + 1 === n}
            onClick={() => seek(i + 1)}
          >
            {STAT_LABELS[r.key]}
          </button>
        ))}
      </div>
      <div className="race-note" aria-live="polite">
        <strong>
          {row
            ? `${STAT_NAMES[row.key]} · ${row.challenger} – ${row.opponent}`
            : "Lights out"}
        </strong>
        <span>{note}</span>
      </div>
    </section>
  );
}
