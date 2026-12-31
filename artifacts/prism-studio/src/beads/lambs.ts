// Nora's lambs. When every bead of her coat has a colour, a white lamb comes out from behind her, and she gives it the coat:
// all 25 beads, one after the other, to the same places in its own wool. It stays next to her, and she starts a new coat.
import { LAYER, noraBeads, WOOL, woolIn } from "./nora.ts";
import type { Spot } from "./paint.ts";
import { COLS, type Pose, ROWS } from "./pose.ts";

export interface Lamb {
  pose: Pose;
  wool: readonly string[];
  /** 0 behind Nora where nobody sees it, 0.5 with its head out, and 1 in its own place. */
  out?: number;
}

/** Where they are on Nora's board, by how many there are: the middle of their feet, and how wide they are. */
type Place = readonly [x: number, y: number, wide: number];
const FOLD: readonly (readonly Place[])[] = [
  [],
  [[2.6, 22.6, 9.4]],
  [[2.6, 22.6, 9.4], [23.9, 22.6, 9.4]],
  [[4.3, 23.4, 8.2], [23.9, 22.6, 9.4], [-0.3, 21.5, 7.4]],
  [[4.3, 23.4, 8.2], [22, 23.4, 8.2], [-0.3, 21.5, 7.4], [26.1, 21.5, 7.4]],
];
/** More than these don't fit next to her. */
export const BESIDE = FOLD.length - 1;

const between = (a: number, b: number, p: number) => a + (b - a) * p;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const ease = (p: number) => p * p * (3 - 2 * p);
/** From 0 to 1 between two moments, gently. */
const rise = (t: number, from: number, to: number) => ease(clamp((t - from) / (to - from)));

/** Lamb number `i` of `all`, next to a Nora `width` wide with the top left corner of her box at x, y. */
export function lambBeads(x: number, y: number, width: number, { pose, wool, out = 1 }: Lamb, i: number, all: number): Spot[] {
  const step = width / COLS;
  const [c, r, wide] = FOLD[Math.min(all, BESIDE)][i % BESIDE];
  const left = c < COLS / 2;
  // Out to the side behind her first, and then round to the front.
  const [hidden, peeking] = left ? [8, 0.2] : [18, 25.8];
  const seen = clamp(out * 2);
  const round = clamp(out * 2 - 1);
  const at = between(between(hidden, peeking, seen), c, round);
  const foot = between(21.6, r, round);
  const layer = out > 0.6 ? LAYER.lambs - (r < 22 ? 0.2 : 0) + i / 100 : LAYER.hiding;
  return noraBeads(x + (at - wide / 2) * step, y + (foot - (wide * ROWS) / COLS) * step, wide * step, { ...pose, bubble: 0 }, wool)
    .map((s) => ({ ...s, layer: layer + (s.layer ?? 0) / 1000 }));
}

/** When the lamb shows its head, when it comes round, when the first bead goes, and how long each one takes. In seconds. */
const HEAD_OUT = 0.9;
const ROUND = 1.75;
const FIRST = 2.5;
const APART = 0.06;
const FLIGHT = 0.62;
/** It has the whole coat. */
export const GIVEN = FIRST + 24 * APART + FLIGHT;
/** And both of them have been happy about it. */
export const GIVING = GIVEN + 1.5;

/** How far out the lamb is, so many seconds after the last bead of the coat went in. It hops as it comes round. */
export const comingOut = (t: number) => rise(t, HEAD_OUT, HEAD_OUT + 0.35) * 0.5 + rise(t, ROUND, ROUND + 0.4) * 0.5;
export const hopsAt = ROUND;
/** How far out it is while it can't wait: a look now and then, and back. */
export const peeking = (t: number) => (rise(t % 8, 2.4, 2.8) - rise(t % 8, 5, 5.3)) * 0.5;

/** How far bead number `n` has got on its way from Nora to the lamb. */
const way = (n: number, t: number) => clamp((t - FIRST - n * APART) / FLIGHT);
/** How many beads have arrived. */
export const arrived = (t: number) => Array.from({ length: 25 }, (_, n) => n).filter((n) => way(n, t) >= 1).length;
/** What is still in Nora's wool, and what is in the lamb's already. */
export const shared = (coat: readonly string[], t: number) => ({
  nora: coat.map((color, n) => (way(n, t) > 0 ? WOOL : color)),
  lamb: coat.map((color, n) => (way(n, t) >= 1 ? color : WOOL)),
});
/** The beads between them, up and over. `from` and `to` are all the beads of Nora and of the lamb. */
export function flying(coat: readonly string[], t: number, from: Spot[], to: Spot[], step: number): Spot[] {
  return coat.flatMap((color, n) => {
    const p = way(n, t);
    if (p <= 0 || p >= 1) return [];
    const [a, b] = [woolIn(from, n), woolIn(to, n)];
    const q = ease(p);
    return [{ x: between(a.x, b.x, q), y: between(a.y, b.y, q) - Math.sin(p * Math.PI) * 4.2 * step, r: between(a.r, b.r, q), color, layer: LAYER.flying }];
  });
}
