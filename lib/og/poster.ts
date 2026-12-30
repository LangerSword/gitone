import type { DuelRow, DuelSide } from "@/lib/duel";
export type Result = {
  rows: DuelRow[];
  score: Record<DuelSide, number>;
  winner: DuelSide | null;
  countbackKind: "form" | "legacy" | null;
  testSession: boolean;
};
const ivory = "#faf5e9",
  brass = "#e9c68f",
  heat = "#ff8971",
  ice = "#87d6fa";
function escape(s: string) {
  return s.replace(
    /[&<>]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!,
  );
}
export function line(
  value: string,
  x: number,
  y: number,
  size: number,
  color = ivory,
  align = "start",
  max = 1100,
  display = false,
) {
  const font = Math.min(
    size,
    max / (Math.max(1, Array.from(value).length) * (display ? 0.75 : 0.62)),
  );
  return `<text x="${x}" y="${y}" text-anchor="${align}" font-size="${font}" fill="${color}" font-family="${display ? "sans-serif" : "monospace"}" font-weight="${display ? 900 : 700}" font-style="${display ? "italic" : "normal"}">${escape(value)}</text>`;
}
export function frame(section: string, body: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1200 630">
<defs><radialGradient id="ground" cx="58%" cy="42%" r="72%"><stop stop-color="#303337"/><stop offset="1" stop-color="#0d0f11"/></radialGradient><pattern id="lines" patternUnits="userSpaceOnUse" width="56" height="56" patternTransform="skewX(-26)"><path d="M0 0V56" stroke="#fff" opacity=".045"/></pattern><linearGradient id="foil"><stop stop-color="#b78a51"/><stop offset=".46" stop-color="#fff1cd"/><stop offset="1" stop-color="#d7ac72"/></linearGradient></defs>
<rect width="1200" height="630" fill="url(#ground)"/><rect width="1200" height="630" fill="url(#lines)"/>
<path d="M0 0H1200V6H0Z" fill="url(#foil)"/>
<g transform="translate(52 36)"><path fill="${ivory}" d="M0 23 13 5Q16 1 22 1H55L50 7H22L12 21H26L29 17H20L24 11H41L29 27H4Z"/><path fill="${brass}" d="M34 27 47 10H55L42 27Z"/></g>
${line("GITONE", 118, 63, 31, ivory, "start", 200, true)}${line(section, 1146, 60, 20, brass, "end")}
<path d="M52 88H1148M52 561H1148" stroke="#ffffff" opacity=".18"/>
${body}
${line("gitone.langersword.in", 52, 603, 19, "#d0d0cd")}<path d="M970 597H1148" stroke="${brass}" stroke-width="10" stroke-dasharray="4 5" transform="skewX(-22) translate(240 0)"/></svg>`;
}
export function photo(
  src: string,
  x: number,
  y: number,
  w: number,
  h: number,
  tilt = 0,
) {
  if (!/^data:image\/(png|webp|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(src))
    throw Error("Expected embedded card");
  return `<image xlink:href="${src}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" transform="rotate(${tilt} ${x + w / 2} ${y + h / 2})"/>`;
}
export function battleSvg(
  a: string,
  b: string,
  first: string,
  second: string,
  result?: Result,
) {
  const handle = (name: string, x: number, color: string) =>
    line("@" + name, x, 536, 22, color, "middle", 360);
  if (!result)
    return frame(
      "HEAD TO HEAD",
      `${photo(first, 96, 78, 366, 446, -9)}${photo(second, 738, 78, 366, 446, 9)}${handle(a, 278, heat)}${handle(b, 922, ice)}
 ${[0, 1, 2, 3, 4].map((i) => `<circle cx="${528 + i * 36}" cy="197" r="11" fill="#fc553f"/>`).join("")}
 ${line("VS", 600, 378, 167, "url(#foil)", "middle", 292, true)}${line("SIX SECTORS", 600, 442, 21, ivory, "middle")}`,
    );
  const { score, rows, winner, countbackKind, testSession } = result;
  const sub = testSession
    ? "TEST SESSION"
    : winner
      ? `@${winner === "challenger" ? a : b} wins`
      : "DEAD HEAT";
  const table = rows
    .map((r, i) => {
      const y = 330 + i * 33;
      return `${line(String(r.challenger), 386, y, 20, heat, "end")}${line(r.label, 600, y, 16, ivory, "middle", 95)}${line(String(r.opponent), 814, y, 20, ice)}<path d="M400 ${y - 7}h145M655 ${y - 7}h145" stroke="#515359" stroke-width="6"/><path d="M545 ${y - 7}h-${r.challenger * 1.46}" stroke="${heat}" stroke-width="6"/><path d="M655 ${y - 7}h${r.opponent * 1.46}" stroke="${ice}" stroke-width="6"/>`;
    })
    .join("");
  // Two stat sets share this frame: the cards carry the career card, the table
  // carries current form. Both are labelled, or the pair reads as a bug.
  return frame(
    "RACE RESULT",
    `${photo(first, 32, 90, 310, 428)}${photo(second, 858, 90, 310, 428)}${handle(a, 187, heat)}${handle(b, 1013, ice)}${line("CAREER CARD", 187, 556, 12, "#8d918e", "middle")}${line("CAREER CARD", 1013, 556, 12, "#8d918e", "middle")}${line(sub, 600, 140, 31, brass, "middle", 488, true)}${line(`${score.challenger} – ${score.opponent}`, 600, 240, 92, ivory, "middle", 395, true)}${line(countbackKind ? `${countbackKind.toUpperCase()} COUNTBACK` : "SECTORS WON", 600, 272, 15, brass, "middle")}${line("CURRENT FORM · SIX SECTORS", 600, 304, 13, "#b9bcb9", "middle")}${table}`,
  );
}
