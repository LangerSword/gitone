import { scoutCard } from "@/lib/scout";
import { validHandle } from "@/lib/grid";
import { STATS, STAT_LABELS } from "@/lib/racing/constants";
const xml = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ login: string }> },
) {
  const { login } = await params;
  if (!validHandle(login)) return new Response(null, { status: 400 });
  try {
    const c = await scoutCard(login);
    const accent = /^#[a-f\d]{6}$/i.test(c.constructor.color)
      ? c.constructor.color
      : "#dfbc83";
    const weeks = c.recent_calendar?.slice(-26) ?? [];
    const high = Math.max(1, ...weeks);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="740" height="216" viewBox="0 0 740 216" role="img"><title>GitOne · ${xml(c.login)} · ${c.rtg} RTG</title>
 <defs><linearGradient id="bg" x2="1" y2=".2"><stop stop-color="#2b2e31"/><stop offset=".44" stop-color="#101317"/><stop offset="1" stop-color="#202428"/></linearGradient><linearGradient id="gold"><stop stop-color="#e4b77a"/><stop offset=".55" stop-color="#fff3d7"/><stop offset="1" stop-color="#b8925a"/></linearGradient><pattern id="weave" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 6L6 0" stroke="#fff" opacity=".045"/></pattern></defs>
 <path d="M1 1H695L739 45V215H33L1 183Z" fill="url(#bg)" stroke="#77736c"/><path d="M2 2H694L738 46V214H34L2 182Z" fill="url(#weave)"/>
 <path d="M2 1H526L513 6H2ZM738 215H570L585 210H738Z" fill="${accent}"/>
 <g font-family="monospace" fill="#faf4e6"><text x="26" y="35" fill="#e6c894" letter-spacing="3" font-size="13">GITONE / ${xml(c.finishLabel.toUpperCase())}</text>
 <text x="24" y="84" font-style="italic" font-weight="900" font-size="${Math.min(39, Math.floor(640 / (c.login.length + 1)))}">@${xml(c.login)}</text>
 <text x="27" y="111" font-size="14">#${String(c.number).padStart(2, "0")} · ${xml(c.constructor.name.toUpperCase())}</text>
 <text x="704" y="91" text-anchor="end" font-size="90" font-weight="bold" fill="url(#gold)">${c.rtg}</text><text x="697" y="112" text-anchor="end" letter-spacing="4" font-size="13">RTG</text>
 ${
   weeks.length
     ? `<g fill="${accent}">${weeks
         .map((v, i) => {
           const h = Math.round((v / high) * 49);
           return `<rect x="${437 + i * 5}" y="${87 - h}" width="3" height="${h}"/>`;
         })
         .join(
           "",
         )}</g><text x="437" y="111" font-size="11" fill="#d0d2d3">${weeks.length}W ACTIVITY</text>`
     : ""
 }
 <path d="M26 130H710" stroke="#ffffff" opacity=".22"/>
 ${STATS.map((k, i) => `<text x="${35 + 114 * i}" y="177" font-size="14" fill="#cdcac4">${STAT_LABELS[k]}</text><text x="${70 + 114 * i}" y="178" font-weight="bold" font-size="31">${c.stats[k]}</text><path stroke="${accent}" stroke-width="3" d="M${35 + 114 * i} 192h${c.stats[k] * 0.78}"/>`).join("")}</g></svg>`;
    return new Response(svg, {
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public,max-age=3600,s-maxage=7200",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
