import { afterEach, expect, test, vi } from "vitest";
import { GET, POST } from "@/app/api/driver/route";
import { POST as save } from "@/app/api/grid/route";
import { SAMPLE_CARDS } from "@/lib/racing/samples";

// Only the provider, Next cookie jar and persistence are replaced. Exercise
// the real challenge, owner checks, session rotation and garage handlers.
const db = new Map<string, unknown>();
let jar = new Map<string, string>();
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => ({ value: jar.get(k) }),
    set: (k: string, v: string) => jar.set(k, v),
    delete: (k: string) => jar.delete(k),
  }),
}));
vi.mock("@/lib/grid-store", () => ({
  getSession: async (k: string) => db.get(k),
  putSession: async (k: string, v: unknown) => db.set(k, v),
  writeRow: async (k: string, v: unknown) => db.set(k, v),
  history: async () => [],
}));
vi.mock("@/lib/scout", () => ({ scoutCard: async () => SAMPLE_CARDS[0] }));
vi.mock("@/lib/github/tokens", () => ({ pickToken: () => null }));
const req = (payload: object) =>
  new Request("http://localhost:3091/api/driver", {
    method: "POST",
    headers: {
      origin: "http://127.0.0.1:3091",
      host: "127.0.0.1:3091",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
const status = async () =>
  (await GET(new Request("http://localhost:3091/api/driver"))).json();
afterEach(() => {
  vi.unstubAllGlobals();
  db.clear();
  jar.clear();
});
test("two browsers sync only the verified owner; sign out invalidates the session", async () => {
  async function signin(login: string, id: number) {
    const { proof } = await (
      await POST(req({ action: "challenge", name: login }))
    ).json();
    expect(proof).toContain("127.0.0.1:3091");
    const check = () => POST(req({ action: "verify", gist: "a".repeat(32) }));
    let owner = { login: "wrong", id: 999 };
    vi.stubGlobal("fetch", async () =>
      Response.json({
        owner,
        public: true,
        files: { "gitone.txt": { content: proof } },
      }),
    );
    expect((await check()).status).toBe(403);
    owner = { login, id };
    expect((await check()).status).toBe(200);
    expect((await check()).status).toBe(403);
  }
  await signin("driver", 42);
  const first = jar;
  expect((await save(req({ mode: "save", name: "torvalds" }))).status).toBe(
    200,
  );
  jar = new Map();
  await signin("another", 43);
  expect((await status()).saved).toEqual([]);
  jar = new Map();
  await signin("driver", 42);
  expect((await status()).saved[0].card.login).toBe("torvalds");
  await POST(req({ action: "remove", name: "torvalds" }));
  const second = new Map(jar);
  await POST(req({ action: "logout" }));
  jar = second;
  expect((await status()).user).toBeNull();
  jar = first;
  expect((await status()).saved).toEqual([]);
  expect((await status()).user.id).toBe(42);
});
