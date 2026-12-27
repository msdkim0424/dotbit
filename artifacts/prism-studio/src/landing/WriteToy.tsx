import React, { useEffect, useMemo, useRef, useState } from "react";
import { TraceBeads, TraceLines } from "../beads/Trace";
import { LETTERS } from "../session/content";
import { createPen, dotsAlong, fingerAlong, REACH, type Point } from "../session/trace";

const WORD = ["s", "u", "n"];
/** The first letter is already begun, so it is plain what to do. */
const HEAD_START = 9;

/** Run a finger along the dots and beads drop in, in the order a pen would go. Same rules as in the app. */
export function WriteToy() {
  const [turn, setTurn] = useState(0);
  const letter = WORD[turn % WORD.length];
  const strokes = useMemo(() => LETTERS.find((l) => l.letter === letter)!.strokes.map(dotsAlong), [letter]);
  const begun = turn === 0 ? HEAD_START : 0;
  const pen = useMemo(() => {
    const p = createPen(strokes);
    if (begun) {
      const [start, ...rest] = fingerAlong(strokes[0].slice(0, begun));
      p.down(start);
      rest.forEach((at) => p.move(at));
      p.up();
    }
    return p;
  }, [strokes, begun]);
  const [, redraw] = useState(0);
  const svg = useRef<SVGSVGElement | null>(null);
  const timer = useRef(0);

  function at(e: { clientX: number; clientY: number }): Point {
    const m = svg.current!.getScreenCTM()!.inverse();
    return { x: e.clientX * m.a + m.e, y: e.clientY * m.d + m.f };
  }
  function after() {
    redraw((k) => k + 1);
    if (!pen.finished) return;
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setTurn((t) => t + 1), 1500);
  }

  useEffect(() => {
    const el = svg.current!;
    // A swipe that starts on the next bead writes. Anywhere else it scrolls the page, as a parent expects.
    const grab = (e: TouchEvent) => {
      const next = strokes[pen.stroke]?.[pen.next];
      const p = at(e.touches[0]);
      if (next && Math.hypot(next.x - p.x, next.y - p.y) < REACH * 1.5) e.preventDefault();
    };
    el.addEventListener("touchstart", grab, { passive: false });
    return () => el.removeEventListener("touchstart", grab);
  }, [strokes, pen]);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <article className="k-toy k-write">
      <h2>Writing</h2>
      <p>From tracing letters to sentences.</p>
      <svg ref={svg} viewBox="17 38 66 84" role="img" aria-label={`Trace the letter ${letter}`} data-right={pen.finished || undefined}
        onPointerDown={(e) => {
          svg.current!.setPointerCapture(e.pointerId);
          pen.down(at(e));
          after();
        }}
        onPointerMove={(e) => {
          pen.move(at(e));
          if (e.buttons) after();
        }}
        onPointerUp={() => {
          pen.up();
          after();
        }}
        onPointerCancel={() => {
          pen.up();
          after();
        }}>
        <TraceLines />
        <TraceBeads strokes={strokes} stroke={pen.stroke} next={pen.next} />
      </svg>
    </article>
  );
}
