// Shared home for the warmers' local runtime state.
//
// Warm state is runtime data, not source. Keeping it in the worktree makes
// every run show up as `git status` noise and can conflict in review, so it
// lives outside the repo by default:
//
//   $GITONE_STATE_DIR        explicit override (CI, multiple checkouts)
//   $XDG_STATE_HOME          XDG spec
//   ~/.local/state           default
//
// A legacy state file still sitting in scripts/ is migrated once on first use,
// so an existing warm is not lost.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

/** @typedef {{ [key: string]: string | undefined }} Env */

/**
 * Resolve the state directory: GITONE_STATE_DIR, else XDG_STATE_HOME, else
 * ~/.local/state. Always the `gitone` subdirectory.
 * @param {Env} [env]
 * @returns {string}
 */
export function stateDir(env = process.env) {
  const base =
    env.GITONE_STATE_DIR ||
    env.XDG_STATE_HOME ||
    join(env.HOME || homedir(), ".local", "state");
  return join(base, "gitone");
}

/**
 * Resolve a state file inside the state directory, creating it if needed, and
 * optionally migrating a legacy file out of scripts/ once.
 * @param {string} name
 * @param {{ legacy?: string | null, env?: Env }} [options]
 * @returns {string}
 */
export function stateFile(name, { legacy = null, env = process.env } = {}) {
  const file = join(stateDir(env), name);
  mkdirSync(dirname(file), { recursive: true });
  if (legacy && !existsSync(file) && existsSync(legacy)) copyFileSync(legacy, file);
  return file;
}