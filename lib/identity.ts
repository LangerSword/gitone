import "server-only";
import { cookies } from "next/headers";
import { getSession, putSession } from "./grid-store";
export type Identity = { id: number; login: string };
const cookieName = "g1_session";
export const token = () =>
  crypto.randomUUID().replaceAll("-", "") +
  crypto.randomUUID().replaceAll("-", "");
export async function digest(value: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}
export async function cookie(
  key: string,
  value: string,
  maxAge: number,
  secure: boolean,
) {
  (await cookies()).set(key, value, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge,
  });
}
async function key() {
  const t = (await cookies()).get(cookieName)?.value;
  return t && /^[a-f0-9]{64}$/.test(t) ? "sessions/" + (await digest(t)) : null;
}
export async function identity(): Promise<Identity | null> {
  const k = await key();
  if (!k) return null;
  const s = await getSession(k);
  return s?.expires > Date.now() ? s.user : null;
}
export async function signout() {
  const k = await key();
  if (k) await putSession(k, { expires: 0 });
  (await cookies()).delete(cookieName);
}
export async function login(user: Identity, secure: boolean) {
  if (!Number.isSafeInteger(user.id) || user.id <= 0 || !user.login)
    throw Error("Missing user");
  await signout();
  const value = token();
  const ttl = 30 * 86400;
  await putSession("sessions/" + (await digest(value)), {
    user: { id: user.id, login: user.login },
    expires: Date.now() + ttl * 1000,
  });
  await cookie(cookieName, value, ttl, secure);
}
export { localRequest } from "./site-origin";
