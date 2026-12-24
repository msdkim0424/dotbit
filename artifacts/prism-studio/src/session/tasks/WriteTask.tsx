import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { playTapSound } from "../../lib/sfx";
import { DotPicture } from "../DotPicture";
import { diagnoseWriting, type Item, type StrokeTrace } from "../engine";
import { pause, say } from "../voice";
import { canAnswer, type TaskProps } from "./shared";

interface Point {
  x: number;
  y: number;
}
const GAP = 8.5;
const REACH = 12;
const gapBetween = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);

function dotsAlong(d: string): Point[] {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", d);
  const length = path.getTotalLength();
  if (length < 2) return [path.getPointAtLength(0)].map(({ x, y }) => ({ x, y }));
  const n = Math.round(length / GAP);
  return Array.from({ length: n + 1 }, (_, i) => {
    const { x, y } = path.getPointAtLength((length * i) / n);
    return { x, y };
  });
}

/** A number shown as that many dots, in rows of five. Zero is an empty plate. */
function HowMany({ n }: { n: number }) {
  return (
    <span className="w-[72px] h-[72px] sm:w-[104px] sm:h-[104px] flex flex-wrap content-center justify-center gap-1 sm:gap-1.5 p-1.5"
      role="img" aria-label={n === 0 ? "No dots" : `${n} dots`}>
      {n === 0 ? (
        <i className="block w-12 h-12 sm:w-16 sm:h-16 rounded-full shadow-[inset_0_0_0_3px_var(--color-key-edge)]" />
      ) : (
        Array.from({ length: n }, (_, i) => <i key={i} className="block w-3 h-3 sm:w-4 sm:h-4 rounded-full bg-buddy" />)
      )}
    </span>
  );
}

