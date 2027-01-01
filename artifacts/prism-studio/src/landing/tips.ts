// What helps, as a picture for each of the three tips on a friend's page (friends.ts has the words, in the same order). They are
// also on the picture posts (tools/posts). Each is 600 by 400, and stands on that friend's own ground.
import { stillPose } from "../beads/acting";
import { castBeads } from "../beads/cast";
import { disc, INK, paintBeads, type Spot } from "../beads/paint";
import { frog, type Paint, picture } from "../beads/picture";
import { COLS, ROWS, SNUG } from "../beads/pose";
import { GROUND } from "../lib/ground";
import type { HabitOf } from "./friends";

export const TIP = { wide: 600, high: 400 };
type Ctx = CanvasRenderingContext2D;
const [BLUE, RED, YELLOW, MINT] = ["#5aa2ff", "#ff7a6b", "#ffc233", "#2ad69b"];
const WHITE = "#ffffff";
/** A letter that isn't its turn yet. */
const FAINT = "rgb(27 28 33 / 0.13)";

function write(ctx: Ctx, text: string, x: number, y: number, size: number, color = INK) {
  ctx.font = `800 ${size}px Gabarito`;
  ctx.letterSpacing = `${-size * 0.015}px`;
  ctx.textAlign = "center";
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
function box(ctx: Ctx, color: string, x: number, y: number, w: number, h: number, round: number) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, round);
  ctx.fill();
}
function line(ctx: Ctx, color: string, wide: number, path: () => void) {
  ctx.strokeStyle = color;
  ctx.lineWidth = wide;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.beginPath();
  path();
  ctx.stroke();
}
/** Beads to count, each with what is said when it is touched. */
function count(ctx: Ctx, beads: [x: number, y: number, color: string, says?: string][], r: number) {
  paintBeads(ctx, beads.map(([x, y, color]): Spot => ({ x, y, r, color })));
  for (const [x, y, , says] of beads) if (says) write(ctx, says, x, y + r * 0.36, r * 1.04);
}
/** What somebody says, with the tail's tip at x, y. */
function bubble(ctx: Ctx, text: string, x: number, y: number, wide: number, size: number, side: 1 | -1) {
  const high = size * 1.5;
  const left = side > 0 ? x - wide * 0.24 : x - wide * 0.76;
  ctx.fillStyle = WHITE;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + side * 8, y - 40);
  ctx.lineTo(x + side * 52, y - 40);
  ctx.fill();
  box(ctx, WHITE, left, y - 30 - high, wide, high, high * 0.34);
  write(ctx, text, left + wide / 2, y - 30 - high * 0.5 + size * 0.34, size);
}
/** A drawing in small beads, with a letter for each colour. Its middle is at x, y. */
export const drawn = (rows: string[], colors: Record<string, string>, x: number, y: number, step: number): Spot[] =>
  rows.flatMap((row, r) => [...row].flatMap((key, c) => (colors[key]
    ? [{ x: x + (c - (row.length - 1) / 2) * step, y: y + (r - (rows.length - 1) / 2) * step, r: step * SNUG, color: colors[key], as: "dot" as const }]
    : [])));

// ---------------------------------------------------------------------------
// Deb: b and d
// ---------------------------------------------------------------------------

const oneLetter = (ctx: Ctx) => {
  write(ctx, "b", 205, 312, 340);
  write(ctx, "d", 405, 312, 340, FAINT);
};

