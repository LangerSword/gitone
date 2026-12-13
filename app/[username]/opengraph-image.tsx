import { loadCard } from "@/lib/scout";
import { renderCardPng } from "@/lib/og/renderCard26";
import { cachedPng } from "@/lib/og/pngCache";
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
  return cachedPng(`og:v21:${username.toLowerCase()}`, () => buildOg(username));
}

export async function buildOg(username: string): Promise<Response> {
  const res = await loadCard(username);
  if ("error" in res) return new Response(null, { status: 404 });
  const c = res.card;
  const sharp = (await import("sharp")).default;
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
  const png = await sharp(Buffer.from(frame("DRIVER REPORT", body)))
    .png()
    .toBuffer();
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": contentType },
  });
}
