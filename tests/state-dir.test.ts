import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { stateDir, stateFile } from "../scripts/state-dir.mjs";

let tmp: string;

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), "gitone-state-"));
});

afterEach(() => {
  rmSync(tmp, { recursive: true, force: true });
});

describe("stateDir", () => {
  it("defaults to ~/.local/state/gitone", () => {
    expect(stateDir({ HOME: join(tmp, "home") })).toBe(
      join(tmp, "home", ".local", "state", "gitone"),
    );
  });

  it("honours XDG_STATE_HOME", () => {
    expect(stateDir({ XDG_STATE_HOME: join(tmp, "state") })).toBe(
      join(tmp, "state", "gitone"),
    );
  });

  it("lets GITONE_STATE_DIR override XDG_STATE_HOME", () => {
    expect(
      stateDir({ XDG_STATE_HOME: join(tmp, "xdg"), GITONE_STATE_DIR: join(tmp, "explicit") }),
    ).toBe(join(tmp, "explicit", "gitone"));
  });
});

describe("stateFile", () => {
  it("points outside the worktree and creates the state directory", () => {
    const file = stateFile(".warm-v12.json", { env: { GITONE_STATE_DIR: join(tmp, "state") } });
    expect(file).toBe(join(tmp, "state", "gitone", ".warm-v12.json"));
    expect(existsSync(join(tmp, "state", "gitone"))).toBe(true);
    expect(existsSync(file)).toBe(false);
  });

  it("migrates a legacy state file once and keeps existing new state", () => {
    const legacy = join(tmp, "scripts", ".warm-state.json");
    mkdirSync(join(tmp, "scripts"), { recursive: true });
    writeFileSync(legacy, '["torvalds"]');
    const env = { GITONE_STATE_DIR: join(tmp, "state") };

    const first = stateFile(".warm-v12.json", { legacy, env });
    expect(readFileSync(first, "utf8")).toBe('["torvalds"]');

    writeFileSync(first, '["new"]');
    const second = stateFile(".warm-v12.json", { legacy, env });
    expect(second).toBe(first);
    expect(readFileSync(second, "utf8")).toBe('["new"]');
  });

  it("does not read legacy state when the new file already exists", () => {
    const env = { GITONE_STATE_DIR: join(tmp, "state") };
    const file = stateFile(".og-warm-v21.json", { env });
    writeFileSync(file, '["done"]');

    const legacy = join(tmp, "scripts", ".og-warm-state.json");
    mkdirSync(join(tmp, "scripts"), { recursive: true });
    writeFileSync(legacy, '["stale"]');
    expect(readFileSync(stateFile(".og-warm-v21.json", { legacy, env }), "utf8")).toBe('["done"]');
  });
});