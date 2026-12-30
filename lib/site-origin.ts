// Next normalizes the loopback hostname in request.url. Keep the exact port
// and browser-facing host for cookies and origin checks, never arbitrary hosts.
export function siteOrigin(req: Request) {
  const url = new URL(req.url);
  const host = req.headers.get("host")?.toLowerCase();
  if (
    /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host ?? "") &&
    ["localhost", "127.0.0.1", "[::1]", "0.0.0.0"].includes(url.hostname)
  ) {
    const local = new URL(`${url.protocol}//${host}`);
    if (local.port === url.port) return local.origin;
  }
  return process.env.GITONE_AUTH_ORIGIN || "https://gitone.langersword.in";
}
export function localRequest(req: Request) {
  const origin = siteOrigin(req);
  return (
    req.headers.get("sec-fetch-site") !== "cross-site" &&
    req.headers.get("origin") === origin &&
    req.headers.get("host")?.toLowerCase() === new URL(origin).host &&
    req.headers.get("content-type")?.split(";")[0].trim() === "application/json"
  );
}
