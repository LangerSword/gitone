# gitone

your github, rated like f1 driver cards.

gitone turns a public github profile into a driver card. exp, rac, awa and pac
come from real commits, prs and reviews. no survey, no self-reporting. the card
is a live png, re-scouted every two hours, and it can sit in any readme in one
line.

https://gitone.langersword.in

<p align="center">
  <a href="https://gitone.langersword.in/torvalds"><img src="https://gitone.langersword.in/torvalds.png" alt="the live gitone card for torvalds" width="300"></a>
</p>

![gitone demo](public/demo/gitone-demo.gif)

[full capture](public/demo/gitone-demo.mp4) · [product hunt launch](https://www.producthunt.com/posts/gitone)

## embed your card

```md
[![my gitone card](https://gitone.langersword.in/<login>.png)](https://gitone.langersword.in/<login>)
```

| route | what it gives |
|---|---|
| `<host>/<login>.png` | live card PNG, re-scouted every 2h |
| `<host>/<login>` | full scout report |
| `<host>/<login>/vs/<other>` | head-to-head duel |
| `<host>/api/licence/<login>` | licence strip, SVG |
| `<host>/api/card/<login>` | raw JSON |

## how it works

```text
github graphql -> scout -> exp/rac/awa/pac -> rtg + finish + livery -> satori render -> r2 cache -> live png
```

Five decisions carry the product:

- Scoring follows the F1 games. RTG weights pace. Raw stats cap at 88, so the 90s stay a legacy gate.
- The numbers come from GitHub. The scout reads commits, pull requests and reviews through GraphQL. The card never asks the owner for a rating.
- One tree, two renderers. The page card and the OG PNG share one Satori layout. The embed cannot drift from the page.
- A cold render never meets the request. Workers serve cached bytes and branded fallbacks. An off-path warmer writes real PNGs to R2.
- The driver number is permanent. Each constructor carries its own livery and car spec.

## scoring

Weekly rounds count three things:

- Activity gives at most 3 points a day.
- A pull request merged outside your own repositories gives 4 points.
- A review on a pull request from another author gives 3 points.

Duels use a separate current-form scale. It reads commits, pull requests, reviews, issues, active weeks and languages from the current season. Career totals, stars and followers stay out of the six sector rows. They feed LEGACY points from 0 to 11. Those points break a level scoreline. The duel score counts sectors won, with no weighted points to decode. The card RTG remains the career-shaped collectible rating.

## the grid

- Saved drivers and their daily snapshots live in the garage at `/grid/garage`.
- The weekly round replays this week from Monday to Sunday at `/grid/weekly`.
- The weekend grid puts the public members of a GitHub organization on one grid at `/grid/weekend`.

*Trophies: pole, fastest lap, hat-trick, century, ironman, grand slam.*

## run it

```sh
npm install --include=dev       # keep dev deps when NODE_ENV=production is set
printf 'GITHUB_TOKEN=ghp_xxx\n' > .env.local
npm run dev                     # http://localhost:3001
npm test                        # 65 tests, engine and duel suites
npm run build
```

Set `NEXT_PUBLIC_SITE_URL` to the live host on Cloudflare Workers. GitHub GraphQL needs a classic PAT, or several `GITHUB_TOKENS` from distinct accounts.

## stack

| dependency | version | job |
|---|---:|---|
| next | 16.4.6 | app router and server routes |
| react | 19.2.4 | ui tree |
| typescript | 5.x | one typed model for page and og card |
| tailwind css | 4 | styling |
| gsap | 3.15.1 | motion |
| vitest | 4.1.9 | tests |
| opennext cloudflare | 1.20.17 | worker deployment |

## credits

Inspired by [gitfut](https://github.com/mawsis/gitfut), the football card original. Rook is the non-blocking automated reviewer. See [docs/ROOK_REVIEW.md](docs/ROOK_REVIEW.md). Not affiliated with EA Sports, Formula 1 or GitHub. MIT licensed. If this was worth your five minutes, a star is the whole ask.
