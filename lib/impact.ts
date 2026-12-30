export type Collaboration = {
  merged: number[];
  reviewed: number[];
  limited: boolean;
};
type Request = {
  id: string;
  mergedAt: string | null;
  repository: { isPrivate: boolean; owner: { login: string } };
  author: { login: string } | null;
};
type Page<T> = { nodes: T[]; pageInfo: { hasNextPage: boolean } };
type Week = {
  pullRequestContributions: Page<{ pullRequest: Request }>;
  pullRequestReviewContributions: Page<{
    occurredAt: string;
    pullRequestReview: { pullRequest: Request } | null;
  }>;
};
export function collaboration(
  login: string,
  start: string,
  week: Week,
): Collaboration {
  const actor = login.toLowerCase();
  const merged = Array(7).fill(0),
    reviewed = Array(7).fill(0);
  const seen = new Set<string>();
  const day = (iso: string) =>
    Math.floor((Date.parse(iso) - Date.parse(start)) / 86400000);
  for (const item of week.pullRequestContributions.nodes) {
    const pr = item?.pullRequest;
    if (
      !pr?.mergedAt ||
      pr.repository.isPrivate ||
      pr.repository.owner.login.toLowerCase() === actor
    )
      continue;
    const i = day(pr.mergedAt);
    if (i >= 0 && i < 7) merged[i]++;
  }
  for (const item of [...week.pullRequestReviewContributions.nodes].sort(
    (a, b) => a.occurredAt.localeCompare(b.occurredAt),
  )) {
    const pr = item.pullRequestReview?.pullRequest;
    if (
      !pr?.author ||
      pr.repository.isPrivate ||
      pr.author.login.toLowerCase() === actor ||
      seen.has(pr.id)
    )
      continue;
    const i = day(item.occurredAt);
    if (i >= 0 && i < 7) {
      reviewed[i]++;
      seen.add(pr.id);
    }
  }
  return {
    merged,
    reviewed,
    limited:
      week.pullRequestContributions.pageInfo.hasNextPage ||
      week.pullRequestReviewContributions.pageInfo.hasNextPage,
  };
}
export function points(days: number[], impact?: Collaboration) {
  return days.map((v, i) =>
    impact
      ? Math.min(3, v) +
        Math.min(4, impact.merged[i] * 4) +
        Math.min(3, impact.reviewed[i] * 3)
      : Math.min(10, v),
  );
}
