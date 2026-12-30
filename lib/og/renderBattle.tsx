import { computeDuel } from "@/lib/duel";
import type { Card } from "@/lib/racing/types";
import { battleSvg } from "./poster";
import { renderCardPng } from "./renderCard26";
// Off-path render. Workers read the warmed PNG from R2.
export async function renderBattleImage(a: Card, b: Card, teaser = false) {
  const sharp = (await import("sharp")).default;
  const [first, second] = await Promise.all(
    [a, b].map(
      async (card) =>
        `data:image/png;base64,${(await renderCardPng(card, 370)).toString("base64")}`,
    ),
  );
  const svg = battleSvg(
    a.login,
    b.login,
    first,
    second,
    teaser ? undefined : computeDuel(a, b),
  );
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png" },
  });
}
