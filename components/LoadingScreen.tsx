"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Monoposto } from "./Monoposto";
import "./formation.css";

export function LoadingScreen({
  login,
  rival,
}: {
  login?: string;
  rival?: string;
}) {
  const params = useParams<{ username?: string; opponent?: string }>();
  const driver = login || params?.username;
  const opponent = rival || params?.opponent;
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timeout = setTimeout(() => setSlow(true), 8500);
    return () => clearTimeout(timeout);
  }, [driver, opponent]);
  return (
    <div className="formation" data-dual={!!opponent}>
      <div className="formation-box">
        <div className="formation-top mono">
          <b>GITONE</b>
          <span>{opponent ? "HEAD TO HEAD" : "DRIVER REPORT"}</span>
        </div>
        <div className="gantry" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => (
            <i key={i} style={{ animationDelay: `${i * 160}ms` }} />
          ))}
        </div>
        <div role="status" className="formation-copy">
          <h1 className="display">{opponent ? "On the grid" : "Scouting"}</h1>
          <p className="mono">
            {driver ? `@${driver}` : "GitHub profile"}
            {opponent && (
              <>
                {" "}
                <b>vs</b> @{opponent}
              </>
            )}
          </p>
        </div>
        <div className="straightaway" aria-hidden>
          <div className="lane">
            <Monoposto paint={opponent ? "#ff816d" : "#dcb478"} number={1} />
          </div>
          {opponent && (
            <div className="lane">
              <Monoposto paint="#78d8ff" number={2} />
            </div>
          )}
        </div>
        <div className="formation-foot">
          <span role="status">
            {slow
              ? "Still waiting for the report"
              : opponent
                ? "Comparing six sectors of GitHub activity"
                : "Reading GitHub activity"}
          </span>
          <button type="button" onClick={() => window.location.assign("/")}>Back to grid ↗</button>
        </div>
      </div>
    </div>
  );
}
