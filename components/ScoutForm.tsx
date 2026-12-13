"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { LoadingScreen } from "./LoadingScreen";
import { ArrowRight } from "lucide-react";
import { HowItWorks } from "./HowItWorks";

export function ScoutForm({
  rival,
  autoFocus = false,
  scoutCount = null,
}: {
  rival?: string;
  autoFocus?: boolean;
  scoutCount?: number | null;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [login, setLogin] = useState("");
  const [target, setTarget] = useState<string | null>(null);

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  const start = (raw: string) => {
    const clean = raw.trim().replace(/^@/, "");
    if (!clean || clean.toLowerCase() === rival?.toLowerCase() || target)
      return;
    setTarget(clean);
    router.push(
      `/${encodeURIComponent(clean)}${rival ? `/vs/${encodeURIComponent(rival)}` : ""}`,
    );
  };

  if (target)
    return createPortal(
      <LoadingScreen login={target} rival={rival} />,
      document.body,
    );

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          start(login);
        }}
        className="flex flex-col gap-2.5 sm:flex-row"
      >
        <div className="relative flex-1">
          <span
            className="mono pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[16px] font-bold"
            style={{ color: "var(--f1-red)" }}
          >
            @
          </span>
          <input
            ref={inputRef}
            value={login}
            onChange={(e) => setLogin(e.target.value)}
            placeholder="github username"
            spellCheck={false}
            autoCapitalize="none"
            autoComplete="off"
            aria-label="GitHub username"
            className="field pl-10"
          />
        </div>
        <button
          type="submit"
          disabled={
            !login.trim() ||
            login.trim().replace(/^@/, "").toLowerCase() ===
              rival?.toLowerCase()
          }
          aria-live="polite"
          className="btn btn-primary btn-lg group w-full sm:w-auto"
        >
          {rival ? "Race" : "Scout"}
          {
            <ArrowRight
              size={20}
              strokeWidth={2.6}
              className="transition-transform duration-200 group-hover:translate-x-1"
              aria-hidden
            />
          }
        </button>
      </form>

      <div
        className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]"
        style={{ color: "var(--faint)" }}
      >
        {rival ? (
          <span
            role="status"
            className="inline-flex min-h-11 items-center text-[var(--ink)]"
          >
            {login.trim().replace(/^@/, "").toLowerCase() ===
            rival.toLowerCase()
              ? "Choose another rival"
              : `Racing @${rival}`}
          </span>
        ) : (
          <span className="inline-flex flex-wrap items-center gap-x-1.5">
            try
            {["torvalds", "sindresorhus"].map((name, i) => (
              <span key={name} className="inline-flex items-center gap-x-1.5">
                {i > 0 && <span aria-hidden>·</span>}
                <button
                  type="button"
                  onClick={() => start(name)}
                  className="link-quiet inline-flex min-h-11 items-center"
                >
                  {name}
                </button>
              </span>
            ))}
            <span aria-hidden>·</span> or your own
          </span>
        )}
        <HowItWorks />
        {scoutCount != null && scoutCount > 0 && (
          <span
            className="mono inline-flex items-baseline gap-1.5 text-[12px]"
            style={{ color: "var(--faint)" }}
          >
            <span className="tabular-nums" style={{ color: "var(--ink)" }}>
              {scoutCount.toLocaleString("en-US")}
            </span>
            cards rated
          </span>
        )}
      </div>
    </div>
  );
}
