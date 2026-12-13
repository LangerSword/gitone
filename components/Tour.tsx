"use client";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Monoposto } from "./Monoposto";
import { DriverCard26 } from "./DriverCard26";
import { SAMPLE_CARDS } from "@/lib/racing/samples";
import { classify } from "@/lib/grid";
import { StatRadar } from "./StatRadar";
import { Circuit } from "./Circuit";
import "./tour.css";
const version = "gitone:intro:2026-grid-01";
const chapters = [
  [
    "GitOne is now revamped",
    "Here’s what we added",
    "A new night circuit, driver garages and a weekly championship. Take a lap through the changes.",
  ],
  [
    "Pick your rival",
    "Starting grid",
    "Browse liveries, switch to wet weather or launch a head-to-head straight from the grid. Tap the car to test your reaction time.",
  ],
  [
    "Read your form",
    "Driver report",
    "Explore the six sectors, scrub weekly activity and compare seasons. Your race form and career card now sit side by side.",
  ],
  [
    "Build a garage",
    "Rating history",
    "Sign in with GitHub to sync drivers across devices. Each new day you save adds a dated snapshot of rating and form.",
  ],
  [
    "Earn the finish",
    "Special editions",
    "Unlock Endurance for 12 active weeks, Pit Crew for 100 reviews in a year or Millennium for 1,000 commits in a year. Find your trophies on the report.",
  ],
  [
    "Race the week",
    "Championship",
    "Enter a GitHub profile. External merges and reviews now earn more than volume alone. Replay Monday through Sunday to see the lead change.",
  ],
  [
    "Bring your team",
    "Organization weekend",
    "Enter an organization to race its public members on their profile activity. Share the race link with your team.",
  ],
  [
    "Lights out",
    "Sector replay",
    "Watch both cars leave the grid, replay each sector and compare career history after the flag.",
  ],
];
// Recorded GitHub contribution counts, 30 Nov – 6 Dec 2026. Never used for live standings.
const sample = classify([
  {
    login: "sindresorhus",
    days: [4, 30, 102, 176, 0, 2, 0],
    impact: {
      merged: [0, 0, 0, 0, 0, 0, 0],
      reviewed: [0, 0, 0, 0, 0, 0, 0],
      limited: false,
    },
  },
  {
    login: "torvalds",
    days: [2, 5, 4, 3, 15, 9, 8],
    impact: {
      merged: [0, 0, 0, 0, 0, 0, 0],
      reviewed: [0, 0, 0, 0, 0, 0, 0],
      limited: false,
    },
  },
  {
    login: "gaearon",
    days: [14, 1, 2, 11, 7, 52, 0],
    impact: {
      merged: [0, 0, 0, 2, 0, 0, 0],
      reviewed: [6, 1, 0, 0, 0, 0, 0],
      limited: false,
    },
  },
]);
function Scene({ n }: { n: number }) {
  const card = SAMPLE_CARDS[0];
  if (n === 2)
    return (
      <div className="tour-radar">
        <StatRadar card={card} size={218} />
      </div>
    );
  if (n === 5)
    return (
      <div className="tour-week">
        {sample.map((r) => (
          <div key={r.login}>
            <span>@{r.login}</span>
            <i style={{ width: (r.score / 70) * 100 + "%" }} />
            <b>{r.score}</b>
          </div>
        ))}
        <small>Weekly results · 30 Nov – 6 Dec 2026</small>
      </div>
    );
  if (n === 7 || n === 6 || n === 1)
    return (
      <div className="tour-cars">
        {n === 1 && <Circuit wet paused={false} />}
        {[...Array(n === 6 ? 4 : n === 1 ? 1 : 2)].map((_, i) => (
          <Monoposto
            key={i}
            number={i + 1}
            paint={["#f6c488", "#81c3ed", "#ee7156", "#bec0c4"][i]}
          />
        ))}
      </div>
    );
  return (
    <div className="tour-cards">
      {n === 0 && <Circuit wet={false} paused={false} />}
      {(n === 4 ? [card] : [SAMPLE_CARDS[2], SAMPLE_CARDS[1], card]).map(
        (c) => (
          <div key={c.login} className="tour-plate" inert>
            <DriverCard26
              card={c}
              eager
              edition={n === 4 ? "Millennium" : undefined}
            />
          </div>
        ),
      )}
      {n === 4 && <strong>Millennium</strong>}
    </div>
  );
}
export function Tour() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [n, step] = useState(0);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = dialog.current!;
    function open() {
      setVisible(true);
      step(0);
      if (!el.open) el.showModal();
    }
    window.addEventListener("g1:tour", open);
    try {
      if (!localStorage.getItem(version)) {
        open();
      }
    } catch {
      /* manual replay remains available */
    }
    return () => window.removeEventListener("g1:tour", open);
  }, []);
  function close() {
    setVisible(false);
    try {
      localStorage.setItem(version, "1");
    } catch {
      /* storage blocked */
    }
    dialog.current?.close();
  }
  const [title, label, body] = chapters[n];
  return (
    <dialog
      ref={dialog}
      className="grid-tour"
      aria-labelledby="tour-title"
      onCancel={close}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") step(Math.min(n + 1, chapters.length - 1));
        if (e.key === "ArrowLeft") step(Math.max(0, n - 1));
      }}
    >
      <header>
        <b>GITONE</b>
        <span>{String(n + 1).padStart(2, "0")} / 08</span>
        <button onClick={close}>Skip tour ↗</button>
      </header>
      <div className="tour-wrap" key={n}>
        <div className="tour-art">{visible && <Scene n={n} />}</div>
        <div className="tour-text" aria-live="polite">
          <small>{label}</small>
          {visible && <h1 id="tour-title">{title}</h1>}
          <p>{body}</p>
        </div>
      </div>
      <footer>
        <button disabled={!n} onClick={() => step(n - 1)}>
          ← Back
        </button>
        <div aria-hidden>
          {chapters.map((c, i) => (
            <i key={c[0]} data-on={i <= n} />
          ))}
        </div>
        <button
          onClick={() => (n === chapters.length - 1 ? close() : step(n + 1))}
        >
          {n === chapters.length - 1
            ? "Enter grid"
            : n
              ? "Next →"
              : "Take a tour"}
        </button>
      </footer>
    </dialog>
  );
}
export function GridMenu() {
  const [show, toggle] = useState(false);
  const menu = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (show) menu.current?.showModal();
  }, [show]);
  return (
    <>
      <button className="open-grid" onClick={() => toggle(true)}>
        Paddock ☰
      </button>
      {show &&
        createPortal(
          <dialog
            className="grid-menu"
            ref={menu}
            onClose={() => toggle(false)}
            aria-label="Paddock"
          >
            <button onClick={() => toggle(false)}>Close ×</button>
            {[
              ["/", "Starting grid"],
              ["/grid/garage", "Driver garage"],
              ["/grid/weekly", "Weekly championship"],
              ["/grid/weekend", "Organization weekend"],
            ].map(([href, text]) => (
              <Link href={href} key={href} onClick={() => toggle(false)}>
                {text} ↗
              </Link>
            ))}
            <button
              onClick={() => {
                menu.current?.close();
                window.dispatchEvent(new Event("g1:tour"));
              }}
            >
              What’s new →
            </button>
          </dialog>,
          document.body,
        )}
    </>
  );
}
