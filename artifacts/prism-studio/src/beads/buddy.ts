// The four buddies. A body is the grid in species.ts in small solid beads, which close up into one soft shape. The face
// goes on top: round eyes low down and a small smile. Bigger beads with holes, and faces made of a few black ones,
// looked frightening.

import { SPECIES_META, SPRITE_COLS, SPRITE_ROWS } from "./species";
import { GROUND } from "../lib/ground";
import type { SpeciesKey } from "../lib/types";
import { disc, type Draw, INK, type Spot } from "./paint";

export const EVERYONE: SpeciesKey[] = ["pip", "mochi", "bibo", "lumi"];

/** The ground each buddy stands out on. index.html has these too, for the first paint. */
export const BUDDY_GROUND: Record<SpeciesKey, string> = { bibo: GROUND.sun, lumi: GROUND.pink, mochi: GROUND.sky, pip: GROUND.pink };

/** How much of the space between two bead centres a bead fills. */
export const SNUG = 0.485;

export interface Face {
  shut?: boolean;
  /** Eyes curved up. */
  joy?: boolean;
  /** Mouth open, for a moment while it talks. */
  talk?: boolean;
  /** Which way it looks, from -1 to 1, with right and down as 1. The whole face goes a little that way. */
  look?: { x: number; y: number };
  /** Upside down, in a fall. */
  over?: boolean;
}

const eye: Draw = (ctx, x, y, r) => {
  disc(ctx, x, y, r, INK);
  disc(ctx, x - r * 0.32, y - r * 0.34, r * 0.38, "#ffffff");
  disc(ctx, x + r * 0.38, y + r * 0.4, r * 0.17, "rgb(255 255 255 / 0.8)");
};
/** A line as wide as the spot that hangs down in the middle: a smile, or an eye that is shut. */
const curve = (dip: number, waves = 1): Draw => (ctx, x, y, r) => {
  const wide = (r * 2) / waves;
  ctx.strokeStyle = INK;
  ctx.lineWidth = r * 0.33;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  for (let left = x - r, n = 0; n < waves; n++, left += wide) ctx.quadraticCurveTo(left + wide / 2, y + r * dip * 2, left + wide, y);
  ctx.stroke();
};
const nose: Draw = (ctx, x, y, r) => {
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
};
const mouthOpen = (down: number): Draw => (ctx, x, y, r) => {
  disc(ctx, x, y, r, INK);
  disc(ctx, x, y + r * 0.52 * down, r * 0.44, "#ff7a6b");
};

/** A buddy `width` wide with its top left corner at x, y. Always the same beads in the same order. */
export function buddyBeads(species: SpeciesKey, x: number, y: number, width: number, { shut, joy, talk, look, over }: Face = {}): Spot[] {
  const { grid, color, glow, cheek, balls, eyes, mouth } = SPECIES_META[species];
  const step = width / SPRITE_COLS;
  const down = over ? -1 : 1;
  const at = (c: number, r: number, radius: number, rest: Pick<Spot, "color" | "as" | "draw">): Spot => (
    { x: x + c * step, y: y + (over ? SPRITE_ROWS - r : r) * step, r: radius * step, ...rest }
  );
  const spots = balls.map(([c, r, radius]) => at(c, r, radius, { color: glow, as: "ball" }));
  grid.forEach((row, r) =>
    [...row].forEach((part, c) => {
      if (part !== ".") spots.push(at(c + 0.5, r + 0.5, SNUG, { color: part === "1" ? color : glow, as: "dot" }));
    }),
  );
  // From the middle of the eyes: how far across, how far down, and how big. Cheeks turn less than the rest.
  const face = (c: number, r: number, radius: number, draw: Draw, turn = 1) => spots.push(
    at(SPRITE_COLS / 2 + c + (look?.x ?? 0) * 0.9 * turn, eyes + r + (look?.y ?? 0) * 0.6 * turn, radius, { color: INK, draw }),
  );
  for (const side of [-1, 1]) face(side * 7, 2.4, 1.45, (ctx, cx, cy, r) => disc(ctx, cx, cy, r, cheek), 0.5);
  const lid = shut ? 0.6 : joy ? -0.75 : 0;
  for (const side of [-1, 1]) face(side * 4.4, lid < 0 ? 0.7 : 0, lid ? 1.75 : 1.9, lid ? curve(lid * down) : eye);
  if (mouth !== "smile") face(0, 1.75, 0.68, nose);
  if (talk) face(0, 3.4, 1.2, mouthOpen(down));
  else if (mouth === "cat") face(0, 2.4, 2.2, curve(0.35 * down, 2));
  else face(0, mouth === "nose" ? 2.6 : 2, mouth === "nose" ? 1.5 : 1.9, curve(0.55 * down));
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
