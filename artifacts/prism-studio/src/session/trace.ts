// Tracing a letter with a finger, without a screen: the dots along each stroke, and a pen that judges where a
// stroke started and which way it went. In plain code, so the rules can be tested. tasks/TraceTasks.tsx draws it.

import type { Diagnosis } from "./engine.ts";

export interface Point {
  x: number;
  y: number;
}
/** Space between dots along a stroke, on the 100 x 150 page. */
export const GAP = 8.5;
/** How near a finger has to come to light a dot. */
export const REACH = 12;
export const gapBetween = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);

/** Points close together along an SVG path made of M, L and C commands (the only ones the letters use). */
function flatten(d: string): Point[] {
  const nums = d.match(/[MLC]|-?[\d.]+/g) ?? [];
  const out: Point[] = [];
  let at: Point = { x: 0, y: 0 };
  let cmd = "M";
  for (let i = 0; i < nums.length; ) {
    if (/[MLC]/.test(nums[i])) cmd = nums[i++];
    const n = (k: number) => Number(nums[i + k]);
    if (cmd === "M") {
      at = { x: n(0), y: n(1) };
      out.push(at);
      i += 2;
      cmd = "L";
    } else if (cmd === "L") {
      const to = { x: n(0), y: n(1) };
      for (let s = 1; s <= 24; s++) out.push({ x: at.x + ((to.x - at.x) * s) / 24, y: at.y + ((to.y - at.y) * s) / 24 });
      at = to;
      i += 2;
    } else {
      const [c1, c2, to] = [{ x: n(0), y: n(1) }, { x: n(2), y: n(3) }, { x: n(4), y: n(5) }];
      for (let s = 1; s <= 64; s++) {
        const t = s / 64;
        const u = 1 - t;
        out.push({
          x: u * u * u * at.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * to.x,
          y: u * u * u * at.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * to.y,
        });
      }
      at = to;
      i += 6;
    }
  }
  return out;
}

/** Evenly spaced dots along one stroke, about GAP apart. A stroke shorter than 2 (the dot on an i) is one dot. */
export function dotsAlong(d: string): Point[] {
  const pts = flatten(d);
  const lengths = [0];
  for (let i = 1; i < pts.length; i++) lengths.push(lengths[i - 1] + gapBetween(pts[i - 1], pts[i]));
  const length = lengths[lengths.length - 1];
  if (length < 2) return [pts[0]];
  const n = Math.round(length / GAP);
  let j = 0;
  return Array.from({ length: n + 1 }, (_, i) => {
    const want = (length * i) / n;
    while (j < lengths.length - 2 && lengths[j + 1] < want) j++;
    const span = lengths[j + 1] - lengths[j] || 1;
    const f = Math.min(1, Math.max(0, (want - lengths[j]) / span));
    return { x: pts[j].x + (pts[j + 1].x - pts[j].x) * f, y: pts[j].y + (pts[j + 1].y - pts[j].y) * f };
  });
}

export interface StrokeTrace {
  /** Which dot of the stroke (0 to 1 along it) was nearest where the finger first landed. */
  startedAt: number;
  /** Dots passed in the wrong order. */
  reversed: number;
  /** They kept lifting off without getting any further along. */
  lost?: boolean;
}

/** Wobbly lines are fine at five. Where a stroke starts and which way it runs is the habit that sticks. */
export function diagnoseWriting(strokes: StrokeTrace[]): Diagnosis {
  if (strokes.some((s) => s.reversed >= 3)) return { correct: false, finding: "backwards" };
  if (strokes.some((s) => s.lost)) return { correct: false, finding: "lost-path" };
  if (strokes.some((s) => s.startedAt > 0.6)) return { correct: false, finding: "starts-low" };
  return { correct: true, finding: "wrote-it" };
}

export interface Pen {
  /** Finger down. Returns a judgement when this touch ends the try. */
  down(p: Point): Diagnosis | null;
  move(p: Point): Diagnosis | null;
  up(): Diagnosis | null;
  /** The stroke being written, and how many of its dots are lit. */
  readonly stroke: number;
  readonly next: number;
  reset(): void;
  /** Every stroke is written. */
  readonly finished: boolean;
  /** Called whenever a dot lights or a stroke is finished, with the dot's place along the stroke (0 to 1). */
  onLit?: (stroke: number, next: number, along: number) => void;
}

/**
 * A pen for one letter. Strokes must be written in order, each from its start: landing far along a stroke
 * and lifting is "starts low", sliding the wrong way is "backwards", and lifting again and again without
 * getting further is "lost".
 */
export function createPen(strokes: Point[][]): Pen {
  const fresh = () => ({ stroke: 0, next: 0, near: -1, reached: 0, lifts: 0, down: false, last: null as Point | null, traces: [] as StrokeTrace[], trace: null as StrokeTrace | null });
  let k = fresh();

  const pen: Pen = {
    get stroke() {
      return k.stroke;
    },
    get next() {
      return k.next;
    },
    get finished() {
      return k.stroke >= strokes.length;
    },
    reset() {
      k = fresh();
    },
    down(p) {
      if (k.stroke >= strokes.length) return null;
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
      return visit(p);
    },
    move(p) {
      if (!k.down || !k.last) return null;
      const from = k.last;
      // Quick swipes skip pixels, so fill in the line between two reports.
      const steps = Math.max(1, Math.ceil(gapBetween(from, p) / 4));
      for (let i = 1; i <= steps && k.down; i++) {
        const d = visit({ x: from.x + ((p.x - from.x) * i) / steps, y: from.y + ((p.y - from.y) * i) / steps });
        if (d) return d;
      }
      k.last = p;
      return null;
    },
    up() {
      if (!k.down) return null;
      k.down = false;
      const trace = k.trace;
      // Lifting without lighting anything new, again and again: they need a hint, not more tries.
      k.lifts = k.next > k.reached ? 0 : k.lifts + 1;
      k.reached = k.next;
      if (k.next === 0) k.trace = null;
      if (trace && ((k.next === 0 && trace.startedAt > 0.6) || k.lifts >= 3)) {
        const d = diagnoseWriting([{ ...trace, lost: k.lifts >= 3 }]);
        k = fresh();
        return d;
      }
      return null;
    },
  };

  function visit(p: Point): Diagnosis | null {
    const dots = strokes[k.stroke];
    if (!dots || !k.trace) return null;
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
    if (moved) pen.onLit?.(k.stroke, k.next, k.next / dots.length);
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
      pen.onLit?.(k.stroke, 0, 0);
      if (k.stroke >= strokes.length) return diagnoseWriting(k.traces);
    } else if (k.trace.reversed >= 3 && k.next <= 2) {
      const d = diagnoseWriting([k.trace]);
      k = fresh();
      return d;
    }
    return null;
  }

  return pen;
}

/** Points a finger passes through, about `step` apart, writing a stroke from its start (or from its end). */
export function fingerAlong(dots: Point[], step = 3, backwards = false): Point[] {
  const path = backwards ? [...dots].reverse() : dots;
  const out: Point[] = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const n = Math.max(1, Math.ceil(gapBetween(path[i - 1], path[i]) / step));
    for (let s = 1; s <= n; s++) out.push({ x: path[i - 1].x + ((path[i].x - path[i - 1].x) * s) / n, y: path[i - 1].y + ((path[i].y - path[i - 1].y) * s) / n });
  }
  return out;
}
