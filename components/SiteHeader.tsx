import { GridMenu } from "./Tour";
import Link from "next/link";

function StarMark() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden
      className="transition-transform duration-200 group-hover:scale-110"
    >
      <path d="M8 .9l2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L.8 6.1l5-.7L8 .9z" />
    </svg>
  );
}

function Mark() {
  return (
    <svg aria-hidden width="48" height="26" viewBox="0 0 56 28">
      <path
        fill="currentColor"
        d="M0 23 13 5Q16 1 22 1H55L50 7H22L12 21H26L29 17H20L24 11H41L29 27H4Z"
      />
      <path fill="#dbb780" d="M34 27 47 10H55L42 27Z" />
    </svg>
  );
}

export function SiteHeader({
  stars = null,
  back = false,
  backHref = "/",
  backLabel = "← BACK TO THE GRID",
  right,
}: {
  stars?: number | null;
  back?: boolean;
  backHref?: string;
  backLabel?: string;
  right?: React.ReactNode;
}) {
  return (
    <header
      className="relative z-20 flex-none border-b"
      style={{
        borderColor: "var(--line)",
        boxShadow:
          "inset 0 2px 0 color-mix(in srgb, var(--livery, var(--f1-red)) 60%, transparent)",
      }}
    >
      <nav className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-4 px-5 sm:px-8">
        <div className="flex items-center gap-5">
          <Link
            href="/"
            className="flex min-h-11 items-center gap-3"
            aria-label="gitone home"
          >
            <Mark />
            <span
              className="mono text-[15px] font-extrabold tracking-[0.26em]"
              style={{ color: "var(--ink)" }}
            >
              GITONE
            </span>
          </Link>
          {back && (
            <Link
              href={backHref}
              className="link-quiet hidden sm:inline-flex sm:min-h-11 sm:items-center"
            >
              {backLabel}
            </Link>
          )}
        </div>

        <div className="flex items-center gap-3">
          {right ?? <GridMenu />}
          <a
            href="https://github.com/LangerSword/gitone"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Star gitone on GitHub"
            className="btn btn-ghost btn-pill group h-[42px] gap-2 pl-4 pr-2 text-[13px]"
          >
            <StarMark />
            <span className={stars == null ? "pr-2" : "hidden sm:inline"}>
              Star
            </span>
            {stars != null && (
              <span className="mono rounded-full bg-white/5 px-2 py-1 text-[12px] font-bold leading-none tabular-nums group-hover:bg-white/10">
                {stars.toLocaleString("en-US")}
              </span>
            )}
          </a>
        </div>
      </nav>
    </header>
  );
}
