// What is hidden in the dream on a sheet from /color: small pictures of beads, in colours that a box of crayons has.
export const CRAYONS = {
  R: ["red", "#ff7a6b"],
  O: ["orange", "#ff9f2e"],
  Y: ["yellow", "#ffc233"],
  G: ["green", "#2ad69b"],
  B: ["blue", "#5aa2ff"],
  P: ["pink", "#f9a8b4"],
  N: ["brown", "#c98a55"],
  K: ["black", "#1b1c21"],
  ".": ["white", "#ffffff"],
} as const satisfies Record<string, readonly [name: string, color: string]>;
export type Crayon = keyof typeof CRAYONS;

/** The dream is round, and this many beads wide. */
export const ACROSS = 15;
export const inDream = (c: number, r: number) => (c - 7) ** 2 + (r - 7) ** 2 <= 57;

export interface Hidden {
  word: string;
  /** What comes before the word on the line under the dream. */
  before: string;
  /** A letter of CRAYONS for every bead. */
  beads: string[];
}

const thing = (word: string, beads: string[], before = "Nora dreams about a"): Hidden => ({ word, before, beads });
const friend = (word: string, beads: string[]) => thing(word, beads, "Nora dreams about");

export const HIDDEN: Hidden[] = [
  thing("sheep", [
    ".....RRBBB.....",
    "...YYRRBBBPP...",
    "..YYYRRBBBPPP..",
    ".GGYYYRRBPPPYY.",
    ".GGGYYRRBPPYYY.",
    "BBGGNNNNNNNYYRR",
    "BBBNNNNNNNNNRRR",
    "BNNNKKNNNKKNNNR",
    "PNNNKKNNNKKNNNB",
    "PPPNNNNKNNNNBBB",
    ".PPNPPKNKPPNGB.",
    ".RRRPPNNNPPGGG.",
    "..RRYNNNNNPGG..",
    "...YYYY.PPPP...",
    "...............",
  ], "2027 is the year of the"),
  thing("sun", [
    ".......O.......",
    ".......O.......",
    "..O.........O..",
    "...O.YYYYY.O...",
    "....YYYYYYY....",
    "...YYKYYYKYY...",
    "...YYKYYYKYY...",
    "OO.YYYYYYYYY.OO",
    "...YKYYYYYKY...",
    "...YYKKKKKYY...",
    "....YYYYYYY....",
    "...O.YYYYY.O...",
    "..O.........O..",
    ".......O.......",
    ".......O.......",
  ], "Nora dreams about the"),
  thing("hat", [
    "...............",
    "....RRRRRRR....",
    "....RRRRRRR.G..",
    "....RRRRRRRGGG.",
    "....RRRRRRRGGG.",
    "....RRRRRRGGG..",
    "....RRRRRRGG...",
    "....YYYYYYGY...",
    "....YYYYYYYY...",
    "....RRRRRRR....",
    ".RRRRRRRRRRRRR.",
    ".RRRRRRRRRRRRR.",
    "...............",
    "...............",
    "...............",
  ]),
  thing("bus", [
    "...............",
    "...............",
    "...............",
    ".YYYYYYYYYYYYY.",
    ".YYYYYYYYYYYYY.",
    "YYBBYBBYBBYBBYY",
    "YYBBYBBYBBYBBYY",
    "YYYYYYYYYYYYYYY",
    "RRRRRRRRRRRRRRR",
    "YYYYYYYYYYYYYYY",
    ".YKKKYYYYYKKKY.",
    "..KKK.....KKK..",
    "..KKK.....KKK..",
    "...............",
    "...............",
  ]),
  thing("frog", [
    "...............",
    "...GG.....GG...",
    "..GGGG...GGGG..",
    ".GG..GG.GG..GG.",
    ".G.KKGGGGGKK.G.",
    ".GGKKGGGGGKKGG.",
    ".GGGGGGGGGGGGG.",
    "GGGGGGGGGGGGGGG",
    "GPPGGGGGGGGGPPG",
    "GPPKGGGGGGGKPPG",
    ".GGGKKKKKKKGGG.",
    ".GGGGGGGGGGGGG.",
    "..GGGGGGGGGGG..",
    "...GGGG.GGGG...",
    "...............",
  ]),
  thing("duck", [
    "...............",
    ".....YYYY......",
    "....YYYYYY.....",
    "....YKKYYY.....",
    ".OOOYKKYYY.....",
    "..OOYYYYYY.....",
    ".....YYYY....YY",
    "....YYYYYYYYYYY",
    "...YYYYYYYYYYYY",
    "...YYYYYYYYYYY.",
    "...YYYYYYYYYY..",
    ".BBBYYYYYYYBBB.",
    "..BBBBBBBBBBB..",
    "...BBBBBBBBB...",
    "...............",
  ]),
  thing("fish", [
    "...............",
    "...............",
    "......OOO......",
    "....OOOOOO.....",
    "..OOO..OOO...O.",
    ".OOOO..OOOO.OOO",
    "OKKOO..OOOOOOO.",
    "OKKOO..OOOOOO..",
    "OOOOO..OOOOOOO.",
    ".OOOO..OOOO.OOO",
    "..OOO..OOO...O.",
    "....OOOOOO.....",
    "......OOO......",
    "...............",
    "...............",
  ]),
  thing("star", [
    ".......Y.......",
    "......YYY......",
    "......YYY......",
    ".....YYYYY.....",
    ".....YYYYY.....",
    "YYYYYYYYYYYYYYY",
    ".YYYYKYYYKYYYY.",
    "..YYYKYYYKYYY..",
    "...PPYYYYYPP...",
    "...PPKKKKKPP...",
    "...YYYKKKYYY...",
    "..YYYYYYYYYYY..",
    "..YYYYY.YYYYY..",
    "...YY.....YY...",
    "...............",
  ]),
  thing("moon", [
    "...............",
    ".....YYYY......",
    "...YYYYY.......",
    "..YYYYY.....O..",
    ".YYYYY.....OOO.",
    ".YYYYY......O..",
    "YYYYYY.........",
    "YYKYYKY........",
    "YYYKKYYY.......",
    "YPPYYYYYYY..YYY",
    ".PPYYYYYYYYYYY.",
    ".YYYYYYYYYYYYY.",
    "..YYYYYYYYYYY..",
    "....YYYYYYY....",
    "...............",
  ], "Nora dreams about the"),
  thing("crab", [
    "...............",
    "...RR.....RR...",
    "..RR.......RR..",
    ".RRR.RR.RR.RRR.",
    ".RRRRKK.KKRRRR.",
    "..RRRKK.KKRRR..",
    "....RRRRRRR....",
    "..RRRRRRRRRRR..",
    ".RRRRRRRRRRRRR.",
    "RRPPRRRRRRRPPRR",
    ".RPPKRRRRRKPPR.",
    ".R.RRKKKKKRR.R.",
    "..R.RRRRRRR.R..",
    "...R.......R...",
    "...............",
  ]),
  thing("bee", [
    "...............",
    "......BBB.BB...",
    ".....BBBBBBBB..",
    ".....BBBBBBBB..",
    "......BBB.BB...",
    "...YYYYKKYYKK..",
    "..YKKYYKKYYKKY.",
    ".YYKKYYKKYYKKYK",
    ".YYYYYYKKYYKKYK",
    ".YYYYYYKKYYKKY.",
    "..YKKKYKKYYKK..",
    "...YYYYKKYYK...",
    ".....YYKKYY....",
    "...............",
    "...............",
  ]),
  thing("fox", [
    "...............",
    "...O.......O...",
    "..OOO.....OOO..",
    ".OOKOO...OOKOO.",
    ".OOKKOOOOOKKOO.",
    ".OOOOOOOOOOOOO.",
    "OOOOOOOOOOOOOOO",
    "OOOKKOOOOOKKOOO",
    "OOOKKOOOOOKKOOO",
    "OO..OOOOOOO..OO",
    ".O....KKK....O.",
    ".OO....K....OO.",
    "..OOO.....OOO..",
    "....OOOOOOO....",
    "...............",
  ]),
  friend("Hank", [
    ".......B.......",
    "....B.BBB.B....",
    "...BBB.B.BBB...",
    "...BBBBBBBBB...",
    "..BBBBBBBBBBB..",
    ".BBBBBBBBBBBBB.",
    ".BBKKBBBBBKKBB.",
    ".BBKKBBBBBKKBB.",
    ".PPBBBBBBBBBPP.",
    ".PPBBKBBBKBBPPB",
    ".BBBBBKKKBBBBB.",
    ".BBBBBBBBBBBBB.",
    "..BBBBBBBBBBB..",
    "...BBB...BBB...",
    "...............",
  ]),
  friend("Viv", [
    ".....Y...Y.....",
    "....YYY.YYY....",
    "....YPY.YPY....",
    "....YPY.YPY....",
    "....YPY.YPY....",
    "...YYYYYYYYY...",
    "..YYYYYYYYYYY..",
    "..YYKKYYYKKYY..",
    "..YYKKYYYKKYY..",
    "..PPYYYKYYYPP..",
    "..PPYYK.KYYPP..",
    "..YYYYYYYYYYY..",
    "...YYYYYYYYY...",
    "....YYY.YYY....",
    "...............",
  ]),
  friend("Deb", [
    "...............",
    "...R.......R...",
    "..RRR.....RRR..",
    "..RPRR...RRPR..",
    "..RPPRRRRRPPR..",
    ".RRRRRRRRRRRRR.",
    ".RRKKRRRRRKKRR.",
    ".RRKKRRRRRKKRRR",
    ".PPRRRRKRRRRPPR",
    ".PPRKRRKRRKRPPR",
    ".RRRRKK.KKRRRR.",
    ".RRRRRRRRRRRRR.",
    "..RRRRRRRRRRR..",
    "...RRRR.RRRR...",
    "...............",
  ]),
  friend("Jeff", [
    "......GGG......",
    "......GGG......",
    ".......G.......",
    ".......G.......",
    "....GGGGGGG....",
    "..GGGGGGGGGGG..",
    ".GGGGGGGGGGGGG.",
    ".GGKKGGGGGKKGG.",
    ".GGKKGGGGGKKGG.",
    ".PPGGGGGGGGGPP.",
    ".PPGGKGGGKGGPP.",
    ".GGGGGKKKGGGGG.",
    "..GGGGGGGGGGG..",
    "...GGG...GGG...",
    "...............",
  ]),
];

