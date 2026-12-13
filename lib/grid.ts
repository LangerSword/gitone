import { points, type Collaboration } from "./impact";
import type { Card, CardPreview } from "./racing/types";
export const validHandle = (s: string) =>
  /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(s);
const day = 86400000;
export function round(now: number, ago = 0) {
  const d = new Date(now);
  const end =
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) -
    (((d.getUTCDay() + 6) % 7) + 7 * ago) * day;
  return {
    start: new Date(end - 7 * day).toISOString().slice(0, 10),
    end: new Date(end - day).toISOString().slice(0, 10),
  };
}
export type Runner = { login: string; days: number[]; impact?: Collaboration };
export function classify(rows: Runner[]) {
  const scored = rows
    .map((r) => ({
      ...r,
      score: points(r.days, r.impact).reduce((sum, d) => sum + d, 0),
    }))
    .sort((a, b) => b.score - a.score || a.login.localeCompare(b.login));
  let rank = 0;
  return scored.map((r, i) => {
    if (!i || r.score !== scored[i - 1].score) rank = i + 1;
    return { ...r, rank };
  });
}
export function editions(card: Card) {
  const weeks = card.recent_calendar?.slice(1, -1) ?? [];
  const earned: string[] = [];
  if (weeks.length >= 12 && weeks.slice(-12).every((n) => n > 0))
    earned.push("Endurance");
  if (card.years?.some((y) => y.reviews >= 100)) earned.push("Pit crew");
  if (card.years?.some((y) => y.commits >= 1000)) earned.push("Millennium");
  return earned;
}
export const rules: Record<string, string> = {
  Endurance: "12 consecutive active weeks, excluding partial weeks",
  "Pit crew": "100 reviews in one calendar year",
  Millennium: "1,000 commits in one calendar year",
};
export type Snapshot = {
  date: string;
  rating: number;
  form: number;
  earned: string[];
};
export type Collection = { card: CardPreview; history: Snapshot[] };
export function preview(c: Card): CardPreview {
  const {
    login,
    name,
    avatarUrl,
    country,
    stats,
    rtg,
    number,
    finish,
    finishLabel,
    constructor,
    founder,
  } = c;
  return {
    login,
    name,
    avatarUrl,
    country,
    stats,
    rtg,
    number,
    finish,
    finishLabel,
    constructor,
    founder,
  };
}
