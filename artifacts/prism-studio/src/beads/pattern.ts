// Nora and her friends as patterns for real beads: the small ones that are ironed together. Everybody fits on the usual
// square board of 29 by 29 pegs.
import type { Who } from "./cast.ts";
import { SKIN, WOOL } from "./nora.ts";
import { SPECIES_META } from "./species.ts";
import { WOOL_COLORS, WOOL_NAMES } from "./wool.ts";

/** Pegs along each side of the board. */
export const BOARD = 29;
/** In her wool, `night` is the bead of the coat this peg belongs to, counting from 0 (wool.ts). */
export interface Bead { name: string; color: string; night?: number }
/** Rows of pegs, from the top. Null: nothing on this one. */
export type Pattern = (Bead | null)[][];

const BLACK: Bead = { name: "Black", color: "#1b1c21" };
const WHITE: Bead = { name: "White", color: WOOL };
const PINK: Bead = { name: "Pink", color: WOOL_COLORS[4] };
const TAN: Bead = { name: "Tan", color: SKIN };
const BROWN: Bead = { name: "Brown", color: "#8a5a3c" };
/** What a shop calls the colours of her friends: the body, and what is lighter. */
const NAMES: Record<Exclude<Who, "nora">, [body: string, light: string]> = {
  pip: ["Green", "Light green"], mochi: ["Red", "Light pink"], bibo: ["Blue", "Light blue"], lumi: ["Yellow", "Cream"],
};

/** `s` is skin and `h` a hoof. A letter from A to Y is wool: the bead of her first night, her second, and so on to 25. */
const NORA = [
  "..........NNNNNP..........",
  ".....JJJ.SSNNNPPP.AAA.....",
  "....DJJJJSSSNNPPPAAAAK....",
  "...DDDJJJSSSNYPPPAAAKKK...",
  "...DDDDJSSSSYYYPPAAKKKK...",
  "...DDDQQQQSYYYYYTTTTKKK...",
  "..HDWWQQQQFFYYOOOTTTVVKG..",
  ".HHWWWQQQFFFFOOOOTTTVVVGG.",
  "HHHWWWWQssFFFOOOssTVVVVGGG",
  "HHHHWWWssssFFOOssssVVVGGGG",
  "BBHssssssssssssssssssssGGC",
  "BBssssssssssssssssssssssCC",
  ".BssssssssssssssssssssssC.",
  ".BBssMssssssssssssssLssCC.",
  "BBBMMMssssssssssssssLLLCCC",
  "BBMMMMssssssssssssssLLLLCC",
  "UUUMMMssssssssssssssLLLRRR",
  ".UUUUMIssssssssssssELRRRR.",
  "..UUUIIIssssssssssEEERRR..",
  "...UIIIIIXXXXXXXXEEEERR...",
  "....IIIssssXXXXssssEEE....",
  ".......hhhh....hhhh.......",
];

/** What goes on top of a body: `#` is black, `o` white and `*` pink. It starts at a peg. */
const FACES: Record<Who, { at: [col: number, row: number]; rows: string[] }> = {
  nora: { at: [7, 11], rows: [
    ".##......##.",
    "#o##....#o##",
    "####.##.####",
    ".##......##.",
    "**.#.##.#.**",
    "**..#..#..**",
  ] },
  pip: { at: [5, 11], rows: [
    "..##........##..",
    ".#o##......#o##.",
    ".####......####.",
    "..##..#..#..##..",
    "**.....##.....**",
    "**............**",
  ] },
  mochi: { at: [5, 11], rows: [
    "..##........##..",
    ".#o##......#o##.",
    ".####......####.",
    "..##...##...##..",
    "**...#.##.#...**",
    "**....#..#....**",
  ] },
  bibo: { at: [5, 10], rows: [
    "..##........##..",
    ".#o##......#o##.",
    ".####......####.",
    "..##..#..#..##..",
    "**.....##.....**",
    "**............**",
  ] },
  lumi: { at: [5, 11], rows: [
    "..##........##..",
    ".#o##......#o##.",
    ".####......####.",
    "..##...##...##..",
    "**....#..#....**",
    "**.....##.....**",
  ] },
};

/** `wool` holds the colours in Nora's wool, as in noraBeads. */
export function patternOf(who: Who, wool: readonly string[] = []): Pattern {
  const parts: Record<string, Bead> = { s: TAN, h: BROWN, "#": BLACK, o: WHITE, "*": PINK };
  let grid = NORA;
  if (who !== "nora") {
    const look = SPECIES_META[who];
    const [body, light] = NAMES[who];
    parts[1] = { name: body, color: look.color };
    parts[2] = parts[0] = { name: light, color: look.glow };
    // The big smooth beads of an antenna or a crest
    grid = look.grid.map((line, row) => [...line].map((part, col) =>
      part === "." && look.balls.some(([x, y, r]) => Math.hypot(col + 0.5 - x, row + 0.5 - y) <= r + 0.2) ? "0" : part).join(""));
  }
  const pattern: Pattern = grid.map((line) => [...line].map((part) => {
    if (part < "A" || part > "Y") return parts[part] ?? null;
    const night = part.charCodeAt(0) - 65;
    const i = WOOL_COLORS.indexOf(wool[night]);
    return i < 0 ? { ...WHITE, night } : { name: WOOL_NAMES[i], color: WOOL_COLORS[i], night };
  }));
  const { at: [left, top], rows } = FACES[who];
  rows.forEach((line, r) => [...line].forEach((part, c) => {
    if (parts[part]) pattern[top + r][left + c] = parts[part];
  }));
  return pattern;
}

/** How many beads of each colour, the most first. */
export function beadCount(pattern: Pattern): (Bead & { n: number })[] {
  const count = new Map<string, Bead & { n: number }>();
  for (const bead of pattern.flat()) {
    if (!bead) continue;
    const known = count.get(bead.name);
    if (known) known.n++;
    else count.set(bead.name, { ...bead, n: 1 });
  }
  return [...count.values()].sort((a, b) => b.n - a.n);
}
