# Contributing to Gitone

Gitone is a Next.js app on Cloudflare Workers. The card is a live image that re-scouts a GitHub
profile every two hours, so changes to the render path affect every README embed.

## Local setup

```bash
git clone https://github.com/LangerSword/gitone.git
cd gitone
npm install --include=dev
npm run dev
```

The dev server runs on `http://localhost:3001`. If `NODE_ENV=production` is set in your shell,
`npm install` prunes dev dependencies — always pass `--include=dev`.

## Warm writes

Client warm writes are signed: `GET /api/cache-image-token` mints a 60s HMAC
token bound to one cache key, and `POST /api/cache-image` rejects anything
without it (401), that isn't a correctly sized PNG for the kind (400), or that
exceeds the write budget (429 — 30/min per IP, 300/min per isolate by default).
Set `GITONE_WARM_SECRET` (32+ chars) in `.env` locally and as a Worker secret in
production; without it the token endpoint returns 503.

## Before opening a PR

Run all three, in order:

```bash
npm test
npm run lint
npm run build
```

CI must be green locally before you push. After pushing, check `gh run list -L1`; a flag is a
report of an outcome, not the outcome itself.

## What to work on

Issues labelled `good first issue` are self-contained. Comment before starting so two people do
not do the same work. Keep `public/demo/` out of feature commits unless the demo itself is the
change.

## Deploy notes

Production is Cloudflare Workers via OpenNext. `NEXT_PUBLIC_SITE_URL` must point at the live
origin; a stale local API token overrides Worker OAuth, so unset it before deploying with OAuth.

## Be careful with

- Card routes (`app/api/card-image/[username]/route.tsx`): embeds are cached by login and render
  version. Bump the render version when a visual treatment changes.
- Share images: a deleted OG URL breaks previously cached cards on X and Slack. Keep a route at
  the old path serving the new bytes.
- Never commit tokens. Secrets go in environment variables or the platform secret store.