/** What stands on the beads. The answer is a colour in the key. */
export type Level = "numbers" | "adding" | "taking" | "past-ten" | "b-or-d";
export const LEVELS: { is: Level; name: string; like: string }[] = [
  { is: "numbers", name: "Numbers", like: "4" },
  { is: "adding", name: "Adding", like: "3 + 2" },
  { is: "taking", name: "Taking away", like: "7 − 4" },
  { is: "past-ten", name: "Adding past ten", like: "8 + 6" },
  { is: "b-or-d", name: "b or d", like: "b d" },
];

const ANSWERS: Record<Level, (number | string)[]> = {
  numbers: [1, 2, 3, 4, 5, 6, 7, 8],
  adding: [5, 8, 6, 10, 7, 9, 4, 3],
  taking: [3, 5, 2, 6, 4, 1, 7, 8],
  "past-ten": [12, 14, 11, 15, 13, 16, 17, 18],
  // The most beads are a b or a d
  "b-or-d": ["b", "d", "p", "q", "g", "a", "n", "u"],
};

/** The same sheet has the same sums every time, so one from yesterday can be printed again. */
function dice(seed: string) {
  let n = [...seed].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261);
  return (below: number) => {
    n = Math.imul(n ^ (n >>> 15), 2246822519) + 1;
    return ((n ^ (n >>> 13)) >>> 0) % below;
  };
}