/** Write a letter or number by running a finger through its dots, in the order a pen would go. */
export function WriteTask({ item, phase, onAnswer, onShown }: TaskProps<Extract<Item, { kind: "write" }>>) {
  const { form, level } = item;
  const strokes = useMemo(() => form.strokes.map(dotsAlong), [form]);
  const svg = useRef<SVGSVGElement | null>(null);
  const fresh = () => ({ stroke: 0, next: 0, near: -1, reached: 0, lifts: 0, down: false, last: null as Point | null, traces: [] as StrokeTrace[], trace: null as StrokeTrace | null });
  const pen = useRef(fresh());
  const [done, setDone] = useState({ stroke: 0, next: 0 });
  const [reveal, setReveal] = useState(false);

  function reset() {
    pen.current = fresh();
    setDone({ stroke: 0, next: 0 });
  }

  useEffect(() => {
    if (phase === "retry" || phase === "final") {
      reset();
      setReveal(true);
    }
    if (phase !== "together") return;
    let live = true;
    void (async () => {
      reset();
      setReveal(true);
      for (let s = 0; s < strokes.length && live; s++) {
        for (let n = 1; n <= strokes[s].length && live; n++) {
          setDone({ stroke: s, next: n });
          await pause(65);
        }
        await pause(350);
      }
      await pause(500);
      if (live) onShown();
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Fewer dots as they improve. If they get stuck, the dots come back.
  useEffect(() => {
    if (reveal) return;
    const id = setTimeout(() => setReveal(true), 9000);
    return () => clearTimeout(id);
  }, [reveal, done]);

  function at(e: React.PointerEvent): Point {
    const m = svg.current!.getScreenCTM()!.inverse();
    return { x: e.clientX * m.a + m.e, y: e.clientY * m.d + m.f };
  }

  function finish(traces: StrokeTrace[]) {
    onAnswer(diagnoseWriting(traces));
  }

  function visit(p: Point) {
    const k = pen.current;
    const dots = strokes[k.stroke];
    if (!dots || !k.trace) return;
    let near = -1;
    let best = REACH;
    dots.forEach((d, i) => {
      const gap = gapBetween(d, p);
      if (gap < best) {
        best = gap;
        near = i;
      }
    });
    if (near !== -1) {
      // Round letters start and end in the same place, so going back from the first dot lands near the last one.
      const loop = dots.length > 3 && gapBetween(dots[0], dots[dots.length - 1]) < GAP;
      const back = loop ? (k.near - near + dots.length - 1) % (dots.length - 1) : k.near - near;
      if (k.near !== -1 && back > 0 && back <= 2) k.trace.reversed += 1;
      k.near = near;
    }
    let moved = false;
    while (k.next < dots.length && gapBetween(dots[k.next], p) < REACH) {
      k.next++;
      moved = true;
    }
    if (moved) {
      playTapSound(Math.floor((k.next / dots.length) * 7));
      setDone({ stroke: k.stroke, next: k.next });
    }
    if (k.next >= dots.length) {
      // Backing up over dots already lit is a wobble, not a wrong direction.
      k.traces.push({ ...k.trace, reversed: 0 });
      k.stroke++;
      k.next = 0;
      k.reached = 0;
      k.lifts = 0;
      k.near = -1;
      k.trace = null;
      k.down = false;
      if (k.stroke >= strokes.length) finish(k.traces);
      else setDone({ stroke: k.stroke, next: 0 });
    } else if (k.trace.reversed >= 3 && k.next <= 2) {
      finish([k.trace]);
      reset();
    }
  }

  function down(e: React.PointerEvent) {
    if (!canAnswer(phase) || pen.current.stroke >= strokes.length) return;
    e.preventDefault();
    svg.current?.setPointerCapture(e.pointerId);
    const k = pen.current;
    const p = at(e);
    const dots = strokes[k.stroke];
    if (!k.trace) {
      const gaps = dots.map((d) => gapBetween(d, p));
      const nearest = gaps.indexOf(Math.min(...gaps));
      // Far from every dot is a stray touch, not a way of writing.
      const onLetter = gaps[nearest] < REACH * 1.6;
      k.trace = { startedAt: onLetter && dots.length > 1 ? nearest / (dots.length - 1) : 0, reversed: 0 };
    }
    k.down = true;
    k.near = -1;
    k.last = p;
    visit(p);
  }

  function move(e: React.PointerEvent) {
    const k = pen.current;
    if (!k.down || !k.last) return;
    const p = at(e);
    const from = k.last;
    // Quick swipes skip pixels, so fill in the line between two reports.
    const steps = Math.max(1, Math.ceil(gapBetween(from, p) / 4));
    for (let i = 1; i <= steps && k.down; i++) {
      visit({ x: from.x + ((p.x - from.x) * i) / steps, y: from.y + ((p.y - from.y) * i) / steps });
    }
    k.last = p;
  }

  function up() {
    const k = pen.current;
    if (!k.down) return;
    k.down = false;
    const trace = k.trace;
    // Lifting without lighting anything new, again and again: they need a hint, not more tries.
    k.lifts = k.next > k.reached ? 0 : k.lifts + 1;
    k.reached = k.next;
    if (k.next === 0) k.trace = null;
    if (trace && ((k.next === 0 && trace.startedAt > 0.6) || k.lifts >= 3)) {
      finish([{ ...trace, lost: k.lifts >= 3 }]);
      reset();
    }
  }

  // iPad Safari scrolls the page under a drawing finger unless touchmove is refused outright.
  useLayoutEffect(() => {
    const el = svg.current;
    const stop = (e: TouchEvent) => e.preventDefault();
    el?.addEventListener("touchmove", stop, { passive: false });
    return () => el?.removeEventListener("touchmove", stop);
  }, []);

  const next = strokes[done.stroke]?.[done.next];
  const every = reveal || level === 1 ? 1 : level === 2 ? 3 : Infinity;
  return (
    <div className="tray flex-1 min-h-[360px] p-3 flex items-center justify-center relative">
      <button type="button" onClick={() => void say(form.word)} disabled={phase === "together"} aria-label={`Hear ${form.word}`}
        className="key key-white session-still p-2 rounded-[1.25rem] absolute top-3 left-3">
        {item.skill === "write-number" ? (
          <HowMany n={Number(form.letter)} />
        ) : (
          <DotPicture picture={form.picture} className="w-[72px] h-[72px] sm:w-[104px] sm:h-[104px]" />
        )}
      </button>
      <svg ref={svg} data-write={form.letter} viewBox="-12 0 124 152" className="h-[min(60dvh,760px)] w-full touch-none select-none"
        role="img" aria-label={`Write the ${item.skill === "write-number" ? "number" : "letter"} ${form.letter}`}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <line x1="-4" x2="104" y1="50" y2="50" stroke="white" strokeWidth="1.2" strokeDasharray="4 4" />
        <line x1="-4" x2="104" y1="110" y2="110" stroke="white" strokeWidth="1.8" />
        {strokes.map((dots, s) =>
          dots.map((d, i) => {
            const isLit = s < done.stroke || (s === done.stroke && i < done.next);
            if (!isLit && i % every !== 0) return null;
            return (
              <circle key={`${s}-${i}`} cx={d.x} cy={d.y} r={isLit ? 4.4 : 2.7}
                fill={isLit ? "var(--buddy)" : s === done.stroke ? "var(--color-ink-3)" : "var(--color-key-edge)"} />
            );
          })
        )}
        {/* Where to go next, on top of everything else */}
        {next && canAnswer(phase) && <circle cx={next.x} cy={next.y} r={6} className="session-next" fill="var(--color-ink)" />}
      </svg>
    </div>
  );
}
