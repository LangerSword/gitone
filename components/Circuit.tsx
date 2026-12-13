"use client";
import { useId, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./circuit.css";

const route =
  "M 50 365 L 103 139 Q 109 113 138 109 L 473 42 Q 507 35 525 56 L 559 100 Q 572 115 561 134 L 536 179 Q 529 195 545 204 L 613 235 Q 650 251 636 289 L 590 427 Q 577 465 537 465 L 300 465 Q 269 465 255 436 L 225 385 Q 214 365 192 377 L 102 417 Q 37 445 50 365 Z";
export function Circuit({ wet, paused }: { wet: boolean; paused: boolean }) {
  const uid = useId().replace(/[^a-z0-9]/gi, "");
  const scene = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = scene.current!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      if (document.hidden || paused || reduce.matches) svg.pauseAnimations();
      else svg.unpauseAnimations();
    };
    sync();
    reduce.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      reduce.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [paused]);
  return (
    <div className="night-course" data-wet={wet} data-stop={paused} aria-hidden>
      <svg viewBox="0 0 690 510" ref={scene} preserveAspectRatio="none">
        <defs>
          <path id={`${uid}-loop`} d={route} />
          <linearGradient id={`${uid}-beam`}>
            <stop stopColor="#fff" stopOpacity=".8" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g fill="none" strokeLinejoin="round">
          <use
            href={`#${uid}-loop`}
            stroke="currentColor"
            strokeWidth="38"
            opacity=".13"
          />
          <use
            href={`#${uid}-loop`}
            stroke="currentColor"
            strokeWidth="26"
            opacity=".45"
          />
          <use href={`#${uid}-loop`} stroke="#131619" strokeWidth="24" />
          <use
            href={`#${uid}-loop`}
            stroke="#ffefd9"
            strokeWidth="1.5"
            strokeDasharray="4 7"
            opacity=".45"
          />
          <path
            d="M96 134L103 115 127 102M594 435L580 467 549 472M620 232L647 244 650 272"
            stroke="#dd6457"
            strokeWidth="6"
            strokeDasharray="6 5"
          />
          <path
            d="M310 486h220M310 493h210"
            stroke="currentColor"
            strokeWidth="4"
            strokeDasharray="12 3"
            opacity=".42"
          />
        </g>
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <animateMotion
              rotate="auto"
              dur={`${(wet ? 16 : 11) + i * 0.62}s`}
              begin={`${-i * 2.7}s`}
              repeatCount="indefinite"
              path={route}
            />
            <g transform={`translate(0 ${i % 2 ? 5 : -5})`}>
              <path
                d="M5-1L50-10V10L5 1Z"
                fill={`url(#${uid}-beam)`}
                opacity=".27"
              />
              <path
                d="M-9 0h-24"
                stroke="#e65f47"
                opacity=".42"
                strokeWidth="2"
              />
              <path
                d="M-7-4v8M5-4v8M-10-4v8"
                stroke="#050608"
                strokeWidth="4"
              />
              <path
                d="M-9-3H0L11 0 0 3H-9Z"
                fill={["#ff795f", "#e8cd98", "#7eb8ff", "#efece6"][i]}
              />
              <circle cx="-10" r="1.6" fill="#ff6648" />
            </g>
          </g>
        ))}
      </svg>
      {wet && <div className="spray" />}
    </div>
  );
}

export function LightsOut({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [lights, setLights] = useState(0);
  const [result, setResult] = useState("");
  const [best, setBest] = useState<number>();
  const go = useRef(0);
  const timers = useRef<number[]>([]);
  function clear() {
    timers.current.forEach(window.clearTimeout);
    timers.current = [];
  }
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => {
      clear();
      el.close();
    };
  }, []);
  function hit() {
    if (lights === 0) {
      setResult("");
      setLights(1);
      go.current = 0;
      for (let i = 2; i <= 5; i++)
        timers.current.push(
          window.setTimeout(() => setLights(i), 450 * (i - 1)),
        );
      timers.current.push(
        window.setTimeout(
          () => {
            go.current = performance.now();
            setLights(6);
          },
          2400 + Math.random() * 2400,
        ),
      );
      return;
    }
    clear();
    setLights(0);
    if (!go.current) {
      setResult("Jump start");
      return;
    }
    const ms = Math.round(performance.now() - go.current);
    setResult(`${ms} ms`);
    let record = Math.min(ms, best ?? Infinity);
    try {
      record = Math.min(
        record,
        Number(localStorage.getItem("g1-reaction")) || Infinity,
      );
      localStorage.setItem("g1-reaction", String(record));
    } catch {
      /* Session-only if storage is blocked. */
    }
    setBest(record);
  }
  return createPortal(
    <dialog
      ref={dialog}
      className="start-test"
      onCancel={close}
      aria-labelledby="game-title"
    >
      <button
        className="exit-test"
        onClick={close}
        aria-label="Close challenge"
      >
        ×
      </button>
      <h2 id="game-title" className="display">
        Lights out
      </h2>
      <p>Tap when all five lights go dark</p>
      <div className="test-lights" aria-hidden>
        {[1, 2, 3, 4, 5].map((n) => (
          <i data-lit={n <= lights && lights < 6} key={n} />
        ))}
      </div>
      <strong role="status">
        {result || (lights === 6 ? "Go!" : lights ? "Hold" : "Ready")}
      </strong>
      <button
        className="launch-test"
        onClick={hit}
        onKeyDown={(e) => {
          if (e.repeat) e.preventDefault();
        }}
      >
        {lights ? "Launch" : result ? "Try again" : "Start"}
      </button>
      <small>{best ? `Personal best · ${best} ms` : "Reaction test"}</small>
    </dialog>,
    document.body,
  );
}