/** Every way to ask for a number, from 1 to 9 on each side. */
function asks(level: Level, answer: number | string): string[] {
  if (typeof answer === "string" || level === "numbers") return [`${answer}`];
  const ways: string[] = [];
  for (let a = 1; a <= (level === "taking" ? 10 : 9); a++) {
    const b = level === "taking" ? a - answer : answer - a;
    if (b >= 1 && b <= 9) ways.push(level === "taking" ? `${a}−${b}` : `${a}+${b}`);
  }
  return ways;
}

export interface Puzzle {
  /** What stands on each bead of the dream. */
  beads: { c: number; r: number; crayon: Crayon; ask: string }[];
  key: { crayon: Crayon; answer: string }[];
}

export function puzzleOf({ word, beads }: Hidden, level: Level): Puzzle {
  const roll = dice(word + level);
  const spots = beads.flatMap((row, r) => [...row].flatMap((ch, c) => (inDream(c, r) ? [{ c, r, crayon: ch as Crayon }] : [])));
  const many = (crayon: Crayon) => spots.filter((s) => s.crayon === crayon).length;
  const crayons = [...new Set(spots.map((s) => s.crayon))].sort((a, b) => many(b) - many(a));
  // Another colour is number one on every sheet, but b and d stay the ones there are most of
  const from = level === "b-or-d" ? 0 : roll(crayons.length);
  const answers = new Map(crayons.map((crayon, i) => [crayon, ANSWERS[level][(i + from) % crayons.length]]));
  let last = "";
  return {
    beads: spots.map((spot) => {
      const ways = asks(level, answers.get(spot.crayon)!);
      const fresh = ways.length > 1 ? ways.filter((ask) => ask !== last) : ways;
      last = fresh[roll(fresh.length)];
      return { ...spot, ask: last };
    }),
    key: [...answers].map(([crayon, answer]) => ({ crayon, answer: `${answer}` }))
      .sort((a, b) => (level === "b-or-d" ? 0 : Number(a.answer) - Number(b.answer))),
  };
}
