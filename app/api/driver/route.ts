import { siteOrigin } from "@/lib/site-origin";
import { cookies } from "next/headers";
import {
  identity,
  token,
  digest,
  login,
  signout,
  cookie,
  localRequest,
} from "@/lib/identity";
import { getSession, putSession } from "@/lib/grid-store";
import { validHandle } from "@/lib/grid";
import { NextResponse } from "next/server";
const id = process.env.GITHUB_CLIENT_ID,
  secret = process.env.GITHUB_CLIENT_SECRET,
  site = process.env.GITONE_AUTH_ORIGIN;
const configured = !!(id && secret && site);
const headers = { "User-Agent": "GitOne", Accept: "application/json" };
const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private,no-store" },
  });
const error = (error: string, status = 400) => reply({ error }, status);
const challengeName = "g1_challenge";
export async function GET(req: Request) {
  const url = new URL(req.url);
  const action = url.searchParams.get("action");
  if (!action) {
    const user = await identity();
    const saved = user ? ((await getSession(`owners/${user.id}`)) ?? []) : [];
    return reply({ user, saved, configured });
  }
  if (!configured || siteOrigin(req) !== site)
    return error("GitHub OAuth is not configured for this origin", 503);
  const callback = site + "/api/driver?action=callback";
  const secure = siteOrigin(req).startsWith("https://");
  if (action === "login") {
    const state = token(),
      verifier = token();
    await cookie("g1_flow", state + "." + verifier, 600, secure);
    const target = new URL("https://github.com/login/oauth/authorize");
    target.search = new URLSearchParams({
      client_id: id!,
      redirect_uri: callback,
      state,
      code_challenge: await digest(verifier),
      code_challenge_method: "S256",
    }).toString();
    return NextResponse.redirect(target);
  }
  const jar = await cookies();
  const [state, verifier] = (jar.get("g1_flow")?.value || "").split(".");
  jar.delete("g1_flow");
  const code = url.searchParams.get("code");
  if (
    action !== "callback" ||
    !code ||
    !state ||
    !verifier ||
    state !== url.searchParams.get("state")
  )
    return error("Sign-in expired. Return to the garage and try again.", 403);
  try {
    const exchange = await fetch(
      "https://github.com/login/oauth/access_token",
      {
        method: "POST",
        headers,
        body: new URLSearchParams({
          code,
          client_id: id!,
          client_secret: secret!,
          redirect_uri: callback,
          code_verifier: verifier,
        }),
        cache: "no-store",
      },
    );
    const grant = await exchange.json();
    if (!grant.access_token) throw Error();
    const res = await fetch("https://api.github.com/user", {
      headers: { ...headers, Authorization: `Bearer ${grant.access_token}` },
      cache: "no-store",
    });
    if (!res.ok) throw Error();
    await login(await res.json(), secure);
    return NextResponse.redirect(new URL("/grid/garage", site));
  } catch {
    return error("Sign-in failed. Return to your garage to retry.", 502);
  }
}
export async function POST(req: Request) {
  if (!localRequest(req)) return error("Same-origin request required", 403);
  const { action, name, gist } = (await req.json().catch(() => null)) ?? {};
  const secure = siteOrigin(req).startsWith("https://");
  if (action === "logout") {
    await signout();
    return reply({ ok: true });
  }
  if (action === "remove") {
    const user = await identity();
    if (!user) return error("Sign in first", 401);
    if (typeof name !== "string" || !validHandle(name))
      return error("Invalid driver");
    const k = `owners/${user.id}`;
    await putSession(
      k,
      ((await getSession(k)) ?? []).filter(
        (c: { card: { login: string } }) =>
          c.card.login.toLowerCase() !== name.toLowerCase(),
      ),
    );
    return reply({ ok: true });
  }
  if (action === "challenge") {
    if (typeof name !== "string" || !validHandle(name))
      return error("Enter a GitHub username");
    const browser = token();
    const proof = `Sign in to GitOne at ${siteOrigin(req)} as @${name} / ${token()}`;
    await putSession("proof/" + (await digest(browser)), {
      proof,
      name,
      expires: Date.now() + 600000,
    });
    await cookie(challengeName, browser, 600, secure);
    return reply({ proof });
  }
  if (
    action !== "verify" ||
    typeof gist !== "string" ||
    !/^[a-f0-9]{20,64}$/i.test(gist)
  )
    return error("Enter the gist link or ID");
  const jar = await cookies();
  const browser = jar.get(challengeName)?.value;
  if (!browser) return error("Start a new verification", 403);
  const key = "proof/" + (await digest(browser));
  const check = await getSession(key);
  if (!check || check.expires <= Date.now())
    return error("Verification expired", 403);
  const res = await fetch("https://api.github.com/gists/" + gist, {
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return error("Could not read that public gist", 422);
  const data = await res.json();
  if (
    !data.public ||
    data.owner?.login?.toLowerCase() !== check.name.toLowerCase() ||
    data.files?.["gitone.txt"]?.content?.trim() !== check.proof
  )
    return error("Gist owner, filename or proof did not match", 403);
  await putSession(key, { expires: 0 });
  jar.delete(challengeName);
  await login(data.owner, secure);
  return reply({ ok: true });
}
