import { battleSvg, type Result } from "./og/poster";
export type VersusStageDuel = Result;
async function card(name: string) {
  const response = await fetch(`/${encodeURIComponent(name)}.png?v=12`);
  if (!response.ok) throw Error("Card unavailable");
  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
export async function captureVersusPoster(
  a: string,
  b: string,
  duel?: Result,
): Promise<Blob | null> {
  const [first, second] = await Promise.all([card(a), card(b)]);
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
