import React from "react";
import type { Point } from "../session/trace";
import beadUrl from "./bead.svg";

/** The line letters sit on, the one that half their height reaches, and for capitals the top one. */
export function TraceLines({ half = 50, top }: { half?: number; top?: number }) {
  return (
    <>
      {top !== undefined && <line className="trace-line" x1="-400" x2="500" y1={top} y2={top} strokeDasharray="3 4" />}
      <line className="trace-line" x1="-400" x2="500" y1={half} y2={half} strokeDasharray="3 4" />
      <line className="trace-line" x1="-400" x2="500" y1="110" y2="110" />
    </>
  );
}

/**
 * The pegs along a letter's strokes, with a bead on every one a finger has reached. The next peg is the big white
 * one. `every` leaves pegs out as a child gets better: 3 shows every third, Infinity only the start of each stroke.
 */
export function TraceBeads({ strokes, stroke, next, every = 1, showNext = true }: {
  strokes: Point[][];
  stroke: number;
  next: number;
  every?: number;
  showNext?: boolean;
}) {
  const dots = strokes.flatMap((points, s) =>
    points.map((p, i) => ({ ...p, key: `${s}-${i}`, on: s < stroke || (s === stroke && i < next), peg: i % every === 0, later: s !== stroke })),
  );
  const goal = showNext ? strokes[stroke]?.[next] : undefined;
  return (
    <>
      {/* Every peg and shadow first, so no bead's shadow falls on the bead beside it. */}
      {dots.map(({ x, y, on, peg, later, key }) =>
        on ? <circle key={key} className="trace-shade" cx={x + 1} cy={y + 1.5} r={4.2} />
          : peg && <circle key={key} className={later ? "trace-later" : "trace-peg"} cx={x} cy={y} r={2} />,
      )}
      {dots.map(({ x, y, on, key }, i) => on && (
        <g key={key} className="trace-bead" style={{ "--i": i } as React.CSSProperties}>
          <circle cx={x} cy={y} r={4.2} fill="var(--color-sun)" />
          <image href={beadUrl} x={x - 4.2} y={y - 4.2} width={8.4} height={8.4} />
        </g>
      ))}
      {goal && <circle className="trace-next" cx={goal.x} cy={goal.y} r={4.4} />}
    </>
  );
}
