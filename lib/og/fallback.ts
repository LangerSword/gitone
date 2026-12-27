import { publicAssetDataUri } from "@/lib/og/card";
import { PNG_HEADERS } from "@/lib/og/pngCache";

// Branded stand-in for a profile that has never been warmed. On the cold-miss
// path this returns an image instead of a 404, so an unfurl always renders a
// card; the warmer still stores the real render under the same key, and the
// next hit serves that from R2 instead of this fallback.
let fallbackBytes: Buffer | null = null;

export async function ogFallbackResponse(): Promise<Response | null> {
  if (!fallbackBytes) {
    const uri = await publicAssetDataUri("og-root.png");
    if (!uri) return null;
    fallbackBytes = Buffer.from(uri.split(",")[1], "base64");
  }
  return new Response(new Uint8Array(fallbackBytes), {
    headers: { ...PNG_HEADERS, "x-og-cache": "fallback" },
  });
}