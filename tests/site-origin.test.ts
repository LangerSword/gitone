import { test, expect } from "vitest";
import { localRequest } from "../lib/site-origin";
function check(origin: string, host = "127.0.0.1:3091") {
  return localRequest(
    new Request("http://localhost:3091/api/driver", {
      headers: { host, origin, "Content-Type": "application/json" },
    }),
  );
}
test("preserves browser loopback origin when Next rewrites the URL", () => {
  expect(check("http://127.0.0.1:3091")).toBe(true);
  expect(check("http://localhost:3091", "localhost:3091")).toBe(true);
});
test("rejects other ports, hosts and literal null", () => {
  for (const value of [
    "http://127.0.0.1:3092",
    "http://localhost:3091",
    "null",
    "https://example.com",
  ])
    expect(check(value)).toBe(false);
  expect(check("https://example.com", "example.com")).toBe(false);
});
