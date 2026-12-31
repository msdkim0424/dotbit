// Nora's wool: a bead for every night a child has played, in the colour they picked. When all 25 are in, she gives the
// whole coat to a lamb (lambs.ts) and starts again with white wool. So no bead ever goes away.

/** The five beads to pick from. A save keeps a bead as its place in this list, so the order stays. */
export const WOOL_COLORS = ["#5aa2ff", "#ff7a6b", "#ffc233", "#2ad69b", "#f9a8b4"];
export const WOOL_NAMES = ["Blue", "Red", "Yellow", "Green", "Pink"];
/** Nights until her wool is full: the beads nora.ts draws. */
export const FULL = 25;
/** With so many beads in her wool, something is moving behind her. */
export const SOON = 21;

/** Every night's bead, the first one first. A night without a picked bead still gets a colour, and the same one on every device. */
export const beadsOf = (nights: readonly number[], picked: Readonly<Record<number, number>>): string[] =>
  nights.map((day) => WOOL_COLORS[picked[day] ?? (day * 2) % WOOL_COLORS.length]);

/** Who wears those beads now: a lamb for every full coat, the oldest first, and Nora the rest. */
export function flock(beads: readonly string[]): { wool: string[]; lambs: string[][] } {
  const lambs = Array.from({ length: Math.floor(beads.length / FULL) }, (_, i) => beads.slice(i * FULL, (i + 1) * FULL));
  return { wool: beads.slice(lambs.length * FULL), lambs };
}
