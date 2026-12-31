// The animals as they stand at the top of a page before its scripts are there (beads/LiveBuddy.tsx shows them, and
// ../tools/make-icons.mjs saves them into public/first). Everyone waits for them, so they are small.
import { type Cue, stillPose } from "../../beads/acting";
import { castBeads, type Who } from "../../beads/cast";
import { beadReady, paintBeads } from "../../beads/paint";
import { RED, WOOL } from "../coat";

interface Shown { who: Who; mood?: Cue["mood"]; wool?: readonly string[] }
const PICTURES: Record<string, Shown> = {
  nora: { who: "nora" },
  "nora-asleep": { who: "nora", mood: "asleep" },
  "nora-red": { who: "nora", mood: "asleep", wool: RED },
  bibo: { who: "bibo" },
  lumi: { who: "lumi" },
  mochi: { who: "mochi" },
  pip: { who: "pip" },
};
export const FIRST = Object.keys(PICTURES);

/** Where LiveBuddy draws it: 1.3 boxes wide and 1.74 high, with 0.24 of a box below. */
export async function firstPicture(name: string) {
  const { who, mood = "idle", wool = WOOL } = PICTURES[name];
  await beadReady();
  const width = who === "nora" ? 320 : 260;
  const height = (width * 11) / 13;
  const canvas = Object.assign(document.createElement("canvas"), { width: width * 1.3, height: Math.round(height * 1.74) });
  // The bubble of someone asleep starts to grow when the scripts are there.
  paintBeads(canvas.getContext("2d")!, castBeads(who, width * 0.15, height * 0.5, width, stillPose({ mood, snore: 0 }), wool));
  return canvas;
}
