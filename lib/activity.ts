export function activity(weeks: number[]) {
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  // Neither boundary bucket is guaranteed to span seven days.
  const complete = weeks.slice(1, -1);
  return {
    total: sum(weeks),
    peak: Math.max(0, ...weeks),
    active: weeks.filter((v) => v > 0).length,
    change:
      complete.length < 8
        ? null
        : sum(complete.slice(-4)) - sum(complete.slice(-8, -4)),
  };
}
