import React from "react";
import { dayNumber } from "../session/engine";

/** The last seven days, with a bead for each night played. */
export function Week({ nights, color }: { nights: number[]; color?: string }) {
  const today = dayNumber();
  return (
    <div className="week" style={{ "--lit": color } as React.CSSProperties} role="img"
      aria-label={`Played on ${nights.filter((n) => n > today - 7).length} of the last 7 days`}>
      {Array.from({ length: 7 }, (_, i) => today - 6 + i).map((d) => (
        <span key={d}>
          <i className="well" data-lit={nights.includes(d) || undefined} />
          {new Date(d * 86400000).toLocaleDateString("en-US", { weekday: "narrow", timeZone: "UTC" })}
        </span>
      ))}
    </div>
  );
}
