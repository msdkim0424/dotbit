// Stickers for chats: Nora and her friends in loops of three seconds or less, drawn by the app's own code. Each of them says
// something people write to each other anyway. shoot.mjs saves them.
import { castBeads, sleepers, type Friend, type Who } from "../../src/beads/cast";
import type { Lamb } from "../../src/beads/lambs";
import { disc, INK, paintBeads, type Spot } from "../../src/beads/paint";
import { ASLEEP, AWAKE, COLS, type Pose, ROWS } from "../../src/beads/pose";
import { WOOL_COLORS } from "../../src/beads/wool";
import { picture, PICTURES } from "../film/pictures";

/** They are drawn at twice their size. */
export const SIDE = 1024;
/** The white edge a cut-out sticker has. It keeps the words readable in a dark chat. */
const EDGE = 15;

export interface Sticker {
  seconds: number;
  /** What it says, a line each. */
  words?: string[];
  size?: number;
  /** Everything that is made of beads, at `p` from 0 to 1 through the loop. */
  beads: (p: number) => Spot[];
  /** Words that move, instead of `words`. `p` is the same. */
  says?: (p: number, write: Write) => void;
}
/** Text around x, y, turned and pulled wide or narrow. */
type Write = (text: string, x: number, y: number, size: number, wide?: number) => void;

const wool = (n: number) => Array.from({ length: n }, (_, i) => WOOL_COLORS[(i * 2 + Math.floor(i / 5)) % 5]);
const wave = (p: number, times = 1, shift = 0) => Math.sin((p * times + shift) * Math.PI * 2);
const clamp = (n: number) => Math.min(1, Math.max(0, n));
/** From 0 to 1 between two moments, gently. */
const rise = (p: number, from: number, to: number) => {
  const q = clamp((p - from) / (to - from));
  return q * q * (3 - 2 * q);
};
/** Up after `from`, and down again before `to`. */
const there = (p: number, from: number, to: number, quick = 0.08) => rise(p, from, from + quick) * (1 - rise(p, to - quick, to));
/** So many jumps in a loop: bent knees, up, and a little flat when it lands. */
function jumps(p: number, times: number, high: number): Partial<Pose> {
  const q = (p * times) % 1;
  const up = clamp((q - 0.22) / 0.6);
  const hop = 4 * up * (1 - up) * high;
  const squash = hop > 0 ? -0.04 : q < 0.22 ? 0.11 * Math.sin((q / 0.22) * Math.PI) : 0.09 * Math.sin(((q - 0.82) / 0.18) * Math.PI);
  return { hop, squash };
}

/** One of them, standing on y = 985 with the words over it. */
const one = (who: Who, pose: Partial<Pose>, { width = 850, coat = 9, x = SIDE / 2, floor = 985, friends = [] as Friend[], lambs = [] as Lamb[] } = {}) =>
  castBeads(who, x - width / 2, floor - (width * ROWS) / COLS, width, { ...AWAKE, ...pose }, wool(coat), friends, undefined, lambs);
const breathing = (p: number, bubble = 3.3): Pose => ({ ...ASLEEP, squash: 0.028 * wave(p), bubble: bubble * (0.72 + 0.28 * wave(p)) });

/** A drawing in beads: a letter for each colour. */
function drawing(rows: string[], colors: Record<string, string>, x: number, y: number, step: number): Spot[] {
  return rows.flatMap((row, r) => [...row].flatMap((key, c) => (colors[key]
    ? [{ x: x + (c - (row.length - 1) / 2) * step, y: y + (r - (rows.length - 1) / 2) * step, r: step * 0.485, color: colors[key], as: "dot" as const, layer: 9 }]
    : [])));
}
const HEART = [".hh..hh.", "hhhhhhhh", "hhhhhhhh", ".hhhhhh.", "..hhhh..", "...hh..."];
const CAKE = [
  "......f......", "......c......", "......c......", "..iiiiiiiii..", ".iiiiiiiiiii.", ".ibbibbibbii.", ".bbbbbbbbbbb.", ".bbbbbbbbbbb.", "ppppppppppppp",
];

