import { useId } from "react";

/** Top view, local coordinates measured from the car's centreline. */
export function Monoposto({
  paint,
  number,
}: {
  paint: string;
  number: number;
}) {
  const id = useId().replace(/[^a-z0-9_-]/gi, "");
  const fill = (name: string) => `url(#${id}-${name})`;
  return (
    <svg
      className="monoposto"
      aria-hidden="true"
      viewBox="0 -110 590 220"
      style={{ color: paint }}
    >
      <defs>
        <linearGradient id={`${id}-tire`}>
          {[
            "#080809",
            "#363941",
            "#101115",
            "#22252a",
            "#44484f",
            "#0b0c0f",
          ].map((c, i) => (
            <stop key={i} offset={i / 5} stopColor={c} />
          ))}
        </linearGradient>
        <linearGradient id={`${id}-metal`} x2="0" y2="1">
          {[
            "#34363a",
            "#b0b2bb",
            "#232529",
            "#070809",
            "#52545a",
            "#0e1012",
          ].map((c, i) => (
            <stop key={i} offset={i / 5} stopColor={c} />
          ))}
        </linearGradient>
        <linearGradient id={`${id}-body`} x2="0" y2="1">
          <stop stopColor="#0a0b0d" />
          <stop offset=".09" stopColor="currentColor" />
          <stop offset=".22" stopColor="#faf6ec" />
          <stop offset=".33" stopColor="currentColor" />
          <stop offset=".64" stopColor="currentColor" />
          <stop offset=".92" stopColor="#121417" />
          <stop offset="1" stopColor="currentColor" />
        </linearGradient>
        <radialGradient id={`${id}-lid`} cx=".32" cy=".26" r=".74">
          <stop stopColor="white" />
          <stop offset=".34" stopColor="#d8bb85" />
          <stop offset="1" stopColor="#453023" />
        </radialGradient>
      </defs>
      <path
        d="M49-20H148L193-58H337L356-34V34L337 58H193L148 20H49Z"
        fill="#08090b"
        stroke="#56575c"
      />
      <rect
        x="9"
        y="-68"
        width="57"
        height="136"
        rx="4"
        fill={fill("tire")}
        stroke="#53555a"
      />
      <path d="M15-69V69M54-68V68" stroke="currentColor" strokeWidth="4" />
      <text
        transform="translate(41 0) rotate(-90)"
        textAnchor="middle"
        fill="#fff9ec"
        fontSize="19"
        fontWeight="900"
        letterSpacing="3"
      >
        GITONE
      </text>
      {[-1, 1].map((side) => (
        <g key={side} transform={`scale(1 ${side})`}>
          <path
            d="M65 16L125 81L158 17M371 13L467 80L480 12M418 16L464 77"
            stroke="#060709"
            strokeWidth="9"
            fill="none"
          />
          <path
            d="M65 16L125 81L158 17M371 13L467 80L480 12M418 16L464 77"
            stroke="#7a7e84"
            strokeWidth="1.5"
            fill="none"
          />
          {[78, 421].map((x) => (
            <g key={x} transform={`translate(${x} 63)`}>
              <rect
                width="82"
                height="42"
                rx="10"
                fill={fill("tire")}
                stroke="#5a5b5c"
              />
              <path
                d="M6 4H76M6 38H76"
                stroke="#d1b584"
                strokeWidth="2"
                opacity=".82"
              />
              <path d="M3 10H79M3 31H79" stroke="#050608" opacity=".55" />
            </g>
          ))}
          <path
            d="M535 3L521 100L561 104L583 9Z"
            fill={fill("metal")}
            stroke="#75767b"
          />
          {[0, 10, 20].map((x) => (
            <path
              key={x}
              d={`M${533 + x} 88l16-72`}
              stroke="#070809"
              strokeWidth="6"
            />
          ))}
          <path d="M514 97H564L569 107H514Z" fill="currentColor" />
          <path
            d="M131 18C222 18 216 60 318 55L344 37L316 11Z"
            fill={fill("body")}
            stroke="currentColor"
          />
          <path d="M177 22Q282 56 312 46L333 31L316 20Z" fill="#0c1015" />
          <path
            d="M205 30Q265 48 310 42"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
          />
          {Array.from({ length: 9 }, (_, i) => (
            <path
              key={i}
              d={`M${232 + i * 8} 25l8 10`}
              stroke="#787c80"
              strokeWidth="2"
            />
          ))}
          <path d="M339 19L354 53" stroke="#6b7076" strokeWidth="3" />
          <rect
            x="343"
            y="49"
            width="22"
            height="8"
            rx="3"
            fill="currentColor"
          />
        </g>
      ))}
      <path
        d="M56-7L142-15Q245-38 370-24L563-9Q583 0 563 9L370 24Q245 38 142 15L56 7Z"
        fill={fill("body")}
        stroke="#ffffff60"
      />
      <path d="M56-5L259-17L287 0L259 17L56 5Z" fill={fill("metal")} />
      <path d="M82 0H250" stroke="currentColor" strokeWidth="3" />
      <path d="M269-13L289-22H349Q388 0 349 22H289L269 13Z" fill="#08090d" />
      <circle cx="311" r="17" fill={fill("lid")} />
      <path
        d="M318-14Q332 0 318 14"
        stroke="#0a0c10"
        strokeWidth="8"
        fill="none"
      />
      <path
        d="M300-22Q363-28 365 0Q363 28 300 22M365 0H382"
        stroke="#676a70"
        fill="none"
        strokeWidth="5"
      />
      <path d="M382-11L558 0L382 11Z" fill="#131418" />
      <text
        x="392"
        y="7"
        fill="#fffaf1"
        fontSize="21"
        fontWeight="900"
        fontStyle="italic"
      >
        {String(number).padStart(2, "0")}
      </text>
    </svg>
  );
}
