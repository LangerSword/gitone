export type WarmKind = "card" | "teaser";

export type ImageCheck =
  | { ok: true; width: number; height: number }
  | { ok: false; reason: string };

// The card plate is 820:540 (see renderCard26.tsx); the browser capture is
// 2x that, so the check is aspect + a sane pixel band rather than one size.
export const CARD_ASPECT = 820 / 540;
const CARD_MIN_WIDTH = 400;
const CARD_MAX_WIDTH = 3600;
const CARD_MAX_PIXELS = 6_000_000;
const TEASER_WIDTH = 1200;
const TEASER_HEIGHT = 630;

export function inspectPng(bytes: Uint8Array): { width: number; height: number } | null {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < 8; i += 1) {
    if (bytes[i] !== signature[i]) return null;
  }
  if (bytes.length < 26) return null;
  // IHDR starts at byte 12: length(4) + "IHDR"(4) + width(4) + height(4).
  if (String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]) !== "IHDR") {
    return null;
  }
  const read32 = (offset: number) =>
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>> 0;
  const width = read32(16);
  const height = read32(20);
  return width > 0 && height > 0 ? { width, height } : null;
}

export function validateWarmPng(kind: WarmKind, bytes: Uint8Array): ImageCheck {
  const dims = inspectPng(bytes);
  if (!dims) return { ok: false, reason: "not a PNG" };

  if (kind === "teaser") {
    return dims.width === TEASER_WIDTH && dims.height === TEASER_HEIGHT
      ? { ok: true, ...dims }
      : {
          ok: false,
          reason: `teaser is ${dims.width}x${dims.height}, expected ${TEASER_WIDTH}x${TEASER_HEIGHT}`,
        };
  }

  const expectedHeight = Math.round(dims.width * CARD_ASPECT);
  const plausible =
    dims.width >= CARD_MIN_WIDTH &&
    dims.width <= CARD_MAX_WIDTH &&
    dims.width * dims.height <= CARD_MAX_PIXELS;
  const aspectOk = Math.abs(dims.height - expectedHeight) <= 2;

  return plausible && aspectOk
    ? { ok: true, ...dims }
    : { ok: false, reason: `card is ${dims.width}x${dims.height}, expected 820:540` };
}