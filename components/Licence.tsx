"use client";
import { useState } from "react";
export function Licence({ login }: { login: string }) {
  const [open, show] = useState(false);
  const [copied, copy] = useState(false);
  const site =
    process.env.NEXT_PUBLIC_SITE_URL || "https://gitone.langersword.in";
  const link = `/api/licence/${login}`;
  const md = `[![${login} — GitOne driver licence](${site}${link})](${site}/${login})`;
  return (
    <details className="licence" onToggle={(e) => show(e.currentTarget.open)}>
      <summary>Embed in your GitHub README</summary>
      {open && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={link}
            width="740"
            height="216"
            alt={`GitOne driver licence for ${login}`}
          />
          <textarea
            aria-label="GitHub Markdown"
            readOnly
            value={md}
            onFocus={(e) => e.target.select()}
          />
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(md);
                copy(true);
              } catch {
                document
                  .querySelector<HTMLTextAreaElement>(".licence textarea")
                  ?.select();
              }
            }}
          >
            {copied ? "Copied ✓" : "Copy Markdown"}
          </button>
          <a target="_blank" rel="noreferrer" href={link}>
            View full size ↗
          </a>
        </>
      )}
    </details>
  );
}
export function ReportSwitch() {
  const [active, set] = useState("Card");
  return (
    <div className="report-switch" role="group" aria-label="Driver view">
      {["Card", "Data", "Awards"].map((label) => (
        <button
          key={label}
          data-view={label}
          aria-pressed={active === label}
          onClick={() => set(label)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
