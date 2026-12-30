import { expect, test } from "vitest";
import { activity } from "../lib/activity";
test("inactive weeks have no peak or invented trend", () => {
  expect(activity([0, 0])).toEqual({
    total: 0,
    active: 0,
    peak: 0,
    change: null,
  });
});
test("partial boundary weeks count toward totals but not the trend", () => {
  expect(activity([80, 1, 1, 1, 1, 2, 2, 2, 2, 50])).toEqual({
    total: 142,
    active: 10,
    peak: 80,
    change: 4,
  });
});
