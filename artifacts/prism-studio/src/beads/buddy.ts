// The four buddies as beads. Their shapes are the grids in DotBitCreature.tsx.

import { SPECIES_META, SPRITE_COLS } from "../components/DotBitCreature";
import type { SpeciesKey } from "../lib/types";
import { INK, type Spot } from "./paint";

// A closed eyelid: the buddy's own colour in deep shade, so it shows on a dark ground too.
const LID: Record<SpeciesKey, string> = { pip: "#0c6b4a", mochi: "#8f3127", bibo: "#1f4f96", lumi: "#8a5f00" };

/** How much of the space between two bead centres a bead fills. */
export const SNUG = 0.485;

export interface Face {
  shut?: boolean;
  /** Which way the eyes look: left or right of the buddy, above or below it. */
  look?: { x: number; y: number };
}

/** A buddy `width` wide with its top left corner at x, y. Always the same beads in the same order. */
export function buddyBeads(species: SpeciesKey, x: number, y: number, width: number, { shut, look }: Face = {}): Spot[] {
  const { grid, color, glow } = SPECIES_META[species];
  const step = width / SPRITE_COLS;
  const isEye = (c: number, r: number) => "25".includes(grid[r]?.[c] ?? "-");
  const spots: Spot[] = [];
  grid.forEach((row, r) =>
    [...row].forEach((part, c) => {
      if (part === ".") return;
      let fill = part === "1" ? color : part === "4" ? glow : INK;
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
