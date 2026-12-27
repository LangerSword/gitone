"use client";

import { useEffect } from "react";
import { toBlob } from "html-to-image";
import { captureNode } from "@/lib/capture";
import { captureVersusPoster } from "@/lib/versusCapture";

// Warm the share image from the live DOM after a quiet moment. The browser
// does the rasterisation; the Worker only stores the bytes. This makes the
// normal view-then-share flow show real artwork on the first unfurl.
export function WarmOnView({
  kind,
  login,
  a,
  b,
  country,
  team,
  selector,
  exclude = "[data-export-exclude]",
  delay = 1800,
}: {
  kind: "card" | "teaser";
  login?: string;
  a?: string;
  b?: string;
  country?: string | null;
  team?: string | null;
  selector: string;
  exclude?: string;
  delay?: number;
}) {
  useEffect(() => {
    let alive = true;

    const run = async () => {
      let node: HTMLElement | null = null;
      for (let i = 0; i < 20 && !node && alive; i += 1) {
        node = document.querySelector<HTMLElement>(selector);
        if (!node) await new Promise((r) => setTimeout(r, 350));
      }
      if (!node || !alive) return;
      try {
        // Repeat visits reuse a locally cached composed PNG: no image decode,
        // no canvas work. This only speeds the client warm — chat crawlers
        // still get their bytes from R2, which is the authoritative store.
        const cacheKey = kind === "teaser" ? `/__preview/teaser/${a}/${b}` : null;
        const store = cacheKey && typeof caches !== "undefined"
          ? await caches.open("gitone-previews-v2").catch(() => null)
          : null;
        let blob: Blob | null = null;
        if (store && cacheKey) {
          const hit = await store.match(cacheKey).catch(() => null);
          if (hit) blob = await hit.blob();
        }
        if (!blob) {
          // The teaser composes from warmed card PNGs, which are cold on a
          // cache miss. Fall back to the live DOM so the warm still lands a
          // real image in R2 instead of erroring out.
          if (kind === "teaser") {
            try {
              blob = await captureVersusPoster(a ?? "", b ?? "");
            } catch {
              blob = null;
            }
          }
          if (!blob) {
            blob = await captureNode(node, (clone) =>
              toBlob(clone, { pixelRatio: 2, cacheBust: true, backgroundColor: undefined }),
              { exclude },
            );
          }
          if (blob && store && cacheKey) {
            await store.put(cacheKey, new Response(blob, { headers: { "Content-Type": "image/png" } })).catch(() => {});
          }
        }
        if (!blob || !alive) return;
        const variant = country || team
          ? `&country=${encodeURIComponent(country ?? "")}&team=${encodeURIComponent(team ?? "")}`
          : "";
        const qs =
          kind === "card"
            ? `kind=card&login=${encodeURIComponent(login ?? "")}${variant}`
            : `kind=teaser&a=${encodeURIComponent(a ?? "")}&b=${encodeURIComponent(b ?? "")}`;
        // The write endpoint requires a short-lived token scoped to this exact
        // key, so mint one here; the token endpoint is public by design (warm
        // is anonymous) and expires in a minute.
        const tokenRes = await fetch(`/api/cache-image-token?${qs}`, { cache: "no-store" });
        if (!tokenRes.ok) throw new Error(`token ${tokenRes.status}`);
        const { token } = (await tokenRes.json()) as { token: string };
        await fetch(`/api/cache-image?${qs}`, {
          method: "POST",
          headers: { "Content-Type": "image/png", Authorization: `Bearer ${token}` },
          body: blob,
        });
      } catch (e) {
        // warming is best-effort — never touch the visible UI, but leave a
        // reason in the console so a broken warm is not indistinguishable
        // from "nobody visited yet".
        console.error("[warm] client capture failed:", e);
      }
    };

    const timer = setTimeout(() => {
      const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
      if (idle) idle(run, { timeout: 4000 });
      else run();
    }, delay);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [kind, login, a, b, country, team, selector, exclude, delay]);

  return null;
}
