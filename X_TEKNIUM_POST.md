# X post: Teknium scouting fix

Single post for content growth, 278 characters. Voice target: 75% ASD-STE100 mechanics plus humanizer voice.
Tag `@Teknium`. Post manually from @langersword; X API credits are still depleted.

## Post

@Teknium's card was wrong. GitHub drops heavy years from a GraphQL batch. Our scout skipped them. The total was low.

I fixed the scout. It rebuilds each dropped year from four windows. Hard quarters split once.

His card loads. RTG 95. https://gitone.langersword.in/teknium1.png

## Grounding

- Fix: `lib/github/client.ts` rebuilds heavy years dropped by GraphQL batches.
- Code comment: a dropped year was omitted, so lifetime totals and seasons-on-grid were understated.
- `GET /api/card/teknium1` returns RTG 95; `/teknium1.png` returns HTTP 200.
- `@Teknium` is the handle on his GitHub profile. `@Teknium1` is a different X account.
- This describes a bug in Gitone's scout. It does not blame Teknium or his profile.
