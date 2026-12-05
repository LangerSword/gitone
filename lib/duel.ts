import type { Card, StatKey } from "./racing/types";
import { METRIC_CAPS, RTG_WEIGHTS, STAT_LABELS, STATS } from "./racing/constants";

export type DuelSide = "challenger" | "opponent";

export interface DuelRow {
  key: StatKey;
  label: string;
  challenger: number;
  opponent: number;
  /** Higher value takes the row; equal values score for neither side. */
  winner: DuelSide | null;
}

export interface DuelReceipt {
  label: string;
  challenger: number;
  opponent: number;
}

export interface Duel {
  challenger: Card;
  opponent: Card;
  rows: DuelRow[];
  score: Record<DuelSide, number>;
  /**
   * Sector wins weighted by the same importance RTG uses (PAC 30%, RAC 20%,
   * AWA/EXP 15%, TYR/WET 10%). A drawn sector splits its weight. Values are
   * 0–100 and sum to 100 once every row is resolved.
   */
  weightedScore: Record<DuelSide, number>;
  /** null = Draw. */
  winner: DuelSide | null;
  /** true when a level weighted scoreline was decided by legacy or form. */
  onCountback: boolean;
  /** Which tiebreak decided a level weighted scoreline, if any. */
  countbackKind: "legacy" | "form" | null;
  /** Same login in both cars — a test session, always a Draw. */
  testSession: boolean;
  receipts: DuelReceipt[];
}

const RECEIPTS: { metric: keyof typeof METRIC_CAPS; label: string }[] = [
  { metric: "laps", label: METRIC_CAPS.laps.label },
  { metric: "overtakes", label: METRIC_CAPS.overtakes.label },
  { metric: "battles", label: METRIC_CAPS.battles.label },
  { metric: "silverware", label: METRIC_CAPS.silverware.label },
  { metric: "grandstand", label: METRIC_CAPS.grandstand.label },
  { metric: "mileage", label: METRIC_CAPS.mileage.label },
];

const metricValue = (card: Card, metric: keyof typeof METRIC_CAPS): number => {
  const label = METRIC_CAPS[metric].label;
  return card.report.metrics.find((m) => m.label === label)?.value ?? 0;
};

export function tallyRows(rows: DuelRow[]): { a: number; b: number } {
  return {
    a: rows.filter((r) => r.winner === "challenger").length,
    b: rows.filter((r) => r.winner === "opponent").length,
  };
}

// A sector is not worth one flat point. Weight each win by the same share RTG
// gives that attribute, so a PAC win carries three times a WET win and a 3–3
// scoreline is no longer automatically a dead heat. Drawn rows split their
// weight, keeping the two sides summing to 100 once all six resolve. Card
// values still come from the card; this only changes what a win is worth.
export function weightedTally(rows: DuelRow[]): { challenger: number; opponent: number } {
  let challenger = 0;
  let opponent = 0;
  for (const row of rows) {
    const weight = RTG_WEIGHTS[row.key];
    if (row.winner === "challenger") challenger += weight;
    else if (row.winner === "opponent") opponent += weight;
    else {
      challenger += weight / 2;
      opponent += weight / 2;
    }
  }
  return { challenger: Math.round(challenger * 100), opponent: Math.round(opponent * 100) };
}

// Dominance — how one-sided the race reads. Scoreline-first, margins season
// the rest (see the gitfut duel notes: raw totals bunch 45–95 and read ~50/50;
// one +21 blowout nearly cancels five narrow losses). A won row's margin
// share is at least half, so the blend lands on the scoreline winner's side.
const FULL_ROW_GAP = 20;
const ROW_WEIGHT = 0.7;

export function dominanceShare(rows: DuelRow[]): number {
  if (rows.length === 0) return 50;
  const { a, b } = tallyRows(rows);
  const rowShare = (a + (rows.length - a - b) / 2) / rows.length;
  const marginShare =
    rows.reduce(
      (t, r) =>
        t +
        0.5 +
        Math.max(-0.5, Math.min(0.5, (r.challenger - r.opponent) / (2 * FULL_ROW_GAP))),
      0,
    ) / rows.length;
  return Math.round((ROW_WEIGHT * rowShare + (1 - ROW_WEIGHT) * marginShare) * 100);
}

export function computeDuel(challenger: Card, opponent: Card): Duel {
  const testSession =
    challenger.login.toLowerCase() === opponent.login.toLowerCase();

  const rows: DuelRow[] = STATS.map((key) => {
    const a = challenger.formStats[key];
    const b = opponent.formStats[key];
    return {
      key,
      label: STAT_LABELS[key],
      challenger: a,
      opponent: b,
      winner: a === b ? null : a > b ? "challenger" : "opponent",
    };
  });

  const tally = tallyRows(rows);
  const score: Record<DuelSide, number> = {
    challenger: tally.a,
    opponent: tally.b,
  };
  const weightedScore = weightedTally(rows);

  // Weight first: a 3–3 of PAC/RAC/AWA against EXP/TYR/WET is a 65–35 win,
  // not a draw. Row count only breaks a level weighted score. If both are
  // level, legacy points decide; if those are level too, the form rating
  // (weighted form stats) decides. The card's headline RTG never enters —
  // founder status must not win a duel.
  let winner: DuelSide | null = null;
  let onCountback = false;
  let countbackKind: "legacy" | "form" | null = null;
  if (!testSession) {
    if (weightedScore.challenger !== weightedScore.opponent) {
      winner = weightedScore.challenger > weightedScore.opponent ? "challenger" : "opponent";
    } else if (score.challenger !== score.opponent) {
      winner = score.challenger > score.opponent ? "challenger" : "opponent";
    } else if (challenger.legacyPoints !== opponent.legacyPoints) {
      winner = challenger.legacyPoints > opponent.legacyPoints ? "challenger" : "opponent";
      onCountback = true;
      countbackKind = "legacy";
    } else if (challenger.formRTG !== opponent.formRTG) {
      winner = challenger.formRTG > opponent.formRTG ? "challenger" : "opponent";
      onCountback = true;
      countbackKind = "form";
    }
  }

  const receipts: DuelReceipt[] = RECEIPTS.map(({ metric, label }) => ({
    label,
    challenger: metricValue(challenger, metric),
    opponent: metricValue(opponent, metric),
  }));

  return {
    challenger,
    opponent,
    rows,
    score,
    weightedScore,
    winner,
    onCountback,
    countbackKind,
    testSession,
    receipts,
  };
}