const bucket: Paint = (ctx) => {
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(120, 96, 74, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = RED;
  ctx.beginPath();
  for (const [x, y] of [[34, 96], [206, 96], [180, 228], [60, 228]]) ctx.lineTo(x, y);
  ctx.fill();
  ctx.fillStyle = YELLOW;
  ctx.fillRect(28, 88, 184, 34);
};
/** With a finger, on the beach. */
const big = (ctx: Ctx) => {
  ctx.fillStyle = "#f7dfb4";
  ctx.beginPath();
  ctx.moveTo(0, 118);
  ctx.quadraticCurveTo(210, 20, 600, 92);
  ctx.lineTo(600, 400);
  ctx.lineTo(0, 400);
  ctx.fill();
  const b = () => {
    ctx.moveTo(206, 112);
    ctx.lineTo(206, 330);
    ctx.moveTo(206, 268);
    ctx.arc(268, 268, 62, Math.PI, Math.PI * 3);
  };
  // The sand stands a little higher next to it, where the light comes from.
  ctx.save();
  ctx.translate(4, 5);
  line(ctx, "#fff3da", 46, b);
  ctx.restore();
  line(ctx, "#d3a768", 42, b);
  paintBeads(ctx, picture(bucket, 474, 236, 168));
};

export const BAT = ["..WWW......", ".WWWWW.....", ".WWWWW.....", ".WWWWW.....", ".WWWWW.....", ".WWWWW.....", "..WWW......", "..WWW......", "..WWW......", "...W.......", "...W.......", "...W.......", "...W.......", "..KKK......"];
export const BALL = [".OOOOO.", "ORWWWRO", "OWRWRWO", "OWRWRWO", "OWRWRWO", "ORWWWRO", ".OOOOO."].map((row) => row.replaceAll("O", "W"));
const batAndBall = (ctx: Ctx) => {
  const step = 21.5;
  // The bat stands where the line of a b is, and the ball lies where its round part is.
  paintBeads(ctx, drawn(BAT, { W: "#c98a4b", K: "#7a4a24" }, 268, 196, step));
  paintBeads(ctx, drawn(BALL, { W: WHITE, R: RED }, 320, 271, step));
  write(ctx, "1", 130, 128, 84);
  write(ctx, "2", 458, 296, 84);
};

// ---------------------------------------------------------------------------
// Viv: the first letter, and a guess
// ---------------------------------------------------------------------------

/** One bead under each letter, to press while it is said. */
const everySound = (ctx: Ctx) => {
  const size = 220;
  ctx.font = `800 ${size}px Gabarito`;
  ctx.letterSpacing = "0px";
  const wide = [..."frog"].map((letter) => ctx.measureText(letter).width);
  let x = (TIP.wide - wide.reduce((a, b) => a + b, 0)) / 2;
  const beads = wide.map((w): Spot => {
    const at = x + w / 2;
    x += w;
    return { x: at, y: 318, r: 27, color: YELLOW };
  });
  [..."frog"].forEach((letter, i) => write(ctx, letter, beads[i].x, 222, size));
  paintBeads(ctx, beads);
};

/** Only its eyes look out. */
const covered = (ctx: Ctx) => {
  write(ctx, "frog", 168, 236, 138);
  paintBeads(ctx, picture(frog, 440, 196, 236));
  box(ctx, WHITE, 308, 170, 264, 176, 24);
  write(ctx, "?", 440, 306, 132);
};

const WORDS: [word: string, changed: number][] = [["mat", -1], ["sat", 0], ["sag", 2], ["sap", 2]];
const oneChange = (ctx: Ctx) => WORDS.forEach(([word, changed], i) => {
  const [x, y, size] = [i % 2 ? 436 : 164, i > 1 ? 336 : 158, 138];
  ctx.font = `800 ${size}px Gabarito`;
  ctx.letterSpacing = "0px";
  const wide = [...word].map((letter) => ctx.measureText(letter).width);
  let left = x - wide.reduce((a, b) => a + b, 0) / 2;
  wide.forEach((w, n) => {
    if (n === changed) box(ctx, YELLOW, left - 5, y - size * 0.68, w + 10, size * 0.98, 20);
    left += w;
  });
  left = x - wide.reduce((a, b) => a + b, 0) / 2;
  [...word].forEach((letter, n) => {
    write(ctx, letter, left + wide[n] / 2, y, size);
    left += wide[n];
  });
});

// ---------------------------------------------------------------------------
// Hank: everything from one
// ---------------------------------------------------------------------------

/** Five under a hand, and three next to it. */
const hidden = (ctx: Ctx) => {
  for (const [x, y, turn] of [[76, 180, -0.5], [116, 132, -0.2], [166, 116, 0], [216, 130, 0.2]]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    box(ctx, WHITE, -24, -44, 48, 130, 24);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(252, 244);
  ctx.rotate(0.95);
  box(ctx, WHITE, -24, -52, 48, 110, 24);
  ctx.restore();
  box(ctx, WHITE, 60, 162, 186, 170, 74);
  write(ctx, "5", 153, 292, 128);
  count(ctx, [[360, 250, BLUE, "6"], [446, 250, BLUE, "7"], [532, 250, BLUE, "8"]], 38);
};

/** From square three, four on. */
const board = (ctx: Ctx) => {
  const [side, gap] = [60, 9];
  const at = (n: number) => 39 + (n - 1) * (side + gap) + side / 2;
  for (let n = 1; n <= 8; n++) {
    box(ctx, n === 7 ? INK : WHITE, at(n) - side / 2, 262, side, side, 15);
    write(ctx, String(n), at(n), 305, 36, n === 7 ? WHITE : INK);
  }
  line(ctx, INK, 7, () => {
    for (let n = 3; n < 7; n++) {
      ctx.moveTo(at(n) + 7, 236);
      ctx.quadraticCurveTo((at(n) + at(n + 1)) / 2, 176, at(n + 1) - 7, 236);
    }
  });
  paintBeads(ctx, [{ x: at(3) - 6, y: 232, r: 27, color: RED }]);
  ctx.save();
  ctx.translate(446, 92);
  ctx.rotate(0.14);
  box(ctx, WHITE, -54, -54, 108, 108, 26);
  for (const [x, y] of [[-23, -23], [23, -23], [-23, 23], [23, 23]]) disc(ctx, x, y, 11, INK);
  ctx.restore();
};

const stairs = (ctx: Ctx) => {
  ["6", "7", "8", "?"].forEach((says, i) => {
    const top = 318 - i * 68;
    ctx.fillStyle = "#ffedc2";
    ctx.beginPath();
    ctx.roundRect(60 + i * 126, top, 540, 400, [18, 0, 0, 0]);
    ctx.fill();
  });
  ["6", "7", "8", "?"].forEach((says, i) => write(ctx, says, 123 + i * 126, 318 - i * 68 + 66, 66));
  const wide = 148;
  paintBeads(ctx, castBeads("bibo", 123 - wide / 2, 321 - (wide * ROWS) / COLS, wide, stillPose({ mood: "celebrating", watch: { x: 0.9, y: -0.8 } })));
};

// ---------------------------------------------------------------------------
// Jeff: before he counts
// ---------------------------------------------------------------------------

const touched = (ctx: Ctx) => {
  const at = (i: number) => 75 + i * 90;
  count(ctx, Array.from({ length: 6 }, (_, i): [number, number, string] => [at(i), 246, i < 3 ? YELLOW : WHITE]), 39);
  [1, 2, 3].forEach((n, i) => write(ctx, String(n), at(i), 176, 76, WHITE));
  disc(ctx, at(2), 246, 39, "rgb(27 28 33 / 0.3)");
};

/** Six, and a ring round all of them. */
const ring = (ctx: Ctx) => {
  line(ctx, "#8a5a33", 13, () => {
    ctx.moveTo(196, 112);
    ctx.quadraticCurveTo(196, 74, 224, 56);
  });
  count(ctx, [[120, 152, MINT], [196, 152, MINT], [272, 152, MINT], [158, 222, MINT], [234, 222, MINT], [196, 292, MINT]], 37);
  line(ctx, WHITE, 11, () => ctx.ellipse(196, 208, 168, 158, -0.1, -0.9, Math.PI * 2 - 1.15));
  bubble(ctx, "Six.", 420, 262, 196, 88, 1);
};

const guesses = (ctx: Ctx) => {
  bubble(ctx, "7?", 176, 206, 170, 96, -1);
  bubble(ctx, "9?", 424, 206, 170, 96, 1);
  count(ctx, Array.from({ length: 6 }, (_, i): [number, number, string] => [75 + i * 90, 300, i % 2 ? RED : BLUE]), 39);
};

export const TIPS: Record<HabitOf, { ground: string; pictures: ((ctx: Ctx) => void)[] }> = {
  deb: { ground: GROUND.sky, pictures: [oneLetter, big, batAndBall] },
  viv: { ground: GROUND.pink, pictures: [everySound, covered, oneChange] },
  hank: { ground: GROUND.sun, pictures: [hidden, board, stairs] },
  jeff: { ground: GROUND.green, pictures: [touched, ring, guesses] },
};
