"use client";
import Link from "next/link";

import { useParams } from "next/navigation";
import { useState } from "react";
import { Monoposto } from "./Monoposto";
import { validHandle } from "@/lib/grid";
import "./recovery.css";

export function Recovery({
  kind = "page",
  reset,
}: {
  kind?: "page" | "driver" | "duel" | "retry";
  reset?: () => void;
}) {
  const { username, opponent } = useParams<{
    username?: string;
    opponent?: string;
  }>();
  const [name, set] = useState(() =>
    validHandle(username ?? "") ? username! : "",
  );
  const [rival, changeRival] = useState(() =>
    validHandle(opponent ?? "") ? opponent! : "",
  );

  const duel = kind === "duel";
  const driver = kind === "driver";
  const retry = kind === "retry";
  const clean = name.trim().replace(/^@/, "");
  const other = rival.trim().replace(/^@/, "");
  const ready = validHandle(clean) && (!duel || validHandle(other));
  return (
    <main className="recovery">
      <div className="recovery-inner">
        <Link className="display" href="/">
          GitOne
        </Link>
        <div className="recovery-road" aria-hidden>
          <span>{retry ? "PIT" : "404"}</span>
          <Monoposto paint="#e5bd81" number={retry ? 1 : 4} />
        </div>
        <h1>
          {retry
            ? "Race interrupted"
            : duel
              ? "Duel unavailable"
              : driver
                ? "Driver not found"
                : "Off the track"}
        </h1>
        <p>
          {retry
            ? "We couldn’t load this view. Try again or return to the grid."
            : duel
              ? "We couldn’t find both drivers on GitHub. Check the handles and try again."
              : driver
                ? "Check the GitHub username or look up another driver."
                : "This page doesn’t exist. Look up a driver or return to the grid."}
        </p>
        {retry ? (
          <button onClick={() => (reset ? reset() : location.reload())}>
            Try again
          </button>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (ready)
                location.assign(duel ? `/${clean}/vs/${other}` : `/${clean}`);
            }}
          >
            <input
              required
              maxLength={40}
              aria-label="GitHub username"
              placeholder="GitHub username"
              value={name}
              onChange={(e) => set(e.target.value)}
            />
            {duel && (
              <input
                aria-label="Rival username"
                placeholder="Rival username"
                value={rival}
                onChange={(e) => changeRival(e.target.value)}
                maxLength={40}
                required
              />
            )}
            <button disabled={!ready}>{duel ? "Race" : "Scout"} →</button>
          </form>
        )}
        <Link href="/">← Back to grid</Link>
      </div>
    </main>
  );
}
