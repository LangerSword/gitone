import { test, expect } from "vitest";
import { round, classify, validHandle, editions } from "../lib/grid";
import type { Card } from "../lib/racing/types";
test("round rolls on Monday UTC including year boundaries", () => {
  expect(round(Date.parse("2026-01-04T23:59:59Z"))).toEqual({
    start: "2025-12-22",
    end: "2025-12-28",
  });
  expect(round(Date.parse("2026-01-05T00:00:00Z"))).toEqual({
    start: "2025-12-29",
    end: "2026-01-04",
  });
});
test("cap spikes, share places and reject unsafe paths", () => {
  expect(
    classify([
      { login: "a", days: [100] },
      { login: "b", days: [5, 5] },
      { login: "c", days: [1] },
    ]).map((r) => [r.score, r.rank]),
  ).toEqual([
    [10, 1],
    [10, 1],
    [1, 3],
  ]);
  expect(validHandle("../test")).toBe(false);
});
test("editions require evidence", () => {
  expect(editions({} as Card)).toEqual([]);
  expect(
    editions({
      recent_calendar: Array(14).fill(1),
      years: [{ reviews: 100, commits: 1000 }],
    } as Card),
  ).toHaveLength(3);
});
