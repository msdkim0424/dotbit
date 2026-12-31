// The animals as they stand at the top of a page before its scripts are there (beads/LiveBuddy.tsx shows them, and
// ../tools/make-icons.mjs saves them into public/first). Everyone waits for them, so they are small.
import { castBeads, type Who } from "../../beads/cast";
import { beadReady, paintBeads } from "../../beads/paint";
import { AWAKE } from "../../beads/pose";
import { WOOL } from "../coat";

export const FIRST: Who[] = ["nora", "bibo", "lumi", "mochi", "pip"];

/** Where LiveBuddy draws it: 1.3 boxes wide and 1.74 high, with 0.24 of a box below. */
export async function firstPicture(who: Who) {
  await beadReady();
  const width = who === "nora" ? 320 : 260;
  const height = (width * 11) / 13;
  const canvas = Object.assign(document.createElement("canvas"), { width: width * 1.3, height: Math.round(height * 1.74) });
  paintBeads(canvas.getContext("2d")!, castBeads(who, width * 0.15, height * 0.5, width, AWAKE, WOOL));
  return canvas;
}
