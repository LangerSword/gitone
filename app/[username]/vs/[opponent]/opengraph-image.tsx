import { scoutCard } from "@/lib/scout";
import { renderBattleImage } from "@/lib/og/renderBattle";
import { cachedPng, PNG_HEADERS } from "@/lib/og/pngCache";
import { ogFallbackResponse } from "@/lib/og/fallback";

// The battle unfurl — Next wires this into og:image / twitter:image for the
// head-to-head route automatically. The Satori composite is CPU-heavy and a
// cold render can 503 (CF 1102) right when a crawler comes to fetch — so the
// PNG is KV-cached and repeats never render again.
export const runtime = "nodejs";
export const alt = "GitOne · two GitHub drivers face off across six sectors";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ username: string; opponent: string }> }) {
  const { username, opponent } = await params;
  return cachedPng(`poster-teaser:v51:${username.toLowerCase()}/${opponent.toLowerCase()}`, async () => {
    const [a, b] = await Promise.all([scoutCard(username), scoutCard(opponent)]);
    return renderBattleImage(a, b, true);
  }, PNG_HEADERS, () => ogFallbackResponse());
}
