// Nora's friends. A body is the grid in species.ts in small solid beads, which close up into one soft shape. The face
// goes on top: round eyes low down and a small smile. Bigger beads with holes, and faces made of a few black ones,
// looked frightening.

import { GROUND } from "../lib/ground.ts";
import type { SpeciesKey } from "../lib/types.ts";
import { type Draw, INK, type Spot } from "./paint.ts";
import { AWAKE, cheek, COLS, curve, eyes, mouth, nose, type Pose, ROWS, SNUG, standing } from "./pose.ts";
import { SPECIES_META } from "./species.ts";

export const EVERYONE: SpeciesKey[] = ["pip", "mochi", "bibo", "lumi"];

/** The ground each of them stands out on. index.html has these too, for the first paint. */
export const BUDDY_GROUND: Record<SpeciesKey, string> = { bibo: GROUND.sun, lumi: GROUND.pink, mochi: GROUND.sky, pip: GROUND.pink };

/** A hex colour, a little darker: for an eyelid. */
const darker = (hex: string) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.87).toString(16).padStart(2, "0")).join("")}`;

/** One of them `width` wide with its top left corner at x, y. Always the same beads in the same order. */
export function buddyBeads(species: SpeciesKey, x: number, y: number, width: number, pose: Pose = AWAKE): Spot[] {
  const { grid, color, glow, balls, ears, eyes: eyeRow, mouth: kind, cheek: blush } = SPECIES_META[species];
  const { lookX, lookY, talk, yawn, lie, over } = pose;
  // It is all head: tilting it leans the body, and lying down flattens it.
  const at = standing(x, y, width, { ...pose, lean: pose.lean + pose.tilt * 0.6, squash: pose.squash + lie * 0.08 - yawn * 0.05 });
  const down = over ? -1 : 1;
  const put = (c: number, r: number, radius: number, rest: Pick<Spot, "color"> & Partial<Spot>) => at(c, over ? ROWS - r : r, radius, 0, rest);
  /** Ears stand up, hang down or swing. */
  const swing = (c: number, r: number): [number, number] => {
    if (!ears || r >= ears.y) return [c, r];
    const side = ears.x && c < COLS / 2 ? -1 : 1;
    const by = side < 0 ? pose.ears : pose.ear2;
    const turn = ears.x ? -side * by * ears.give * (by > 0 ? 0.3 : 1) : by * ears.give;
    const px = COLS / 2 + side * ears.x;
    const [dx, dy] = [c - px, r - ears.y];
    return [px + dx * Math.cos(turn) - dy * Math.sin(turn), ears.y + dx * Math.sin(turn) + dy * Math.cos(turn)];
  };

  const spots = balls.map(([c, r, radius]) => put(...swing(c, r), radius, { color: glow, as: "ball" }));
  grid.forEach((row, r) =>
    [...row].forEach((part, c) => {
      if (part !== ".") spots.push(put(...swing(c + 0.5, r + 0.5), SNUG, { color: part === "1" ? color : glow, as: "dot" }));
    }),
  );
  // From the middle of the eyes: how far across, how far down, and how big. Cheeks turn less than the rest.
  const face = (c: number, r: number, radius: number, draw: Draw, turn = 1) => {
    spots.push(put(COLS / 2 + c + lookX * 0.9 * turn, eyeRow + r + lookY * 0.6 * turn, radius, { color: INK, draw }));
  };
  for (const side of [-1, 1]) face(side * 7, 2.4, 1.45, cheek(blush), 0.5);
  eyes(pose, 4.4, 1.95, darker(color), face);
  if (kind !== "smile") face(0, 1.75, 0.68, nose);
  if (yawn > 0.05) face(0, 2.8 + yawn * 0.9, 1.1, mouth(0.8 + yawn * 0.7, 0.3 + yawn * 1.4));
  else if (talk > 0.05) face(0, 3.2, 1.2, mouth(0.95, (0.35 + talk * 0.65) * down));
  else if (kind === "cat") face(0, 2.4, 2.2, curve(0.35 * down, 2));
  else face(0, kind === "nose" ? 2.6 : 2, kind === "nose" ? 1.5 : 1.9, curve(0.55 * down));
  return spots;
}

export const isCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
