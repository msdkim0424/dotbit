// Deb's own name is the trouble with b and d: turn both of them round, and it is a bed.
import React, { useEffect, useRef, useState } from "react";
import { isCalm } from "../beads/buddy";
import { LiveBuddy } from "../beads/LiveBuddy";
import { LETTERS } from "../session/letters";

/** How long she stands on her name before she goes to bed. */
const AWAKE = 2200;
const strokes = (name: string) => LETTERS.find((l) => l.letter === name)!.strokes;
/** With posts twice as high as the small letters, as in a handwriting book. */
const tall = (name: string) => strokes(name).map((s) => s.replace(" 12 ", " -10 "));

const Letter = ({ paths, x, turns }: { paths: string[]; x: number; turns?: boolean }) => (
  <g transform={`translate(${x} 0)`}>
    <g className={turns ? "bed-turn" : undefined}>{paths.map((d) => <path key={d} d={d} />)}</g>
  </g>
);

/** Press it, and she is up again. */
export function Bed() {
  const [asleep, setAsleep] = useState(isCalm);
  const timer = useRef(0);
  useEffect(() => {
    if (!isCalm()) timer.current = window.setTimeout(() => setAsleep(true), AWAKE);
    return () => clearTimeout(timer.current);
  }, []);
  return (
    <button type="button" className="bed" data-asleep={asleep || undefined} aria-label={asleep ? "Deb is asleep in her bed. Wake her up" : "Deb is awake. Send her to bed"}
      onClick={() => {
        clearTimeout(timer.current);
        setAsleep(!asleep);
      }}>
      <svg viewBox="15 -18 229 137" aria-hidden="true">
        <rect className="bed-pillow" x="83" y="-4" width="94" height="44" rx="15" />
      </svg>
      <span className="bed-deb"><LiveBuddy who="mochi" mood={asleep ? "asleep" : "idle"} first /></span>
      <svg viewBox="15 -18 229 137" aria-hidden="true">
        <g className="bed-blanket">
          <path fill="#fcd9df" d="M24 45V31C48 31 78 22 100 22H160C182 22 212 31 236 31V45Z" />
          <path fill="var(--color-pink)" d="M24 45V37C48 37 78 28 100 28H160C182 28 212 37 236 37V45Z" />
        </g>
        <g fill="none" stroke="currentColor" strokeWidth="17" strokeLinecap="round" strokeLinejoin="round">
          <Letter paths={tall("b")} x={0} turns />
          <Letter paths={strokes("e")} x={80} />
          <Letter paths={tall("d")} x={159} turns />
        </g>
      </svg>
    </button>
  );
}
