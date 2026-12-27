import { cardCacheKey } from "@/lib/og/cardCacheKey";

const LOGIN = /^[a-z0-9][a-z0-9-]{0,38}$/;

export type WarmKind = "card" | "teaser";

export interface WarmParams {
  kind: string;
  login?: string | null;
  a?: string | null;
  b?: string | null;
  country?: string | null;
  team?: string | null;
}

export function readWarmParams(url: URL): WarmParams {
  const get = (name: string) => url.searchParams.get(name) ?? "";
  return {
    kind: get("kind"),
    login: get("login") || null,
    a: get("a") || null,
    b: get("b") || null,
    country: get("country") || null,
    team: get("team") || null,
  };
}

// The one place the write key is derived, so the token and the route can't
// disagree about which object a token authorizes.
export function warmKey(params: WarmParams): string | null {
  const login = (params.login ?? "").toLowerCase();
  const a = (params.a ?? "").toLowerCase();
  const b = (params.b ?? "").toLowerCase();

  if (params.kind === "card" && LOGIN.test(login)) {
    return cardCacheKey(login, params.country, params.team);
  }
  if (params.kind === "teaser" && LOGIN.test(a) && LOGIN.test(b)) {
    return `poster-teaser:v51:${a}/${b}`;
  }
  return null;
}