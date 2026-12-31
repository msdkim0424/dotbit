// Nora's wool: a bead for every night a child has played, in the colour they picked.

/** The five beads to pick from. A save keeps a bead as its place in this list, so the order stays. */
export const WOOL_COLORS = ["#5aa2ff", "#ff7a6b", "#ffc233", "#2ad69b", "#f9a8b4"];
export const WOOL_NAMES = ["Blue", "Red", "Yellow", "Green", "Pink"];
/** Nights until her wool is full: the beads nora.ts draws. */
export const FULL = 25;

/**
 * The colours in her wool, the first night first. After a full coat she starts again with white wool. A night without a
 * picked bead still gets a colour, and the same one on every device.
 */
export function coat(nights: readonly number[], picked: Readonly<Record<number, number>>): string[] {
  const start = nights.length ? Math.floor((nights.length - 1) / FULL) * FULL : 0;
  return nights.slice(start).map((day) => WOOL_COLORS[picked[day] ?? (day * 2) % WOOL_COLORS.length]);
}
