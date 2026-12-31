import { WOOL_COLORS } from "../beads/wool";

/** Nora's wool after a week or so. */
export const WOOL = [0, 1, 2, 4, 3, 2, 0].map((i) => WOOL_COLORS[i]);
/** 2027 is the year of the red sheep. */
export const RED = WOOL.map(() => WOOL_COLORS[1]);
