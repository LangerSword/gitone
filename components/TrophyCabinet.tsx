"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./silverware.css";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import { AWARD_META, groupAwards } from "@/lib/awards";
import type { AwardInstance, AwardKey } from "@/lib/racing/types";
import { Tip } from "./dossier";
import { TrophyArt } from "./TrophyArt";

const TINT: Record<AwardKey, string> = {
  wdc: "#e7c463",
  grand_slam: "#b39ddb",
  fastest_lap: "#b36bff",
  ironman: "#d99a5b",
  wcc26: "#5fd39a",
  wdc26: "#7fb2e5",
  pole: "#b36bff",
  hat_trick: "#e7c463",
  podium: "#d99a5b",
  century: "#5fd39a",
  founders_edition: "#f5d67b",
};

function AwardDialog({
  groups,
  initial,
  close,
  driver,
}: {
  groups: ReturnType<typeof groupAwards>;
  initial: AwardKey;
  close: () => void;
  driver?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [index, select] = useState(() =>
    groups.findIndex((g) => g.key === initial),
  );
  const { key, instances } = groups[index];
  const meta = AWARD_META[key];
  function move(direction: number) {
    select((i) => (i + direction + groups.length) % groups.length);
  }
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby="award-title"
      className="silverware"
      onCancel={(event) => {event.stopPropagation();event.preventDefault();close();}}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "ArrowLeft") move(-1);
        if (e.key === "ArrowRight") move(1);
      }}
    >
      <div>
        <header>
          <span>
            {driver ? "@" + driver : "Trophy cabinet"} / {index + 1} of{" "}
            {groups.length}
          </span>
          <button aria-label="Close award" onClick={close}>
            <X size={21} />
          </button>
        </header>
        <article key={key} aria-live="polite">
          <div className="plinth">
            <TrophyArt award={key} size={220} />
          </div>
          <section>
            <small>{meta.metricLabel}</small>
            <h2 id="award-title">{meta.title}</h2>
            <p>{meta.description}</p>
            <ul>
              {instances.map((a, i) => (
                <li key={i}>
                  <b>{a.year ?? "Held"}</b>
                  <span>{a.reason}</span>
                </li>
              ))}
            </ul>
          </section>
        </article>
        {groups.length > 1 && (
          <footer>
            <button aria-label="Previous award" onClick={() => move(-1)}>
              <ChevronLeft size={18} /> Previous
            </button>
            <button aria-label="Next award" onClick={() => move(1)}>
              Next <ChevronRight size={18} />
            </button>
          </footer>
        )}
      </div>
    </dialog>,
    document.body,
  );
}

// The report's trophy cabinet: a shelf of floating metal pieces, each with a
// museum label and a ×N multiplier, opening its details dialog. Empty state is
// honest — no silverware yet.
export function TrophyCabinet({
  awards,
  driver,
}: {
  awards: AwardInstance[];
  driver?: string;
}) {
  const [openKey, setOpenKey] = useState<AwardKey | null>(null);
  const groups = groupAwards(awards);
  const openGroup = groups.find((g) => g.key === openKey);

  return (
    <div>
      {groups.length === 0 ? (
        <p
          className="mono mt-4 text-[12.5px] leading-relaxed"
          style={{ color: "var(--faint)" }}
        >
          No silverware yet. Titles are earned season by season: a standout
          year, a grand slam across all six ratings, purple-sector pace, or an
          ironman career.
        </p>
      ) : (
        <div className="award-grid">
          {groups.map((g) => {
            const tint = TINT[g.key];
            const n = g.instances.length;
            return (
              <Tip
                key={g.key}
                text={AWARD_META[g.key].description}
                align="left"
              >
                <button
                  type="button"
                  onClick={() => setOpenKey(g.key)}
                  aria-label={`${AWARD_META[g.key].title} details`}
                  className="group relative flex flex-col items-center gap-1.5 rounded-[14px] border border-transparent px-3 py-2.5 transition-all duration-200 hover:-translate-y-1 hover:border-[var(--line)] hover:bg-white/[0.03] active:scale-[.98]"
                >
                  <span className="relative flex h-[62px] w-[62px] items-center justify-center">
                    <span
                      aria-hidden
                      className="absolute bottom-0 h-3 w-12 rounded-full"
                      style={{
                        background: `radial-gradient(ellipse, ${tint}55, transparent 70%)`,
                        filter: "blur(2px)",
                      }}
                    />
                    <span
                      className="trophy-float relative"
                      style={{ animation: "none" }}
                    >
                      <TrophyArt award={g.key} size={56} />
                    </span>

                    {n > 1 && (
                      <span
                        className="mono absolute -right-1.5 -top-1 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none"
                        style={{
                          background: tint,
                          color: "#15151e",
                          boxShadow: "0 2px 8px rgba(0,0,0,.5)",
                        }}
                      >
                        ×{n}
                      </span>
                    )}
                  </span>
                  <span
                    className="mono text-center text-[9.5px] font-bold uppercase tracking-[0.1em]"
                    style={{ color: tint }}
                  >
                    {AWARD_META[g.key].shelfLabel}
                  </span>
                </button>
              </Tip>
            );
          })}
        </div>
      )}
      {openGroup && (
        <AwardDialog
          driver={driver}
          initial={openGroup.key}
          groups={groups}
          close={() => setOpenKey(null)}
        />
      )}
    </div>
  );
}
