"use client";

import { useState } from "react";
import { StatRadar } from "./StatRadar";
import { MetricBar, Section } from "./dossier";
import { STATS, STAT_LABELS, STAT_NAMES, STAT_COPY } from "@/lib/racing/constants";
import { activity } from "@/lib/activity";
import type { Card } from "@/lib/racing/types";

const TABS = ["RATINGS", "TELEMETRY", "CAR", "SIGNALS"] as const;
type Tab = (typeof TABS)[number];

const CAR_TIPS: Record<string, string> = {
  COR: "Cornering: the range of languages in the repos you work across.",
  TOP: "Top speed: the stars on your single biggest repo.",
  AERO: "Downforce: all the stars your repos have earned.",
  REL: "Reliability: the number of seasons you've kept racing.",
};

function LapChart({ card }: { card: Card }) {
  const weeks = card.recent_calendar ?? [];
  const [selected, select] = useState<number | null>(null);
  if (!weeks.length) return <p>Weekly contributions unavailable.</p>;
  const {peak, total, active, change} = activity(weeks);
  const i = Math.min(selected ?? weeks.length - 1, weeks.length - 1);
  return <div className="weekly mono">
    <div className="flex justify-between">
      <span>Contributions<b>{total.toLocaleString('en-US')}</b></span>
      <span>Active weeks<b>{active}/{weeks.length}</b></span>
      <span>Peak week<b>{peak}</b></span>
    </div>
    <div className="relative my-3 flex h-24 items-end gap-px border-b border-white/30">
      {weeks.map((v,j) => <span key={j} className="flex-1" style={{height:`${100*v/(peak || 1)}%`,background:j===i?'var(--ink)':v===peak?'#c999ff':card.constructor.color}}/>)}
      <i aria-hidden style={{left:`${(i+.5)*100/weeks.length}%`}} className="absolute inset-y-0 border-l border-white/80"/>
      <input type="range" aria-label="Explore weekly contributions" aria-valuetext={`Week ${i+1}: ${weeks[i]} contributions`} min={0} max={weeks.length-1} value={i} onChange={e=>select(Number(e.target.value))} className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"/>
    </div>
    <div className="flex justify-between"><span>Week {i+1} of {weeks.length}</span><strong>{weeks[i]} contributions</strong></div>
    {change !== null && <p className="mt-3">Last 4 full weeks: {change>0?'+':''}{change} contributions vs. previous 4</p>}
  </div>;
}

// One panel, four tabs. Every readout is one click away, so the whole
// dossier fits a laptop viewport instead of demanding a long scroll.
export function ReportTabs({ card, accent }: { card: Card; accent: string }) {
  const [tab, setTab] = useState<Tab>("RATINGS");

  return (
    <Section
      title="DRIVER DATA"
      accent={accent}
      aside={<span className="mono text-[11px] tracking-[0.12em]" style={{ color: "var(--faint)" }}>GITHUB</span>}
    >
      <div className="mb-4 flex border-b" style={{ borderColor: "var(--line)" }} role="tablist">
        {TABS.map((t) => {
          const active = tab === t;
          return (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t)}
              className="mono relative flex-1 cursor-pointer py-2 text-[11.5px] font-bold tracking-[0.1em] transition-colors hover:text-[var(--dim)]"
              style={{ color: active ? "var(--ink)" : "var(--faint)" }}
            >
              {t}
              {active && <span aria-hidden className="absolute inset-x-0 -bottom-px h-[2px]" style={{ background: accent }} />}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" style={{ animation: "row-in .3s ease-out both" }}>
        {tab === "RATINGS" && (
          <>
            <div className="mb-4 flex justify-center">
              <StatRadar card={card} size={260} />
            </div>
            <div className="flex flex-col gap-[12px]">
              {STATS.map((k, i) => (
                <MetricBar
                  key={k}
                  label={`${STAT_LABELS[k]} · ${STAT_NAMES[k]}`}
                  value={card.stats[k]}
                  score={card.stats[k]}
                  accent={accent}
                  tip={STAT_COPY[k].what}
                  index={i}
                />
              ))}
            </div>
          </>
        )}

        {tab === "TELEMETRY" && (
          <>
            <p className="mono mb-3 text-[11px] tracking-[0.1em]" style={{ color: "var(--dim)" }}>
              WEEKLY CONTRIBUTIONS · DRAG TO EXPLORE
            </p>
            <LapChart card={card} />
          </>
        )}

        {tab === "CAR" && (
          <>
            <div className="mb-3 flex items-baseline justify-between">
              <span className="text-[13.5px]" style={{ color: "var(--dim)" }}>
                {card.constructor.name}
              </span>
              <span className="mono text-[15px] font-bold" style={{ color: accent }}>
                CHASSIS {card.car.rating}
              </span>
            </div>
            <div className="flex flex-col gap-[12px]">
              {(["cor", "top", "aero", "rel"] as const).map((k, i) => (
                <MetricBar
                  key={k}
                  label={k.toUpperCase()}
                  value={card.car[k]}
                  score={card.car[k]}
                  accent={card.constructor.color}
                  tip={CAR_TIPS[k.toUpperCase()]}
                  index={i}
                />
              ))}
            </div>
          </>
        )}

        {tab === "SIGNALS" && (
          <div className="flex flex-col gap-[12px]">
            {card.report.metrics.map((m, i) => (
              <MetricBar
                key={m.label}
                label={m.label}
                value={m.value}
                score={m.score}
                accent={accent}
                unit={m.unit}
                index={i}
              />
            ))}
          </div>
        )}
      </div>
    </Section>
  );
}
