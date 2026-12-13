"use client";
import { Circuit, LightsOut } from "./Circuit";
import { Monoposto } from "./Monoposto";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { SAMPLE_CARDS as cards } from "@/lib/racing/samples";
import { MiniCard } from "./MiniCard";

import { ScoutForm } from "./ScoutForm";
import { STATS, STAT_LABELS, STAT_NAMES } from "@/lib/racing/constants";

export function Grid({
  children,
  scoutCount,
}: {
  children: ReactNode;
  scoutCount: number | null;
}) {
  const [wet, setWet] = useState(false);
  const [game, setGame] = useState(false);
  const [race, setRace] = useState(false);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(0);
  const [paused, pause] = useState(false);
  const [hover, setHover] = useState(false);
  const rolling = !paused && !race && !hover && !game;
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    if (!rolling || reduce.matches) return;
    const timer = setInterval(() => {
      if (document.hidden || reduce.matches) return;
      setDirection(1);
      setIndex((i) => (i + 1) % cards.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [rolling]);
  const start = useRef<number | null>(null);
  function move(step: number) {
    pause(true);
    setDirection(step);
    setIndex((i) => (i + step + cards.length) % cards.length);
  }
  const at = (offset: number) =>
    cards[(index + offset + cards.length) % cards.length];
  return (
    <section className="lineup" data-rolling={rolling}>
      {game && <LightsOut close={() => setGame(false)} />}
      <div
        className="entry"
        onFocusCapture={(e) => {
          if (e.target.tagName === "INPUT") pause(true);
        }}
      >
        <button
          className="show-car"
          aria-label="Lights out reaction challenge"
          onClick={() => setGame(true)}
        >
          <Monoposto paint={at(0).constructor.color} number={at(0).number} />
        </button>
        <div className="tag mono">
          Driver cards /{" "}
          <button
            title="Change track conditions"
            aria-pressed={wet}
            onClick={() => setWet(!wet)}
          >
            {wet ? "Wet track" : "Dry track"}
          </button>
        </div>
        {children}
        <div className="modes mono" role="group" aria-label="Scouting mode">
          <button aria-pressed={!race} onClick={() => setRace(false)}>
            My card
          </button>
          <button aria-pressed={race} onClick={() => setRace(true)}>
            Head to head
          </button>
        </div>
        <ScoutForm
          scoutCount={scoutCount}
          rival={race ? at(0).login : undefined}
        />
      </div>
      <div
        className="deck"
        style={{ "--paint": at(0).constructor.color } as React.CSSProperties}
      >
        <Circuit wet={wet} paused={paused || game} />
        <div
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") setHover(true);
          }}
          onPointerLeave={() => setHover(false)}
          onFocusCapture={() => pause(true)}
          className="stack"
          data-step={direction}
          style={{ touchAction: "pan-y pinch-zoom" }}
          onPointerDown={(e) => {
            if (e.pointerType === "touch") start.current = e.clientX;
          }}
          onPointerCancel={() => {
            start.current = null;
          }}
          onPointerUp={(e) => {
            const x = start.current;
            start.current = null;
            if (x !== null && Math.abs(e.clientX - x) > 40)
              move(x > e.clientX ? 1 : -1);
          }}
        >
          {[-1, 1, 0].map((n) => (
            <div key={at(n).login} className={`slot pos${n}`} inert={n !== 0}>
              <MiniCard card={at(n)} width={320} priority />
            </div>
          ))}
        </div>
        <div className="selector mono">
          <button aria-label="Previous driver" onClick={() => move(-1)}>
            <ArrowLeft size={19} />
          </button>
          <span aria-live={rolling ? "off" : "polite"}>
            @{at(0).login}
            <small>
              Sample {index + 1} / {cards.length} · Nov 2026
            </small>
          </span>
          {
            <button
              className="play-toggle"
              aria-label={paused ? "Play showcase" : "Pause showcase"}
              onClick={() => pause(!paused)}
            >
              {paused ? <Play size={14} /> : <Pause size={14} />}
            </button>
          }
          <button aria-label="Next driver" onClick={() => move(1)}>
            <ArrowRight size={19} />
          </button>
        </div>
        <div className="splits mono" aria-label="Sample driver ratings">
          {STATS.map((k) => (
            <div key={k} title={STAT_NAMES[k]}>
              <span>{STAT_LABELS[k]}</span> {at(0).stats[k]}
              <i style={{ transform: `scaleX(${at(0).stats[k] / 100})` }} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
