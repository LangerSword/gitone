import { expect, test } from "vitest";
import { collaboration, points } from "../lib/impact";
const pageInfo = { hasNextPage: false };
const occurredAt = "2026-12-02T03:00:00Z";
const pr = {
  id: "1",
  mergedAt: occurredAt,
  author: { login: "someone" },
  repository: { isPrivate: false, owner: { login: "org" } },
};
test("only external public merges and unique reviews on another author count", () => {
  const result = collaboration("ME", "2026-11-30", {
    pullRequestContributions: {
      pageInfo,
      nodes: [
        pr,
        { ...pr, repository: { isPrivate: true, owner: { login: "org" } } },
        { ...pr, mergedAt: null },
        { ...pr, repository: { isPrivate: false, owner: { login: "me" } } },
        { ...pr, mergedAt: "2026-12-08T00:00:00Z" },
      ].map((pullRequest) => ({ pullRequest })),
    },
    pullRequestReviewContributions: {
      pageInfo,
      nodes: [pr, pr, { ...pr, id: "2", author: { login: "me" } }].map(
        (pullRequest) => ({ occurredAt, pullRequestReview: { pullRequest } }),
      ),
    },
  });
  expect(result.merged).toEqual([0, 0, 1, 0, 0, 0, 0]);
  expect(result.reviewed).toEqual(result.merged);
  expect(points([99, 0, 2], result)).toEqual([3, 0, 9]);
});
