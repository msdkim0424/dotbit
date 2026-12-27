// The four buddies as beads. Their shapes are the grids in species.ts.

import { SPECIES_META, SPRITE_COLS } from "./species";
import { GROUND } from "../lib/ground";
import type { SpeciesKey } from "../lib/types";
import { INK, type Spot } from "./paint";

export const EVERYONE: SpeciesKey[] = ["pip", "mochi", "bibo", "lumi"];

/** The ground each buddy stands out on. index.html has these too, for the first paint. */
export const BUDDY_GROUND: Record<SpeciesKey, string> = { bibo: GROUND.sun, lumi: GROUND.pink, mochi: GROUND.sky, pip: GROUND.pink };

// A closed eyelid: the buddy's own colour in deep shade, so it shows on a dark ground too.
const LID: Record<SpeciesKey, string> = { pip: "#0c6b4a", mochi: "#8f3127", bibo: "#1f4f96", lumi: "#8a5f00" };

/** How much of the space between two bead centres a bead fills. */
export const SNUG = 0.485;

export interface Face {
  shut?: boolean;
  /** Mouth open, for a moment while it talks. */
  talk?: boolean;
  /** Which way the eyes look: left or right of the buddy, above or below it. */
  look?: { x: number; y: number };
  /** What the eyes and the mouth are made of. */
  ink?: string;
}
/** Eyes and a mouth that still show against the night. */
export const NIGHT_INK = "#474b58";

/** A buddy `width` wide with its top left corner at x, y. Always the same beads in the same order. */
export function buddyBeads(species: SpeciesKey, x: number, y: number, width: number, { shut, talk, look, ink = INK }: Face = {}): Spot[] {
  const { grid, color, glow } = SPECIES_META[species];
  const step = width / SPRITE_COLS;
  const isEye = (c: number, r: number) => "25".includes(grid[r]?.[c] ?? "-");
  const spots: Spot[] = [];
  grid.forEach((row, r) =>
    [...row].forEach((part, c) => {
      if (part === ".") return;
      let fill = part === "1" ? color : part === "4" ? glow : part === "3" && talk ? "#ffffff" : ink;
      if (isEye(c, r)) {
        // An eye is two by two beads. Shut, only the bottom two show. Open, one is a glint on the side they look to.
        const left = isEye(c + 1, r);
        const top = isEye(c, r + 1);
        if (shut) fill = top ? color : LID[species];
        else if (left === ((look?.x ?? -1) <= 0) && top === ((look?.y ?? -1) <= 0)) fill = "#ffffff";
      }
      spots.push({ x: x + (c + 0.5) * step, y: y + (r + 0.5) * step, r: step * SNUG, color: fill });
    }),
  );
  return spots;
}

/** Blinks now and then, with a small jump on every third blink. Returns how to stop it. */
export function blinking(face: Face, redraw: () => void, jump: () => void): () => void {
  let timer = 0;
  let blinks = 0;
  const open = () => {
    face.shut = false;
    redraw();
    timer = window.setTimeout(shut, 2200 + Math.random() * 2600);
  };
  const shut = () => {
    face.shut = true;
    redraw();
    if (++blinks % 3 === 0) jump();
    timer = window.setTimeout(open, 140);
  };
  timer = window.setTimeout(shut, 1600 + Math.random() * 1800);
  return () => clearTimeout(timer);
}

export const isCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
