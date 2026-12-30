"use client";

import { RaceTrace } from "./RaceTrace";
import { Seasons } from "./Seasons";
import { useState } from "react";
import { RoutePending } from "./RoutePending";
import Link from "next/link";
import { tallyRows, type Duel, type DuelRow, type DuelSide } from "@/lib/duel";
import type { Card } from "@/lib/racing/types";
import { formatCount } from "@/lib/format";
import { cardDisplayName } from "@/lib/text";
import { resolvedRows } from "@/lib/reveal";
import { useDuelReveal } from "@/hooks/useDuelReveal";
import { DriverCard26 } from "@/components/DriverCard26";
import { LapTelemetry } from "@/components/LapTelemetry";
import { BattleActions } from "@/components/BattleActions";
import { rgba } from "@/components/finishTheme";
import { STAT_NAMES } from "@/lib/racing/constants";

/* The versus broadcast, gitfut-style: a phased reveal driven by the pure
   sequencer in lib/reveal. Walkout (both cars enter from their sides) →
   live shootout (sector rows resolve one by one, scoreline + stadium lights
   ticking with them) → chequered flag (the winner banner lands) → settled
   (receipts + share rise). Tap anywhere to skip; reduced motion goes straight
   to settled. One ease vocabulary: cubic-bezier(.16,1,.3,1).

   Layout: one shared max-width container gives the page a single vertical
   spine — fixture, card row, sector table and receipts all share the same
   left/right edges. The two cars hug a real centre column that carries the
   live scoreline (no dead gutter), and every butterfly sector row grows from
   a FIXED centre label on a shared 0–99 scale with identical tracks. */

// A scoreboard digit that pops as a sector goes to one side. Big enough to
// carry the settled page: this is the result's headline number pair.
function ScoreDigit({ value, accent }: { value: number; accent: string }) {
  return (
    <span
      key={value}
      className="display inline-block text-[clamp(38px,5.6vw,62px)] leading-none"
      style={{
        color: accent,
        animation: "score-tick .38s cubic-bezier(.16,1,.3,1) both",
      }}
    >
      {value}
    </span>
  );
}

// The scoreline: sectors won, the way a rivalry card reads. No weighted
// points, no hidden formula — the bigger number is the winner.
function Scoreline({
  scoreA,
  scoreB,
  aColor,
  bColor,
}: {
  scoreA: number;
  scoreB: number;
  aColor: string;
  bColor: string;
}) {
  return (
    <div className="w-full max-w-[440px]" data-duel-scoreline>
      <div className="flex items-end justify-between">
        <ScoreDigit value={scoreA} accent={aColor} />
        <span
          className="mono pb-1.5 text-[10.5px] font-bold tracking-[0.16em]"
          style={{ color: "var(--dim)" }}
        >
          SECTORS
        </span>
        <ScoreDigit value={scoreB} accent={bColor} />
      </div>
    </div>
  );
}

// One sector row as a butterfly bar on a shared 0–99 scale. The centre label
// sits in a FIXED-width column so every row shares one origin; the two tracks
// are flex-1 inside equal 1fr columns, so they are pixel-identical in width and
// grow outward from the centre (left fill right-aligned, right fill left-aligned).
// Values live in fixed-width slots with the winner-dot space reserved in BOTH
// the masked and resolved states, so geometry never shifts as sectors resolve.
const VALUE_SLOT = "flex w-[42px] shrink-0 items-center gap-[6px]";