/** The first picture of each one already says it: some apps show nothing else until it is pressed. */
export const STICKERS: Record<string, Sticker> = {
  asleep: { seconds: 3, beads: (p) => one("nora", breathing(p, 3.8), { width: 960, floor: 900 }) },
  "good-night": { seconds: 3, words: ["good night"], beads: (p) => one("nora", breathing(p), { width: 800, floor: 935 }) },
  yawn: {
    seconds: 2.8,
    beads: (p) => {
      const y = rise(p, 0.1, 0.32) * (1 - rise(p, 0.56, 0.8));
      return one("nora", { yawn: y, lid: Math.max(0.12, y), ears: -0.7 * y, ear2: -0.7 * y, tilt: 0.05 * y, squash: -0.05 * y + 0.01 * wave(p) }, { width: 940, floor: 930 });
    },
  },
  hi: { seconds: 1.8, words: ["hi"], size: 250, beads: (p) => one("nora", { ...jumps(p, 2, 2), ears: 0.4, ear2: 0.35 + 0.6 * wave(p, 3), lean: 0.03 * wave(p), wink: there(p, 0.55, 0.85) }, { width: 720 }) },
  yay: { seconds: 1.2, words: ["yay"], size: 210, beads: (p) => one("nora", { ...jumps(p, 2, 2.6), joy: true, ears: 0.8, ear2: 0.8, lean: 0.07 * wave(p) }, { width: 680 }) },
  hmm: {
    seconds: 2.6, words: ["hmm"], size: 210,
    beads: (p) => one("nora", { tilt: -0.13 - 0.02 * wave(p), headX: 0.3, lookX: 0.7, lookY: -0.75, ears: 0.7, ear2: -0.25, squash: 0.01 * wave(p), lid: there(p, 0.86, 0.96, 0.05) }, { width: 780 }),
  },
  "five-more-minutes": {
    seconds: 3, words: ["5 more", "minutes"], size: 170,
    beads: (p) => one("nora", { ...breathing(p, 0), bubble: 0, wink: 1, lid: 1 - 0.72 * there(p, 0.3, 0.78, 0.07), lookX: -0.3 }, { width: 760 }),
  },
  psst: {
    seconds: 3, words: ["psst"], size: 200,
    beads: (p) => {
      const out = 0.5 * there(p, 0.18, 0.86, 0.09);
      const lamb: Lamb = { wool: [], out, pose: { ...AWAKE, tilt: 0.1 * wave(p), ears: 0.4, ear2: 0.4, lookX: 0.3, talk: p > 0.36 && p < 0.62 ? Math.max(0, wave(p, 9)) : 0 } };
      const looks = there(p, 0.42, 0.95, 0.06);
      return one("nora", { squash: 0.01 * wave(p), lookX: -0.95 * looks, lookY: 0.55 * looks, headX: -0.5 * looks, ears: 0.5 * looks }, { width: 740, coat: 24, x: SIDE / 2 + 60, lambs: out > 0 ? [lamb] : [] });
    },
  },
  shhh: {
    seconds: 3, words: ["shhh"], size: 190,
    beads: (p) => one("nora", breathing(p, 3), {
      width: 700, floor: 945, coat: 12, friends: sleepers(4, "pip").map((species, i) => ({ species, pose: { ...ASLEEP, bubble: 0, squash: 0.028 * wave(p, 1, i * 0.17) } })),
    }),
  },
  count: {
    seconds: 3,
    says: (p, write) => {
      const at = p * 6;
      const n = Math.min(5, Math.floor(at) + 1);
      write(n < 5 ? String(n) : "4", SIDE / 2, 230, 260 * (1 + 0.22 * Math.exp(-(at % 1) * 9) * (n < 5 ? 1 : 0)));
    },
    beads: (p) => {
      const beat = (p * 6) % 1;
      const counts = p * 6 < 4;
      return one("bibo", { talk: counts && beat < 0.5 ? Math.sin(beat * 2 * Math.PI) : 0, headY: counts ? 0.5 * Math.sin(clamp(beat * 2) * Math.PI) : 0, lookY: -0.5, lid: there(p, 0.8, 0.88, 0.04) }, { width: 760 });
    },
  },
  "i-know": { seconds: 1.4, words: ["I know!"], size: 200, beads: (p) => one("lumi", { ...jumps(p, 2, 2), ears: 1, ear2: 0.4 + 0.6 * wave(p, 2), lookX: 0, talk: 0.5 + 0.5 * wave(p, 4) }, { width: 700 }) },
  "b-or-d": {
    seconds: 2.4,
    says: (p, write) => write("b", SIDE / 2, 262, 330, Math.cos(p < 0.5 ? rise(p, 0.32, 0.5) * Math.PI : Math.PI + rise(p, 0.82, 1) * Math.PI)),
    beads: (p) => {
      const side = 1 - 2 * (p < 0.5 ? rise(p, 0.32, 0.5) : 1 - rise(p, 0.82, 1));
      return one("mochi", { tilt: -0.14 * side, headX: -0.4 * side, lookY: -0.75, lookX: -0.4 * side, ears: 0.5 * side, ear2: -0.5 * side }, { width: 740 });
    },
  },
  nine: {
    seconds: 1.8, words: ["9!"], size: 270,
    beads: (p) => [
      ...one("pip", { ...jumps(p, 2, 1.6), talk: there(p, 0.06, 0.4), ears: 0.8, ear2: 0.8 }, { width: 640, floor: 862 }),
      ...Array.from({ length: 6 }, (_, i): Spot => ({ x: SIDE / 2 + (i - 2.5) * 138, y: 936, r: 62, color: WOOL_COLORS[(i * 2) % 5], layer: 9 })),
    ],
  },
  love: {
    seconds: 1.6,
    beads: (p) => [
      ...one("nora", { joy: true, ears: -0.2, ear2: -0.2, lean: 0.045 * wave(p), squash: 0.015 * wave(p, 2) }, { width: 740 }),
      ...drawing(HEART, { h: "#ff7a6b" }, SIDE / 2, 190, 44 * (1 + 0.13 * Math.exp(-((p * 2) % 1) * 5))),
    ],
  },
  "thank-you": {
    seconds: 2.2, words: ["thank you"],
    beads: (p) => {
      const bow = there(p, 0.12, 0.62, 0.16);
      return one("nora", { headY: 2 * bow, lid: bow, joy: bow < 0.04 && p > 0.62, tilt: 0.02 * bow, ears: -0.5 * bow, ear2: -0.5 * bow, squash: 0.05 * bow }, { width: 800 });
    },
  },
  birthday: {
    seconds: 1.6, words: ["happy", "birthday"], size: 165,
    beads: (p) => [
      ...one("nora", { ...jumps(p, 2, 1.2), joy: true, ears: 0.6, ear2: 0.6 }, { width: 560, x: 330 }),
      ...drawing(CAKE, { f: p % 0.5 < 0.25 ? "#ffc233" : "#ff9d3c", c: "#5aa2ff", i: "#ffd9e0", b: "#ff7a6b", p: "#bfe1fb" }, 790, 800, 32),
    ],
  },
  "good-morning": {
    seconds: 2.4, words: ["good", "morning"], size: 165,
    beads: (p) => [
      ...picture(PICTURES.sun, 800, 560 - 26 * wave(p), 330).map((s) => ({ ...s, layer: -1 })),
      ...one("nora", { squash: 0.018 * wave(p), ears: 0.5 + 0.3 * wave(p), ear2: 0.5 + 0.3 * wave(p, 1, 0.2), joy: p > 0.5, lookX: 0.3, lookY: -0.4 }, { width: 640, x: 400 }),
    ],
  },
  "ta-da": {
    seconds: 1.4, words: ["ta-da"], size: 220,
    beads: (p) => one("nora", { ...jumps(p, 2, 2.2), ears: 0.9, ear2: 0.9, joy: true }, { width: 730, coat: 25 }),
  },
};

