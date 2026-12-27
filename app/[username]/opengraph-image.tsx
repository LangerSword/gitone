import { ImageResponse } from "next/og";
import { loadCard } from "@/lib/scout";
import { renderCardPng } from "@/lib/og/renderCard26";
import { cachedPng, PNG_HEADERS } from "@/lib/og/pngCache";
import { ogFallbackResponse } from "@/lib/og/fallback";
import { publicAssetDataUri } from "@/lib/og/card";
import { frame, line, photo } from "@/lib/og/poster";
export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const alt = "GitOne driver rating and trophy cabinet";
export const contentType = "image/png";
export default async function OgImage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  return cachedPng(`og:v21:${username.toLowerCase()}`, () => buildOg(username), PNG_HEADERS, () => ogFallbackResponse());
}

export async function buildOg(username: string): Promise<Response> {
  const res = await loadCard(username);
  if ("error" in res) return new Response(null, { status: 404 });
  const c = res.card;
  const keys = [...new Set(c.awards?.map((a) => a.key))].slice(0, 6);
  const [card, ...awards] = await Promise.all([
    renderCardPng(c, 400).then(
      (b) => "data:image/png;base64," + b.toString("base64"),
    ),
    ...keys.map((k) => publicAssetDataUri(`awards/still/${k}.png`)),
  ]);
  const body = [
    photo(card!, 48, 70, 412, 510, -5),
    line("@" + c.login, 488, 155, 24, "#e8c58f", "start", 626),
    line(c.name, 482, 236, 68, "#faf6eb", "start", 650, true),
    line(`${c.rtg}`, 481, 354, 111, "url(#foil)", "start", 200, true),
    line(`RTG  /  ${c.finishLabel}`, 675, 329, 23, "#e8c58f", "start", 454),
    line(
      `#${String(c.number).padStart(2, "0")} · ${c.constructor.name}`,
      677,
      363,
      21,
      "#c8c9c7",
      "start",
      460,
    ),
    '<path d="M488 401H1148" stroke="#ffffff" opacity=".24"/>',
    awards.length
      ? awards
          .map((a, i) => (a ? photo(a, 485 + i * 104, 419, 92, 108) : ""))
          .join("")
      : line("RACE THIS DRIVER", 488, 484, 32, "#e8c58f"),
  ].join("");
  const svg = frame("DRIVER REPORT", body);
  // Node (next dev/start, VPS) rasterises the poster with sharp. Workers has no
  // sharp, so the same SVG goes through satori/resvg instead; a card-only PNG
  // is the last resort — a thin OG beats a 404 on every share.
  const png = await rasterise(svg).catch(() => renderCardPng(c, 630));
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": contentType },
  });
}

async function rasterise(svg: string): Promise<Buffer> {
  try {
    const sharp = (await import("sharp")).default;
    return await sharp(Buffer.from(svg)).png().toBuffer();
  } catch {
    const src = "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64");
    const res = new ImageResponse(
      (
        <div style={{ display: "flex", width: "100%", height: "100%" }}>
          <img src={src} width={1200} height={630} alt="" />
        </div>
      ),
      { width: 1200, height: 630 },
    );
    return Buffer.from(await res.arrayBuffer());
  }
}
