"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Monoposto } from "./Monoposto";
import { DriverCard26 } from "./DriverCard26";
import { SAMPLE_CARDS } from "@/lib/racing/samples";
import { classify } from "@/lib/grid";
import { StatRadar } from "./StatRadar";
import { Circuit } from "./Circuit";
import "./tour.css";
import { TrophyCabinet } from "./TrophyCabinet";
const version = "gitone:intro:2026-grid-02";
const chapters = [
  [
    "intro",
    "GitOne is now revamped",
    "Here’s what we added",
    "Take your driver card to GitHub, build a garage and compete for weekly points.",
  ],
  [
    "grid",
    "Pick your rival",
    "Starting grid",
    "Swipe through the cars, switch to wet weather or start a head-to-head. Tap the car above the headline for a reaction test.",
  ],
  [
    "licence",
    "Take it to GitHub",
    "README licence",
    "Your card has sharper lettering and an engraved finish. Open “Embed in your GitHub README” on your report to copy a compact licence with six ratings and an activity chart.",
  ],
  [
    "report",
    "Read your form",
    "Driver report",
    "Hover or tap a sector to isolate it. Compare your career card with current race form, then explore weekly activity and past seasons.",
  ],
  [
    "mobile",
    "Switch views",
    "Mobile report",
    "Tap Card, Data or Awards to move between your driver card, analytics and trophy cabinet without scrolling through the whole report. Try Awards, then tap a trophy.",
  ],
  [
    "garage",
    "Build a garage",
    "History & sync",
    "Save a driver to track daily rating snapshots and weekly race results. Guest saves stay in this browser. Verify your GitHub account in the garage to sync new saves across devices.",
  ],
  [
    "edition",
    "Earn the finish",
    "Special editions",
    "Unlock Endurance with 12 consecutive active weeks, Pit Crew with 100 reviews in a year or Millennium with 1,000 commits in a year.",
  ],
  [
    "points",
    "How points work",
    "10 per day · 70 per week",
    "Earn up to 3 points for activity, 4 for an external public PR opened and merged that week, and 3 for reviewing another author’s public PR. Each reviewed PR counts once.",
  ],
  [
    "weekly",
    "Race the week",
    "Championship",
    "Replay the last full week, day by day. Cars move with the scores. Switch weeks to revisit earlier rounds. On driver cards, restricted activity no longer counts as commits.",
  ],
  [
    "org",
    "Bring your team",
    "Organization weekend",
    "Race an organization’s public members on their GitHub activity across projects. Share the race link so everyone can replay the same round.",
  ],
  [
    "duel",
    "Lights out",
    "Sector replay",
    "Follow both cars from the starting lights to the flag. Pick a sector to rewind the score and see where the lead changed.",
  ],
] as const;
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
function MobileDemo() {
  const [tab, select] = useState("Card");
  return (
    <div className="tour-device">
      <div className="tour-views">
        {["Card", "Data", "Awards"].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => select(t)}>
            {t}
          </button>
        ))}
      </div>
      <div className="tour-device-art" key={tab}>
        {tab === "Card" ? (
          <div style={{ width: 110 }}>
            <DriverCard26 card={SAMPLE_CARDS[0]} eager />
          </div>
        ) : tab === "Data" ? (
          <div className="tour-week">
            {sample.map((r) => (
              <div key={r.login}>
                <span>@{r.login}</span>
                <i style={{ width: (r.score / 70) * 100 + "%" }} />
                <b>{r.score}</b>
              </div>
            ))}
          </div>
        ) : (
          <TrophyCabinet
            driver="torvalds"
            awards={[
              {
                key: "wdc",
                year: 2018,
                reason:
                  "2,197 contributions across commits, pull requests, reviews and issues.",
              },
              {
                key: "wdc",
                year: 2020,
                reason:
                  "2,661 contributions across commits, pull requests and reviews.",
              },
              {
                key: "wdc",
                year: 2022,
                reason:
                  "2,617 contributions across commits, pull requests, reviews and issues.",
              },
              { key: "fastest_lap", reason: "Pace rating: 99 out of 99." },
            ]}
          />
        )}
      </div>
    </div>
  );
}
function Scene({ scene }: { scene: (typeof chapters)[number][0] }) {
  const card = SAMPLE_CARDS[0];
  if (scene === "mobile") return <MobileDemo />;
  if (scene === "licence")
    return (
      <figure className="tour-licence">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/drivers/licence-sample.svg"
          width={740}
          height={216}
          alt="Example GitOne README licence for Torvalds"
        />
        <figcaption>README.md · @torvalds</figcaption>
      </figure>
    );
  if (scene === "points")
    return (
      <div className="tour-week">
        {[
          ["Activity", 3],
          ["External merge", 4],
          ["PR review", 3],
        ].map(([name, value]) => (
          <div key={name}>
            <span>{name}</span>
            <i style={{ width: `${Number(value) * 25}%` }} />
            <b>+{value}</b>
          </div>
        ))}
        <small>Daily limits</small>
      </div>
    );
  if (scene === "report")
    return (
      <div className="tour-radar">
        <StatRadar card={card} size={218} />
      </div>
    );
  if (scene === "weekly")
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
  if (scene === "duel" || scene === "org" || scene === "grid")
    return (
      <div className="tour-cars">
        {scene === "grid" && <Circuit wet paused={false} />}
        {[...Array(scene === "org" ? 4 : scene === "grid" ? 1 : 2)].map(
          (_, i) => (
            <Monoposto
              key={i}
              number={i + 1}
              paint={["#f6c488", "#81c3ed", "#ee7156", "#bec0c4"][i]}
            />
          ),
        )}
      </div>
    );
  return (
    <div className="tour-cards">
      {scene === "intro" && <Circuit wet={false} paused={false} />}
      {(scene === "edition"
        ? [card]
        : [SAMPLE_CARDS[2], SAMPLE_CARDS[1], card]
      ).map((c) => (
        <div key={c.login} className="tour-plate" inert>
          <DriverCard26
            card={c}
            eager
            edition={scene === "edition" ? "Millennium" : undefined}
          />
        </div>
      ))}
      {scene === "edition" && <strong>Millennium</strong>}
    </div>
  );
}
export function Tour() {
  const panel = useRef<HTMLDivElement>(null);
  const [n, step] = useState(0);
  const [open, setOpen] = useState(false);

  const close = useCallback(() => {
    setOpen(false);
    try {
      localStorage.setItem(version, "1");
    } catch {
      /* storage blocked */
    }
    document.documentElement.classList.remove("tour-open");
  }, []);

  useEffect(() => {
    function show() {
      step(0);
      setOpen(true);
      // The body lock and the "hide the page behind" rule cannot rely on :has()
      // in in-app WebViews, so they ride a class instead.
      document.documentElement.classList.add("tour-open");
    }
    window.addEventListener("g1:tour", show);
    try {
      if (location.pathname === "/" && !localStorage.getItem(version)) {
        show();
      }
    } catch {
      /* manual replay remains available */
    }
    return () => {
      window.removeEventListener("g1:tour", show);
      document.documentElement.classList.remove("tour-open");
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") step((v) => Math.min(v + 1, chapters.length - 1));
      if (e.key === "ArrowLeft") step((v) => Math.max(0, v - 1));
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, close]);

  useEffect(() => {
    if (panel.current) panel.current.scrollTop = 0;
  }, [n]);

  const [scene, title, label, body] = chapters[n];
  if (!open) return null;
  // A plain fixed overlay, not <dialog>. The native dialog depends on the top
  // layer and showModal(); in the X and Instagram WebViews it painted behind
  // the page and lost its own background. A positioned div cannot do that.
  return createPortal(
    <div
      className="tour-scrim"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        ref={panel}
        className="grid-tour"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        tabIndex={-1}
      >
      <header>
        <b>GITONE</b>
        <span>
          {String(n + 1).padStart(2, "0")} /{" "}
          {String(chapters.length).padStart(2, "0")}
        </span>
        <button onClick={close}>Skip tour ↗</button>
      </header>
      <div className="tour-wrap" key={n}>
        <div className="tour-art"><Scene scene={scene} /></div>
        <div className="tour-text" aria-live="polite">
          <small>{label}</small>
          <h1 id="tour-title">{title}</h1>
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
      </div>
    </div>,
    document.body,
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
