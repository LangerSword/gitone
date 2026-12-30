import { describe, expect, it } from "vitest";
import { computeAwards, yearScore } from "@/lib/awards";
import { buildCard } from "@/lib/racing/engine";
import type { Signals, YearBreakdown } from "@/lib/racing/types";

const baseSignals: Signals = {
  login: "veteran",
  name: "Veteran Dev",
  avatarUrl: "https://github.com/veteran.png",
  location: null,
  followers: 1500,
  account_age_years: 10,
  public_repos: 40,
  total_stars_owned: 4000,
  max_repo_stars: 2000,
  languages: 8,
  rankedLanguages: ["TypeScript", "Rust"],
  topLanguage: "TypeScript",
  recent_contributions: 3200,
  active_days_recent: 240,
  active_years: 6,
  total_contributions_lifetime: 22000,
  prs_opened: 220,
  reviews: 180,
  issues_raised: 90,
  recent_commits: 2500,
  recent_spike: false,
};

const year = (
  y: number,
  commits = 0,
  prs = 0,
  reviews = 0,
  issues = 0,
  restricted = 0,
): YearBreakdown => ({ year: y, commits, prs, reviews, issues, restricted });

describe("worldTitles legend path under zero career median", () => {
  it("still awards elite World Championships when dormant years pull the career median to zero", () => {
    const elite2024 = year(2024, 2500, 250, 200, 80, 120);
    const elite2025 = year(2025, 2800, 260, 210, 90, 140);
    expect(yearScore(elite2024)).toBeGreaterThanOrEqual(19.5);

    // 3 dormant years + 2 elite years => median year score is 0.
    const years = [year(2021), year(2022), year(2023), elite2024, elite2025];
    const card = { ...buildCard({ ...baseSignals, years }), rtg: 88, years };

    const titles = computeAwards(card, 2).filter((a) => a.key === "wdc");
    expect(titles.length).toBeGreaterThanOrEqual(1);
    for (const t of titles) {
      expect(t.reason).not.toContain("Infinity");
      expect(t.reason).not.toContain("NaN");
      expect(t.reason).toContain("An elite season");
    }
  });
});