function SectorRow({
  row,
  resolved,
  aColor,
  bColor,
}: {
  row: DuelRow;
  resolved: boolean;
  aColor: string;
  bColor: string;
}) {
  const delta = row.challenger - row.opponent;

  // The driver colours remain stable; the dot identifies a sector win.
  const value = (side: DuelSide) => {
    const won = row.winner === side;
    const lost = row.winner !== null && !won;
    const accent = side === "challenger" ? aColor : bColor;
    const ink = accent;
    return (
      <span
        className={`${VALUE_SLOT} ${side === "challenger" ? "" : "flex-row-reverse"}`}
      >
        <span
          className="mono w-8 text-[15px] font-extrabold"
          style={{
            color: ink,
            opacity: lost ? 0.87 : 1,
            textAlign: side === "challenger" ? "right" : "left",
          }}
        >
          {row[side]}
        </span>
        {/* the winner's dot is a non-colour cue too; its space is reserved on
            every row so the bars stay column-aligned as sectors resolve */}
        <span
          aria-hidden
          className="h-[4px] w-[4px] shrink-0 rounded-full"
          style={{
            opacity: won ? 1 : 0,
            background: accent,
          }}
        />
      </span>
    );
  };

  const masked = (side: DuelSide) => (
    <span
      className={`${VALUE_SLOT} ${side === "challenger" ? "" : "flex-row-reverse"}`}
    >
      <span
        aria-hidden
        className="mono w-8 text-[15px] font-extrabold"
        style={{
          color: "var(--faint)",
          textAlign: side === "challenger" ? "right" : "left",
        }}
      >
        ··
      </span>
      {/* same reserved dot slot as the resolved value, so tracks never shift */}
      <span
        aria-hidden
        className="h-[4px] w-[4px] shrink-0 rounded-full"
        style={{ opacity: 0 }}
      />
    </span>
  );

  const bar = (side: DuelSide) => {
    const won = row.winner === side;
    const lost = row.winner !== null && !won;
    const accent = side === "challenger" ? aColor : bColor;
    return (
      <div
        data-track={side}
        className="h-[5px] min-w-0 flex-1 overflow-hidden rounded-full"
        style={{ background: "rgba(255,255,255,0.10)" }}
      >
        <div
          className="h-full"
          style={{
            width: `${resolved ? row[side] : 0}%`,
            marginLeft: side === "challenger" ? "auto" : undefined,
            // every resolved bar wears its side's livery: full strength for
            // the winner, dimmed for the loser, mid for a level sector.
            background: won ? accent : rgba(accent, lost ? 0.6 : 0.75),
            transition:
              "width .6s cubic-bezier(.16,1,.3,1), background .3s ease",
          }}
        />
      </div>
    );
  };

  return (
    <div
      data-sector-row={row.key}
      className="grid grid-cols-[1fr_92px_1fr] items-center gap-2 border-b py-3 sm:grid-cols-[1fr_128px_1fr] sm:gap-4"
      style={{
        borderColor: "var(--line)",
        background: resolved
          ? row.winner === "challenger"
            ? `${aColor}08`
            : row.winner === "opponent"
              ? `${bColor}08`
              : "transparent"
          : "transparent",
        ...(resolved
          ? { animation: "sector-resolve .45s cubic-bezier(.16,1,.3,1) both" }
          : { opacity: 0.3 }),
      }}
    >
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        {resolved ? value("challenger") : masked("challenger")}
        {bar("challenger")}
      </div>
      <div data-sector-centre className="flex flex-col items-center gap-0.5">
        <span
          className="mono text-[11.5px] font-bold leading-[1.25] tracking-[0.18em]"
          style={{ color: "var(--dim)" }}
        >
          <span className="sector-name">{STAT_NAMES[row.key]}</span>
        </span>
        <span
          className="mono text-[11px] font-bold leading-[1.25] tracking-[0.08em]"
          style={{
            opacity: resolved ? 1 : 0,
            transition: "opacity .3s ease",
            // one neutral treatment for the whole centre column: green when
            // the challenger takes the sector, faint otherwise — it never
            // competes with the two livery colours.
            color: delta > 0 ? aColor : delta < 0 ? bColor : "var(--faint)",
          }}
        >
          {delta === 0
            ? "LEVEL"
            : `${delta > 0 ? "← " : ""}+${Math.abs(delta)}${delta < 0 ? " →" : ""}`}
        </span>
      </div>
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        {bar("opponent")}
        {resolved ? value("opponent") : masked("opponent")}
      </div>
    </div>
  );
}