/** Draws one of them at `p`, from 0 to 1 through its loop, on nothing. */
export function drawSticker(ctx: CanvasRenderingContext2D, { words = [], size = 190, beads, says }: Sticker, p: number) {
  ctx.clearRect(0, 0, SIDE, SIDE);
  const spots = beads(p);
  const texts: Parameters<Write>[] = [];
  const write: Write = (...text) => void texts.push(text);
  if (says) says(p, write);
  words.forEach((line, i) => write(line, SIDE / 2, 90 + (i + 0.5) * size * 0.86, size));
  const letters = (color: string, edge: number) => {
    for (const [text, x, y, high, wide = 1] of texts) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(Math.abs(wide) < 0.02 ? 0.02 : wide, 1);
      ctx.font = `800 ${high}px Gabarito`;
      ctx.letterSpacing = `${-high * 0.02}px`;
      ctx.textAlign = "center";
      ctx.lineJoin = "round";
      ctx.fillStyle = ctx.strokeStyle = color;
      if (edge) {
        ctx.lineWidth = edge * 2;
        ctx.strokeText(text, 0, high * 0.34);
      }
      ctx.fillText(text, 0, high * 0.34);
      ctx.restore();
    }
  };
  // The white shape first, and then nothing is painted outside of it: no shadow on somebody's chat.
  for (const s of spots) if (s.r > 0.3) disc(ctx, s.x, s.y, s.r * (s.as === "dot" ? 1.47 : 1) + EDGE, "#ffffff");
  letters("#ffffff", EDGE);
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  paintBeads(ctx, spots);
  letters(INK, 0);
  ctx.restore();
}
