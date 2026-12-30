"use client";
import { useState } from "react";
import type { Card, YearBreakdown } from "@/lib/racing/types";
import { STATS, STAT_NAMES } from "@/lib/racing/constants";
import { ChevronLeft, ChevronRight } from "lucide-react";

const fields = ["commits", "prs", "reviews", "issues", "restricted"] as const;
const labels = ["Commits", "Pull requests", "Reviews", "Issues", "Restricted"];
const total = (row: YearBreakdown) =>
  fields.reduce((sum, k) => sum + row[k], 0);
const fmt = (n: number) => n.toLocaleString("en-US");

export function Seasons({ a, b }: { a: Card; b?: Card }) {
  const [pick, setPick] = useState<number>();
  const [metric, setMetric] = useState(-1);
  const drivers = b ? [a, b] : [a];
  const years = [
    ...new Set(drivers.flatMap((d) => d.years?.map((r) => r.year) ?? [])),
  ].sort((x, y) => x - y);
  if (!years.length) return <p>Season history unavailable.</p>;
  const year = pick ?? years[years.length - 1];
  const at = years.indexOf(year);
  const value = (r: YearBreakdown) =>
    metric < 0 ? total(r) : r[fields[metric]];
  const max = Math.max(1, ...drivers.flatMap((d) => d.years?.map(value) ?? []));
  const first = a.years?.find((r) => r.year === year);
  const second = b?.years?.find((r) => r.year === year);
  const peak = !a.years?.length
    ? undefined
    : a.years.reduce((best, r) => (value(r) > value(best) ? r : best));
  const unit = metric < 0 ? "contributions" : labels[metric].toLowerCase();
  const diff = first && second ? value(first) - value(second) : null;
  const insight = b
    ? diff === null
      ? "Only one profile has data for this year."
      : diff === 0
        ? "Both profiles recorded the same count."
        : `@${diff > 0 ? a.login : b.login} leads by ${fmt(Math.abs(diff))} ${unit}.`
    : peak && value(peak) > 0
      ? `Highest ${unit} count: ${fmt(value(peak))} in ${peak.year}.`
      : "No activity recorded for this metric.";
  return (
    <section className="seasons" aria-label="GitHub activity by year">
      <div className="season-title">
        <h2>Season history</h2>
        <select
          aria-label="History metric"
          value={metric}
          onChange={(e) => setMetric(Number(e.target.value))}
        >
          {["All activity", ...labels].map((name, i) => (
            <option key={name} value={i - 1}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <div className="season-read" aria-live="polite">
        <button
          disabled={at === 0}
          aria-label="Previous season"
          onClick={() => setPick(years[at - 1])}
        >
          <ChevronLeft />
        </button>
        <strong>{year}</strong>
        <button
          disabled={at === years.length - 1}
          aria-label="Next season"
          onClick={() => setPick(years[at + 1])}
        >
          <ChevronRight />
        </button>
        {drivers.map((d) => {
          const row = d.years?.find((r) => r.year === year);
          return (
            <span key={d.login}>
              <small>@{d.login}</small>
              {row ? fmt(value(row)) : "N/A"}
            </span>
          );
        })}
      </div>
      <div className="season-plot">
        {years.map((y) => (
          <button
            key={y}
            ref={(el) => {
              if (el && y === year && el.parentElement) {
                const plot = el.parentElement;
                plot.scrollLeft =
                  el.offsetLeft - (plot.clientWidth - el.clientWidth) / 2;
              }
            }}
            aria-label={`Season ${y}`}
            aria-pressed={y === year}
            onClick={() => setPick(y)}
          >
            {drivers.map((d) => {
              const row = d.years?.find((r) => r.year === y);
              return row ? (
                <i
                  key={d.login}
                  title={`@${d.login} · ${y}: ${fmt(value(row))}`}
                  style={{ height: `${(value(row) * 100) / max}%` }}
                />
              ) : (
                <i className="missing" key={d.login} />
              );
            })}
            <small>{String(y).slice(-2)}</small>
          </button>
        ))}
      </div>
      <div className="season-numbers">
        {fields.map((k, i) => (
          <div key={k}>
            <small>{labels[i]}</small>
            {drivers.map((d) => {
              const row = d.years?.find((r) => r.year === year);
              return <b key={d.login}>{row ? fmt(row[k]) : "—"}</b>;
            })}
          </div>
        ))}
      </div>
      <p aria-live="polite">
        {insight}{" "}
        {new Date().getUTCFullYear() === year ? `${year} is year to date.` : ""}
      </p>
    </section>
  );
}

export function FormGuide({ card }: { card: Card }) {
  return (
    <section className="formguide">
      <h2>Race form</h2>
      <p>Duels use recent form. The card also reflects career history.</p>
      <div>
        <small>Sector</small>
        <small>Card</small>
        <small>Form</small>
      </div>
      {STATS.map((k) => (
        <div key={k}>
          <span>{STAT_NAMES[k]}</span>
          <b>{card.stats[k]}</b>
          <b>{card.formStats[k]}</b>
          <i style={{ width: `${card.formStats[k]}%` }} />
        </div>
      ))}
    </section>
  );
}
