<div align="center">

# GitOne

**your github, rated like f1** 🏁

<a href="https://gitone.langersword.in/torvalds">
  <img src="https://gitone.langersword.in/torvalds" alt="Torvalds' gitone card" width="240" />
</a>

That card is **live**. It re-scouts a real GitHub profile every two hours and
re-renders itself — your README can carry yours too, in one line:

```md
[![My gitone card](https://gitone.langersword.in/<login>.png)](https://gitone.langersword.in/<login>)
```

Turn any GitHub profile into an F1 driver card. Scored the way the official
F1 games score their grid — EXP, RAC, AWA, PAC — read live from real commits,
PRs and reviews. Race rivals head-to-head and share the result poster.

**→ [gitone.langersword.in](https://gitone.langersword.in)** ·
[demo (50s, real capture)](public/demo/gitone-demo.mp4) ·
[launched on Product Hunt](https://www.producthunt.com/posts/gitone)

If your card rendered in this README, a ⭐ costs nothing and keeps the scouts at the track.

**⭐ Star the repo** — it is the cheapest way to keep the scouts running and
the grid growing: [github.com/LangerSword/gitone](https://github.com/LangerSword/gitone).
Free and open source under the MIT license.

</div>

<br/>

## 🏁 &nbsp;Embed your card

| | |
|---|---|
| **`<host>/<login>.png`** | your card, as a live image that re-scouts every 2h |
| **`<host>/<login>`** | the full scout report |
| **`<host>/<login>/vs/<other>`** | head-to-head, lights out |
| **`/api/card/<login>`** | the raw JSON |

## ⚙️ &nbsp;How the scouting works

The EA F1 games rate every driver on four numbers, with an overall where
**pace carries the greater weight**. Same system here, read straight from
GitHub's GraphQL API — no surveys, no self-reporting.

| | Stat | Scouted from |
|:--:|:--|:--|
| **PAC** | Pace | commit velocity — laps turned this season |
| **RAC** | Racecraft | PRs worked through other fields, battles judged in review |
| **AWA** | Awareness | hazards flagged, race-by-race presence |
| **EXP** | Experience | seasons on the grid, career mileage |

Your **RTG** is the pace-weighted headline. Raw stats cap at **88** — the 90s
are a legacy gate bought with years and influence. Your **constructor** is
your headline language with its own livery and a car spec
(COR / TOP / AERO / REL) built from your repos, and your **driver number** is
permanent — #1 is earned at 97+, and #17 is retired, as in the real sport.

Duels use a separate **current-form** scale: this season's commits, PRs,
reviews, issues, active weeks/days and languages. Career totals, stars and
followers stay out of the six rows; they feed **LEGACY** points (0–11), which
break a level duel. The card's RTG remains the career-shaped collectible
rating; the duel shows FORM and LEGACY beside it.

Every card walks out in a finish: **ROOKIE** → **POINTS** → **PODIUM** →
**WINNER** → **CHAMPION** (legacy-gated), with **IN FORM** on a hot streak
and the founder in their own accent.

## 🧱 &nbsp;Stack

- Next.js 16 App Router + React 19 + Tailwind v4, all TypeScript
- GitHub GraphQL with a hash-sharded token pool, failover, and a windowed
  fallback for hyperactive profiles
- Cloudflare Workers via OpenNext; every card, duel poster and social unfurl
  is a Satori composite served from a KV cache
- The embed is Satori (`next/og`) rendering the same layout as the in-app
  card — one tree, two renderers

## 🔧 &nbsp;Run it

```bash
npm install
echo "GITHUB_TOKEN=ghp_…" > .env.local   # a classic PAT; GraphQL needs auth
npm run dev                              # :3001
npm test                                 # engine + duel suites
npm run build
```

## ⚠️ &nbsp;Notes

- **License:** MIT — see [LICENSE](LICENSE). Free to embed, self-host and extend.
- Not affiliated with EA SPORTS, Formula 1, or GitHub.
- Inspired by [gitfut](https://github.com/mawsis/gitfut) — the football card
  original. gitone is the paddock next door.

## 🏆 &nbsp;Why star it

The card in your README is a live thing: it re-scouts your GitHub every two
hours and re-renders itself. Every star on
[the repo](https://github.com/LangerSword/gitone) is a vote that the grid
stays scouted — and it is the one ask that costs you nothing.

If you want your own card, drop your handle into
[gitone.langersword.in](https://gitone.langersword.in) and paste the one-liner
above into your README.
