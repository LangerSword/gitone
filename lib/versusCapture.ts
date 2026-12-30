import { toBlob } from "html-to-image";
import { captureNode } from "./capture";
import { battleSvg, type Result } from "./og/poster";
export type VersusStageDuel = Result;

function readAsDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

// The warmed card PNG is the cheapest, sharpest source. When it is cold (the
// Workers deployment only serves browser-warmed bytes), fall back to the two
// cards already on the page — the duel renders challenger first, rival second.
const CARD_SELECTOR = '[data-card="f1-26"]';

async function cardFromDom(index: number): Promise<string> {
  const nodes = document.querySelectorAll<HTMLElement>(CARD_SELECTOR);
  const node = nodes[index] ?? nodes[0];
  if (!node) throw new Error("Card unavailable");
  return captureNode(
    node,
    async (clone) => {
      const blob = await toBlob(clone, { pixelRatio: 3, cacheBust: true });
      if (!blob) throw new Error("Card unavailable");
      return readAsDataUrl(blob);
    },
    {},
  );
}

async function card(name: string, index: number): Promise<string> {
  try {
    const response = await fetch(`/${encodeURIComponent(name)}.png?v=12`);
    if (!response.ok) throw new Error("cold");
    const blob = await response.blob();
    // A cold route can answer with an HTML error page; a real card is heavy.
    if (blob.size < 60_000 || blob.type !== "image/png") throw new Error("cold");
    return await readAsDataUrl(blob);
  } catch {
    return cardFromDom(index);
  }
}

export async function captureVersusPoster(
  a: string,
  b: string,
  duel?: Result,
): Promise<Blob | null> {
  const [first, second] = await Promise.all([card(a, 0), card(b, 1)]);
  const svg = battleSvg(a, b, first, second, duel);
  const image = new Image();
  image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(image, 0, 0);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}
