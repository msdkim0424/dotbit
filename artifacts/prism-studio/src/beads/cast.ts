// Everyone in FiveStudy Kids, and all of them together: Nora's friends sleep on her, half in her wool, and her lambs next to her.
import type { SpeciesKey } from "../lib/types.ts";
import { buddyBeads, EVERYONE } from "./buddy.ts";
import { BESIDE, type Lamb, lambBeads } from "./lambs.ts";
import { LAYER, noraBeads } from "./nora.ts";
import type { Spot } from "./paint.ts";
import { AWAKE, COLS, type Pose, ROWS } from "./pose.ts";
import { SPECIES_META } from "./species.ts";

export type Who = SpeciesKey | "nora";
export const nameOf = (who: Who) => (who === "nora" ? "Nora" : SPECIES_META[who].label);

/** How quick each of them is: Jeff can't wait, Hank takes his time. */
export const PACE: Record<Who, number> = { nora: 0.94, pip: 1.3, mochi: 1, bibo: 0.85, lumi: 1.12 };

/** Who sleeps on Nora after so many nights: a child's own buddy from the first one, and one more each night after it. */
export const sleepers = (nights: number, own: SpeciesKey): SpeciesKey[] =>
  [own, ...EVERYONE.filter((s) => s !== own)].slice(0, Math.max(1, nights));

export interface Friend {
  species: SpeciesKey;
  pose: Pose;
}

/** How wide a friend is next to Nora. */
const SMALL = 0.36;
/** Where friends lie on her, by how many there are: how far round from the top of her back, in radians. */
const PLACES = [[], [0.34], [-0.42, 0.42], [-0.86, 0, 0.86], [-1.12, -0.38, 0.38, 1.12]];

/**
 * Nora, or one of her friends, `width` wide with the top left corner of the box at x, y. Friends on Nora stick out of the
 * top of her box by about a third of it. `seats` keeps room for some who aren't there yet. Of many lambs, the last four are
 * next to her.
 */
export function castBeads(
  who: Who, x: number, y: number, width: number, pose: Pose = AWAKE, wool: readonly string[] = [], friends: Friend[] = [], seats = friends.length,
  lambs: Lamb[] = [],
): Spot[] {
  if (who !== "nora") return buddyBeads(who, x, y, width, pose);
  const nora = noraBeads(x, y, width, pose, wool);
  const step = width / COLS;
  const wide = 1 + pose.squash * 0.55;
  const tall = 1 - pose.squash;
  const riders = friends.slice(0, 4).flatMap(({ species, pose: own }, i) => {
    const turn = PLACES[Math.min(seats, 4)][i];
    const size = COLS * SMALL;
    // On the edge of her wool, which is a little wider than it is high.
    const c = COLS / 2 + Math.sin(turn) * 10.1 * wide;
    const r = ROWS + (11.4 + pose.lie * 3 - Math.cos(turn) * 8.7 - ROWS) * tall - pose.hop;
    const left = x + (c - size / 2) * step;
    const top = y + (r - size * (ROWS / COLS)) * step;
    return buddyBeads(species, left, top, size * step, { ...own, lean: own.lean + turn * 0.62 + pose.lean }).map((s) => ({ ...s, layer: LAYER.friends + i / 10 }));
  });
  const older = Math.max(0, lambs.length - BESIDE);
  return [...riders, ...nora, ...lambs.slice(older).flatMap((lamb, i) => lambBeads(x, y, width, lamb, older + i, lambs.length))];
}
