import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Snapshot } from "./grid";
interface Store {
  get(key: string): Promise<{ text(): Promise<string> } | null>;
  put(
    key: string,
    value: string,
    options: { customMetadata?: { data: string } },
  ): Promise<unknown>;
  list(opts: {
    prefix: string;
    include: string[];
    cursor?: string;
  }): Promise<{
    truncated: boolean;
    cursor?: string;
    objects: { customMetadata?: { data?: string } }[];
  }>;
}
function bucket() {
  if (
    typeof navigator === "undefined" ||
    !navigator.userAgent.includes("Cloudflare-Workers")
  )
    return null;
  const { env } = getCloudflareContext();
  const b = (env as unknown as { GITONE_PNGS: Store }).GITONE_PNGS;
  if (!b) throw new Error("Missing race store");
  return b;
}
const base = "championship/v1/";
async function local() {
  const fs = await import("node:fs/promises");
  return { fs, dir: process.cwd() + "/.wrangler/g1/" + base };
}
export async function writeRow(key: string, row: unknown) {
  const b = bucket();
  const data = JSON.stringify(row);
  if (b) {
    await b.put(base + key, data, { customMetadata: { data } });
    return;
  }
  const { fs, dir } = await local();
  await fs.mkdir(dir + key.slice(0, key.lastIndexOf("/")), { recursive: true });
  const tmp = dir + key + "." + crypto.randomUUID() + ".tmp";
  await fs.writeFile(tmp, data);
  await fs.rename(tmp, dir + key + ".json");
}
export async function readRows<T>(prefix: string): Promise<T[]> {
  const b = bucket();
  const result: T[] = [];
  if (b) {
    let cursor: string | undefined;
    do {
      const page = await b.list({
        prefix: base + prefix + "/",
        include: ["customMetadata"],
        cursor,
      });
      for (const obj of page.objects) {
        if (obj.customMetadata?.data)
          result.push(JSON.parse(obj.customMetadata.data));
      }
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);
    return result;
  }
  const { fs, dir } = await local();
  const path = dir + prefix + "/";
  let files: string[];
  try {
    files = await fs.readdir(path);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
  for (const name of files.filter((n) => n.endsWith(".json")))
    result.push(JSON.parse(await fs.readFile(path + name, "utf8")));
  return result;
}
export async function history(login: string) {
  return (await readRows<Snapshot>("garage/" + login.toLowerCase())).sort(
    (a, b) => a.date.localeCompare(b.date),
  );
}

export async function getSession(key: string) {
  const b = bucket();
  if (b) {
    const obj = await b.get(base + key);
    return obj ? JSON.parse(await obj.text()) : null;
  }
  const { fs, dir } = await local();
  try {
    return JSON.parse(await fs.readFile(dir + key + ".json", "utf8"));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}
export async function putSession(key: string, data: unknown) {
  const b = bucket();
  if (b) await b.put(base + key, JSON.stringify(data), {});
  else await writeRow(key, data);
}