// One corner: role label, the car (walkout from its own side), the handle.
// After the flag the winner's car scales up and the loser's corner recedes.
function Corner({
  card,
  role,
  side,
  focus,
  stamped,
}: {
  card: Card;
  role: string;
  side: DuelSide;
  focus: DuelSide | null;
  stamped: boolean;
}) {
  const won = focus === side;
  const lost = focus !== null && !won;
  const sideInk = side === "challenger" ? "#ff8971" : "#87d6fa";
  return (
    <div
      data-corner={side}
      className="flex flex-col items-center gap-3"
      style={{
        opacity: lost ? 0.87 : 1,
        filter: lost ? "saturate(.85)" : undefined,
        transition: "opacity .7s ease, filter .7s ease",
      }}
    >
      <span
        className="mono text-[11.5px] font-bold tracking-[0.18em]"
        style={{ color: "var(--faint)" }}
      >
        {role}
      </span>
      <div
        className="relative w-full max-w-[200px]"
        style={{
          // The plates carry a near-black baked ground, and on the greyish
          // page they read as pasted slabs. Each corner now floods its own
          // livery behind the car (the same stadium-light grammar the page
          // uses globally, localised) and casts a standing shadow — the card
          // becomes an object under its team's floodlight, not a rectangle.
          filter: `drop-shadow(0 14px 26px rgba(0,0,0,.55))${won ? ` drop-shadow(0 16px 40px ${sideInk}55)` : ""}`,
          transition:
            "opacity .7s ease, filter .7s ease, transform .7s cubic-bezier(.16,1,.3,1)",
        }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute"
          style={{
            inset: "-16% -12%",
            background: `radial-gradient(closest-side, ${rgba(sideInk, 0.16)}, transparent 74%)`,
          }}
        />
        <div
          style={{
            // The walkout owns the transform until the flag (CSS animations
            // out-prioritise inline transforms); it ends at identity, so
            // dropping it at the flag hands over seamlessly to the focus scale.
            animation: stamped
              ? undefined
              : `${side === "challenger" ? "walkout-left" : "walkout-right"} 1s cubic-bezier(.16,1,.3,1) both`,
            transform: won ? "scale(1.06)" : lost ? "scale(0.97)" : undefined,
            position: "relative",
          }}
        >
          <Link
            href={`/${card.login}`}
            className="block transition-transform duration-300 hover:-translate-y-2"
            aria-label={`${card.name} report`}
          >
            <RoutePending login={card.login} />
            <DriverCard26 card={card} />
          </Link>
          {stamped && (won || lost) && (
            <span
              className="mono absolute -top-2 right-2 z-10 px-1.5 py-0.5 text-[10px] font-extrabold tracking-[0.14em]"
              // P1 wears the winner's own livery (with its contrast ink), so the
              // badge reinforces the side colour instead of adding a new one.
              style={
                won
                  ? {
                      background: "#e4c18a",
                      color: "#101214",
                      boxShadow: "0 4px 12px rgba(0,0,0,.5)",
                    }
                  : {
                      background: "rgba(255,255,255,0.12)",
                      color: "var(--dim)",
                      border: "1px solid var(--line)",
                    }
              }
            >
              {won ? "P1" : "P2"}
            </span>
          )}
        </div>
      </div>
      <div className="text-center">
        <div
          className="text-[14px] font-bold leading-tight"
          style={{ color: "var(--ink)" }}
        >
          {cardDisplayName(card.name)}
        </div>
        <div
          className="mono mt-1 text-[11.5px] tracking-[0.12em]"
          style={{ color: "var(--faint)" }}
        >
          #{String(card.number).padStart(2, "0")} · RTG{" "}
          <span style={{ color: sideInk }}>{card.rtg}</span>
        </div>
      </div>
    </div>
  );
}

export function DuelView({ duel }: { duel: Duel }) {
  const {
    challenger,
    opponent,
    rows,
    score,
    winner,
    countbackKind,
    testSession,
  } = duel;
  const aColor = "#ff8971";
  const bColor = "#87d6fa";

  const { phase, skip } = useDuelReveal(rows.length);
  const settled = phase.kind === "settled";
  const stamped = phase.kind === "result" || settled;
  const shown = resolvedRows(phase, rows.length);

  // Scoreline as currently visible: only rows the shootout has resolved count,
  // so the scoreboard and the stadium lights always agree with what's on screen.
  const [replay, seek] = useState<number>();
  const frame = settled ? (replay ?? shown) : shown;
  const [panel, selectPanel] = useState("Sectors");
  const visible = rows.slice(0, frame);
  const sectorWins = tallyRows(visible);

  const focus: DuelSide | null =
    stamped && frame === rows.length ? winner : null;
  const winnerCard: Card | null =
    winner === "challenger"
      ? challenger
      : winner === "opponent"
        ? opponent
        : null;
  const loserCard: Card | null =
    winner === "challenger"
      ? opponent
      : winner === "opponent"
        ? challenger
        : null;
  const winnerSectors =
    winner === "challenger" ? score.challenger : score.opponent;
  const loserSectors =
    winner === "challenger" ? score.opponent : score.challenger;
  // The winner banner is the trophy moment — always championship gold (a warm,
  // celebratory read) regardless of the winner's cool tier, with a clean shimmer.
  const resultAccent = winnerCard ? "#e4c18a" : "var(--dim)";
  const headlineHex = winnerCard ? "#e4c18a" : "#f5f5f7";

  // The fixture eyebrow names the broadcast, never the result — only the flag
  // banner below says CHEQUERED FLAG, so the headline is never duplicated.
  const status = stamped ? "SCOUT DUEL" : shown === 0 ? "LIGHTS OUT" : "LIVE";
  const countbackLabel =
    countbackKind === "legacy"
      ? "LEGACY COUNTBACK"
      : countbackKind === "form"
        ? "FORM COUNTBACK"
        : null;

  // X copy: both drivers named, the sector score, then the CTA.
  const shareText = winnerCard
    ? `🏁 ${cardDisplayName(winnerCard.name)} takes the gitone duel ${winnerSectors}-${loserSectors} on sectors${countbackLabel ? ` after a ${countbackKind} countback` : ""} vs ${cardDisplayName(loserCard!.name)} — six sectors of real GitHub numbers, scored like F1. race your own rival →`
    : `🏁 dead heat ${score.challenger}-${score.opponent} on sectors on the gitone grid — level on sectors, legacy and form, real GitHub numbers. settle it with your own rival →`;

  // Both fixture names share one size — the longer login sets it, shrinking
  // smoothly for long handles so neither side shoves the VS badge off centre.
  const nameLen = Math.max(challenger.login.length, opponent.login.length);
  const nameSize = `clamp(13px, ${Math.min(3.4, 34 / nameLen)}vw, ${Math.min(36, 340 / nameLen)}px)`;

  return (
    <div
      className="stage broadcast relative flex-1"
      data-panel={panel}
      data-capture="duel-stage"
      // Tap-anywhere-to-skip, but never hijack a real control — links and
      // buttons keep their own click.
      onClick={
        settled
          ? undefined
          : (e) => {
              if ((e.target as HTMLElement).closest('a,button,[role="button"]'))
                return;
              skip();
            }
      }
    >
      {/* Stadium lighting: each corner's livery floods its half and brightens
          as that side takes sectors — then flares for the winner at the flag.
          Draws keep the house lights even. */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
        <div
          className="absolute inset-y-0 left-0 w-[62%] transition-opacity duration-700"
          style={{
            background: `radial-gradient(85% 70% at 18% 30%, ${rgba(aColor, 0.5)}, transparent 70%)`,
            opacity:
              0.28 +
              (sectorWins.a / 6) * 0.33 +
              (focus === "challenger" ? 0.16 : 0),
          }}
        />
        <div
          className="absolute inset-y-0 right-0 w-[62%] transition-opacity duration-700"
          style={{
            background: `radial-gradient(85% 70% at 82% 30%, ${rgba(bColor, 0.5)}, transparent 70%)`,
            opacity:
              0.28 +
              (sectorWins.b / 6) * 0.33 +
              (focus === "opponent" ? 0.16 : 0),
          }}
        />
      </div>

      {/* ONE shared container: fixture, card row, sector table and receipts all
          span this width, so the page has a single clean vertical spine. */}
      <div
        data-duel-container
        className="mx-auto w-full max-w-[960px] px-5 py-7 sm:px-8"
      >
        <header className="relative text-center">
          {/* the start gantry: five lights ignite in sequence during the
              walkout, then go out as the race goes live. The slot height is
              reserved so the header never jumps. Once the flag drops this
              whole block (and the status line below) collapses — the settled
              page opens straight on the fixture, no dead broadcast furniture. */}
          {!stamped && (
            <div
              className="mb-3 flex h-4 items-center justify-center"
              aria-hidden
            >
              {phase.kind === "walkout" && (
                <div className="lights">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <span
                      key={i}
                      className="lamp on"
                      style={{
                        opacity: 0,
                        animation: `light-on .14s ease-out ${0.12 + i * 0.16}s both`,
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {!stamped && (
            <div className="mb-3 flex items-center justify-center gap-2.5">
              <span
                aria-hidden
                className="inline-block h-[3px] w-7"
                style={{ background: "var(--f1-red)" }}
              />
              {status === "LIVE" && (
                <span className="relative flex h-2 w-2" aria-hidden>
                  <span
                    className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60"
                    style={{ background: "var(--f1-red)" }}
                  />
                  <span
                    className="relative inline-flex h-2 w-2 rounded-full"
                    style={{ background: "var(--f1-red)" }}
                  />
                </span>
              )}
              <p
                role="status"
                aria-live="polite"
                className="mono text-[11.5px] font-bold tracking-[0.22em]"
                style={{ color: "var(--dim)" }}
              >
                {status}
              </p>
              <span
                aria-hidden
                className="inline-block h-[3px] w-7"
                style={{ background: "var(--f1-red)" }}
              />
            </div>
          )}

          {/* the fixture: both handles squaring up around the VS badge */}
          <h1 className="display grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
            <span
              className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-right leading-[0.95]"
              style={{ color: aColor, fontSize: nameSize }}
            >
              {challenger.login.toUpperCase()}
            </span>
            <span
              className="flex h-[clamp(58px,7vw,78px)] w-[clamp(58px,7vw,78px)] items-center justify-center rounded-full"
              style={{
                background:
                  "radial-gradient(circle at 40% 30%, rgba(255,248,234,0.22), rgba(193, 18, 31,0.12) 46%, transparent 72%)",
                border: "1px solid rgba(193, 18, 31,0.38)",
                boxShadow:
                  "inset 0 1px 0 rgba(255,255,255,0.14), 0 0 34px rgba(193, 18, 31,0.18)",
              }}
            >
              <span
                className="display text-[clamp(24px,3.4vw,40px)] leading-none"
                style={{ color: "var(--f1-red)" }}
              >
                VS
              </span>
            </span>
            <span
              className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-left leading-[0.95]"
              style={{ color: bColor, fontSize: nameSize }}
            >
              {opponent.login.toUpperCase()}
            </span>
          </h1>

          {/* the flag banner — its box is reserved from lights out so nothing
              jumps when the result lands. Before the flag it holds the skip hint. */}
          <div
            role="status"
            aria-live="polite"
            className="mt-4 flex min-h-[128px] w-full items-center justify-center"
          >
            {settled && frame < rows.length ? (
              <button className="return-flag" onClick={() => seek(rows.length)}>
                Replay · {STAT_NAMES[rows[frame - 1].key]} / Back to result →
              </button>
            ) : stamped ? (
              <div
                className="flex w-full flex-col items-center text-center"
                style={{
                  animation: "rise-soft .55s cubic-bezier(.16,1,.3,1) both",
                }}
              >
                <div className="flex items-center justify-center gap-2.5">
                  <span
                    aria-hidden
                    className="h-px w-[clamp(20px,4vw,40px)]"
                    style={{
                      background: `linear-gradient(90deg, transparent, ${resultAccent})`,
                    }}
                  />
                  <span
                    className="mono text-[11px] font-bold tracking-[0.3em]"
                    style={{ color: resultAccent }}
                  >
                    {testSession
                      ? "TEST SESSION"
                      : (countbackLabel ?? "CHEQUERED FLAG")}
                  </span>
                  <span
                    aria-hidden
                    className="h-px w-[clamp(20px,4vw,40px)]"
                    style={{
                      background: `linear-gradient(90deg, ${resultAccent}, transparent)`,
                    }}
                  />
                </div>

                <div className="relative mt-2">
                  <div
                    aria-hidden
                    className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[150%] w-[74%] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[38px]"
                    style={{
                      background: `radial-gradient(closest-side, ${rgba(headlineHex, 0.3)}, transparent 72%)`,
                    }}
                  />
                  {winnerCard ? (
                    <div
                      className="display text-[clamp(28px,4.6vw,52px)] leading-[0.95]"
                      style={{
                        backgroundImage: `linear-gradient(100deg, ${headlineHex} 0%, ${headlineHex} 42%, #ffffff 50%, ${headlineHex} 58%, ${headlineHex} 100%)`,
                        backgroundSize: "220% 100%",
                        WebkitBackgroundClip: "text",
                        backgroundClip: "text",
                        color: "transparent",
                        filter: `drop-shadow(0 2px 16px ${rgba(headlineHex, 0.32)})`,
                        animation: "name-shimmer 3s ease-in-out .25s both",
                      }}
                    >
                      {cardDisplayName(winnerCard.name).toUpperCase()} WINS
                    </div>
                  ) : (
                    <div
                      className="display text-[clamp(28px,4.6vw,52px)] leading-[0.95]"
                      style={{ color: "var(--ink)" }}
                    >
                      DEAD HEAT
                    </div>
                  )}
                </div>

                <span
                  className="mt-2 block h-[2.5px] w-[90px] rounded-full"
                  style={{
                    background: resultAccent,
                    transformOrigin: "center",
                    animation:
                      "underline-draw .55s .18s cubic-bezier(.16,1,.3,1) both",
                  }}
                />

                <p
                  className="mono mt-2 text-[13px] tracking-[0.14em]"
                  style={{ color: "rgba(245,245,247,0.82)" }}
                >
                  {testSession
                    ? "SAME DRIVER, BOTH CARS. ALWAYS A DRAW"
                    : winner
                      ? `${winnerSectors}-${loserSectors} ON SECTORS${countbackLabel ? ` · ${countbackLabel}` : ""}`
                      : `${score.challenger}-${score.opponent} ON SECTORS · DEAD HEAT`}
                </p>
              </div>
            ) : (
              <button
                type="button"
                onClick={skip}
                className="mono text-[11px] font-bold tracking-[0.18em] transition-colors hover:text-[var(--dim)]"
                style={{ color: "var(--faint)" }}
              >
                TAP ANYWHERE TO SKIP
              </button>
            )}
          </div>
        </header>

        {/* the two cars around a real centre column. On desktop the live
            scoreline sits BETWEEN the cars (no dead gutter); on mobile it
            rises above them and the cars share a tight two-up row. */}
        <div
          data-duel-cards
          className="mt-6 grid grid-cols-2 items-center gap-3 md:grid-cols-[minmax(0,200px)_minmax(0,1fr)_minmax(0,200px)] md:gap-6"
        >
          <Corner
            card={challenger}
            role="CHALLENGER"
            side="challenger"
            focus={focus}
            stamped={stamped}
          />
          <div
            data-duel-centre
            className="order-first col-span-2 flex flex-col items-center gap-3 md:order-none md:col-span-1 md:gap-4"
          >
            <span
              className="mono text-[11px] font-bold tracking-[0.2em]"
              style={{ color: "var(--faint)" }}
            >
              {frame < rows.length && settled
                ? `REPLAY / ${frame} OF ${rows.length}`
                : settled
                  ? "FINAL SCORE"
                  : "SECTORS WON"}
            </span>
            <Scoreline
              scoreA={sectorWins.a}
              scoreB={sectorWins.b}
              aColor={aColor}
              bColor={bColor}
            />
            <RaceTrace
              duel={duel}
              shown={frame}
              settled={settled}
              seek={seek}
            />
          </div>
          <Corner
            card={opponent}
            role="RIVAL"
            side="opponent"
            focus={focus}
            stamped={stamped}
          />
        </div>

        {settled && (
          <nav aria-label="Race data" className="race-nav mono">
            {["Sectors", "Seasons", "Telemetry", "Counts"].map((label) => (
              <button
                key={label}
                aria-pressed={panel === label}
                onClick={() => selectPanel(label)}
              >
                {label}
              </button>
            ))}
          </nav>
        )}
        {/* sector shootout — spans the shared container so its edges line up
            with the fixture and the card row above. */}
        <div
          data-duel-sectors
          className="mt-8 w-full border-t"
          style={{ borderColor: "var(--line)" }}
        >
          <div
            className="mono py-2.5 text-center text-[10.5px] font-bold tracking-[0.14em]"
            style={{ color: "var(--faint)" }}
          >
            CURRENT FORM · MARGIN BY SECTOR
          </div>
          {rows.map((r, i) => (
            <SectorRow
              key={r.key}
              row={r}
              resolved={i < shown}
              aColor={aColor}
              bColor={bColor}
            />
          ))}
        </div>

        {settled && (
          <div data-duel-history className="mt-6">
            <Seasons a={challenger} b={opponent} />
          </div>
        )}
        <div data-duel-telemetry className="mt-6 w-full">
          <LapTelemetry
            a={challenger}
            b={opponent}
            accentA={aColor}
            accentB={bColor}
          />
        </div>

        {/* receipts + sharing — revealed once the duel settles. visibility
            (not just opacity) keeps the hidden section out of the tab order
            and the a11y tree during the broadcast. */}
        <div
          className="transition-opacity duration-700"
          style={{
            opacity: settled ? 1 : 0,
            visibility: settled ? "visible" : "hidden",
            animation: settled
              ? "rise-soft .55s cubic-bezier(.16,1,.3,1) both"
              : undefined,
          }}
        >
          <div
            data-duel-receipts
            data-export-exclude
            className="mt-8 w-full rounded-[14px] border px-4 pb-1.5 pt-4 sm:px-5"
            style={{
              borderColor: "var(--line)",
              background: "rgba(255,255,255,0.02)",
            }}
          >
            {/* plate header — the two liveries flank the call, like the
                fixture strip above; the receipts sit in one framed card
                instead of an open table on the page ground */}
            <div className="flex items-center justify-center gap-2.5">
              <span
                aria-hidden
                className="h-[2px] w-4 rounded-full"
                style={{ background: aColor }}
              />
              <p
                className="mono text-[11.5px] font-bold tracking-[0.2em]"
                style={{ color: "var(--dim)" }}
              >
                GITHUB ACTIVITY
              </p>
              <span
                aria-hidden
                className="h-[2px] w-4 rounded-full"
                style={{ background: bColor }}
              />
            </div>
            {/* one fixed centre column for the header and every row, so the
                left numbers, centre labels and right numbers never drift. */}
            <div
              className="mt-3 grid grid-cols-[1fr_150px_1fr] items-center border-b pb-2 sm:grid-cols-[1fr_190px_1fr]"
              style={{ borderColor: "var(--line)" }}
            >
              <span
                className="mono justify-self-start text-[11.5px] font-bold tracking-[0.1em]"
                style={{ color: aColor }}
              >
                {challenger.constructor.code} ·{" "}
                {cardDisplayName(challenger.name).toUpperCase()}
              </span>
              <span
                className="mono justify-self-center text-[11px] tracking-[0.12em]"
                style={{ color: "var(--dim)" }}
              >
                METRIC
              </span>
              <span
                className="mono justify-self-end text-right text-[11.5px] font-bold tracking-[0.1em]"
                style={{ color: bColor }}
              >
                {opponent.constructor.code} ·{" "}
                {cardDisplayName(opponent.name).toUpperCase()}
              </span>
            </div>
            <div className="mt-2.5 space-y-2.5">
              {duel.receipts.map((r) => (
                <div
                  key={r.label}
                  className="grid grid-cols-[1fr_150px_1fr] items-baseline sm:grid-cols-[1fr_190px_1fr]"
                >
                  <span
                    className="mono justify-self-start text-[13.5px]"
                    style={{
                      color:
                        r.challenger >= r.opponent
                          ? "var(--ink)"
                          : "var(--faint)",
                    }}
                    title={challenger.name}
                  >
                    {formatCount(r.challenger)}
                  </span>
                  <span
                    className="mono justify-self-center text-center text-[11px] uppercase tracking-[0.14em]"
                    style={{ color: "var(--dim)" }}
                  >
                    {r.label}
                  </span>
                  <span
                    className="mono justify-self-end text-right text-[13.5px]"
                    style={{
                      color:
                        r.opponent >= r.challenger
                          ? "var(--ink)"
                          : "var(--faint)",
                    }}
                    title={opponent.name}
                  >
                    {formatCount(r.opponent)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* data-export-exclude: the action row never appears in the captured
              result graphic (the download button can't share itself). */}
          <div
            data-export-exclude
            className="mx-auto mt-8 w-full max-w-[440px]"
          >
            <BattleActions
              username={challenger.login}
              opponent={opponent.login}
              text={shareText}
              duel={{
                rows,
                score,
                winner,
                countbackKind,
                testSession,
              }}
            />
          </div>

          <p
            data-export-exclude
            className="mono mt-6 text-center text-[11.5px] leading-relaxed tracking-[0.08em]"
            style={{ color: "var(--dim)" }}
          >
            CURRENT FORM · MARGIN BY SECTOR · RTG IS THE CAREER CARD
          </p>
          <p
            data-export-exclude
            className="mono mt-1.5 text-center text-[11px] leading-relaxed tracking-[0.08em]"
            style={{ color: "var(--faint)" }}
          >
            MOST SECTORS WINS · A LEVEL SCORELINE GOES TO COUNTBACK
          </p>
        </div>
      </div>
    </div>
  );
}
