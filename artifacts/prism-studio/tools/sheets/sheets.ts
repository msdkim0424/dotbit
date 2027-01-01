// The pages to print on /b-and-d: a bed for the wall, b and d to trace, and a way to bed that is all b's. The fifth is a page
// from /color. Deb is on them, because she mixes up the same two. The tricks are from the pages in src/landing/sheets.ts.
import { stillPose } from "../../src/beads/acting";
import { castBeads } from "../../src/beads/cast";
import { disc, INK, paintBeads, type Spot } from "../../src/beads/paint";
import { COLS, ROWS } from "../../src/beads/pose";
import { drawDream } from "../../src/landing/dreamSheet";
import { CRAYONS, HIDDEN } from "../../src/landing/hidden";
import { drawCode, HIGH, paper, W, WIDE } from "../../src/landing/sheet";
import { BALL, BAT, drawn } from "../../src/landing/tips";
import { LETTERS } from "../../src/session/letters";
import { dotsAlong, GAP, type Point } from "../../src/session/trace";
import { CODE } from "./code";

type Ctx = CanvasRenderingContext2D;
type Write = Awaited<ReturnType<typeof paper>>["write"];
const [PINK, SKY, WOOD, DARK, TRACE, GREY] = ["#f9a8b4", "#bfe1fb", "#c98a4b", "#7a4a24", "#cfd3dd", "#8d9099"];
const WHITE = "#ffffff";

// ---------------------------------------------------------------------------
// Letters, as the app writes them
// ---------------------------------------------------------------------------

const strokesOf = (name: string) => LETTERS.find((l) => l.letter === name)!.strokes;
const SPAN = new Map<string, [left: number, right: number]>();
/** From where to where a letter goes across, on its page of 100 by 150. */
function span(name: string): [number, number] {
  if (!SPAN.has(name)) {
    const across = strokesOf(name).flatMap(dotsAlong).map(({ x }) => x);
    SPAN.set(name, [Math.min(...across), Math.max(...across)]);
  }
  return SPAN.get(name)!;
}
/** A letter that stands on y, with the middle of its first line at x. */
function letter(ctx: Ctx, name: string, x: number, y: number, unit: number, thick: number, color = INK, strokes = strokesOf(name)) {
  ctx.save();
  ctx.translate(x - span(name)[0] * unit, y - 110 * unit);
  ctx.scale(unit, unit);
  ctx.strokeStyle = color;
  ctx.lineWidth = thick;
  ctx.lineCap = ctx.lineJoin = "round";
  for (const stroke of strokes) ctx.stroke(new Path2D(stroke));
  ctx.restore();
}
const wideOf = (name: string) => span(name)[1] - span(name)[0];

const far = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
/** Dots along a stroke, about `gap` apart. */
const along = (stroke: string, gap: number): Point[] =>
  dotsAlong(stroke.replace(/-?[\d.]+/g, (n) => `${(Number(n) * GAP) / gap}`)).map(({ x, y }) => ({ x: (x * gap) / GAP, y: (y * gap) / GAP }));
/** As many beads as fit next to each other on the part of a stroke that is clear of some others. */
function beadsOn(stroke: string, others: Point[], gap: number): Point[] {
  const fine = along(stroke, 0.5).filter((p) => others.every((q) => far(p, q) >= gap));
  const length = (fine.length - 1) * far(fine[0], fine[1]);
  const many = Math.round(length / gap);
  return Array.from({ length: many + 1 }, (_, i) => fine[Math.round((i / many) * (fine.length - 1))]);
}

/** Beads to colour, with a number in each: the order is the one a pencil goes in. Says how many there are. */
function numbered(ctx: Ctx, write: Write, name: "b" | "d", x: number, y: number, unit: number) {
  const gap = 12.2;
  const strokes = strokesOf(name);
  const post = name === "b" ? 0 : 1;
  const line = along(strokes[post], gap);
  const beads = strokes.flatMap((stroke, i) => (i === post ? line : beadsOn(stroke, line, gap)));
  beads.forEach((p, i) => {
    const [cx, cy, r] = [x + (p.x - span(name)[0]) * unit, y + (p.y - 110) * unit, gap * unit * 0.475];
    disc(ctx, cx, cy, r, WHITE);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 3.5, 0, Math.PI * 2);
    ctx.stroke();
    write(`${i + 1}`, cx, cy + r * 0.38, r * 1.04, 800, "center");
  });
  return beads.length;
}

/** The line to write on, and the one that small letters reach. */
function lines(ctx: Ctx, y: number, unit: number, from = 0, to = W) {
  ctx.save();
  ctx.strokeStyle = GREY;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(from, y);
  ctx.lineTo(to, y);
  ctx.stroke();
  ctx.setLineDash([18, 22]);
  ctx.beginPath();
  ctx.moveTo(from, y - 60 * unit);
  ctx.lineTo(to, y - 60 * unit);
  ctx.stroke();
  ctx.restore();
}

/** A letter to go over, with a dot where the pencil starts. */
function faint(ctx: Ctx, name: string, x: number, y: number, unit: number) {
  letter(ctx, name, x, y, unit, 9, TRACE);
  const [start] = dotsAlong(strokesOf(name)[0]);
  disc(ctx, x + (start.x - span(name)[0]) * unit, y + (start.y - 110) * unit, unit * 3.4, INK);
}

// ---------------------------------------------------------------------------
// Things that start with b or d, in beads
// ---------------------------------------------------------------------------

const COLORS: Record<string, string> = { ...Object.fromEntries(Object.entries(CRAYONS).map(([key, [, color]]) => [key, color])), W: "#f6f7f9", D: DARK, S: WOOD, T: "#efc58e" };
delete COLORS["."];
/** From above, where it is round, and from the side. */
const DRUM = [".RYRYR.", "RWWWWWR", "YWWWWWY", "RWWWWWR", "YWWWWWY", "RWWWWWR", ".RYRYR."];
const DRUMMING = [
  ".TT.........TT.",
  ".TTS.......STT.",
  "....S.....S....",
  "..WWWSWWWSWWW..",
  ".WWWWWSWSWWWWW.",
  ".RWWWWWWWWWWWR.",
  ".RRRWWWWWWWRRR.",
  ".YRRRRRYRRRRRY.",
  ".RYRRRYRYRRRYR.",
  ".RRYRYRRRYRYRR.",
  ".RRRYRRRRRYRRR.",
  "..RRRRRRRRRRR..",
  "....RRRRRRR....",
];
const STICK = [".T.", "TTT", "TTT", ".T.", ".S.", ".S.", ".S.", ".S.", ".S.", ".S.", ".S.", ".S.", ".S.", ".S."];
const BATS = BAT.map((row) => row.replaceAll("W", "S").replaceAll("K", "D"));
const DOG = [
  "....NNNNNNN....",
  "...NNNNNNNNN...",
  ".DDNNNNNNNNNDD.",
  "DDDNNNNNNNNNDDD",
  "DDDNKKNNNKKNDDD",
  "DDDNKKNNNKKNDDD",
  "DDDNNNNNNNNNDDD",
  "DDDNNWWWWWNNDDD",
  ".DDNWWKKKWWNDD.",
  "..DNWWWKWWWND..",
  "...NWKWWWKWN...",
  "...NNWKKKWNN...",
  "....NWWPPWN....",
  ".....NNPPN.....",
];
const DOOR = [
  ".SSSSSSSSS.",
  ".SNNNNNNNS.",
  ".SNDDNDDNS.",
  ".SNDDNDDNS.",
  ".SNDDNDDNS.",
  ".SNNNNNNNS.",
  ".SNNNNNYNS.",
  ".SNDDNDDNS.",
  ".SNDDNDDNS.",
  ".SNDDNDDNS.",
  ".SNDDNDDNS.",
  ".SNNNNNNNS.",
  "SSSSSSSSSSS",
];
const beadsOf = (word: string) => HIDDEN.find((h) => h.word === word)!.beads;
/** Where the parts of a letter are: the bat and the ball, or the drum and the drumstick. Its left side is at x, and y is the ground. */
function parts(ctx: Ctx, of: "b" | "d", x: number, y: number, step: number) {
  const put = (rows: string[], left: number) => paintBeads(ctx, drawn(rows, COLORS, x + (left + rows[0].length / 2) * step, y - (rows.length / 2) * step, step));
  // The bat's drawing has three empty beads on its left, and four on its right.
  if (of === "b") {
    put(BATS, -0.5);
    put(BALL, 5.2);
  } else {
    put(DRUM, 0);
    put(STICK, 7.3);
  }
}
/** How many beads wide each of them is. */
const PARTS = { b: 12.2, d: 10.3 };

const deb = (x: number, floor: number, wide: number, cue: Parameters<typeof stillPose>[0]): Spot[] =>
  castBeads("mochi", x - wide / 2, floor - (wide * ROWS) / COLS, wide, stillPose(cue));

// ---------------------------------------------------------------------------
// The pages
// ---------------------------------------------------------------------------

const [THICK, APART] = [17, 27];
/** How wide the bed is, without the round ends of its posts. */
const BED = wideOf("b") + wideOf("e") + wideOf("d") + 2 * APART;
/** The word bed is one: b is where it starts, and d is where it ends. Somebody may be asleep in it. */
function bed(ctx: Ctx, x: number, y: number, unit: number, asleep: boolean) {
  const at = { b: x, e: x + (wideOf("b") + APART) * unit, d: x + (wideOf("b") + APART + wideOf("e") + APART) * unit };
  const [left, right] = [x, x + BED * unit];
  const middle = (left + right) / 2;
  /** So many units above the small letters. */
  const up = (units: number) => y - (60 + THICK / 2 - 2 + units) * unit;
  ctx.fillStyle = SKY;
  ctx.beginPath();
  ctx.roundRect(middle - 47 * unit, up(asleep ? 46 : 33), 94 * unit, 40 * unit, 15 * unit);
  ctx.fill();
  const chin = 21;
  if (asleep) paintBeads(ctx, deb(middle, up(chin - 9.5), 66 * unit, { mood: "asleep" }));
  // The blanket goes up to her chin, and lies lower next to her. Its edge is folded over.
  const blanket = (low: number) => {
    ctx.beginPath();
    ctx.moveTo(left, up(0));
    ctx.lineTo(left, up(chin - 9 - low));
    ctx.bezierCurveTo(left + 24 * unit, up(chin - 9 - low), middle - 52 * unit, up(chin - low), middle - 30 * unit, up(chin - low));
    ctx.lineTo(middle + 30 * unit, up(chin - low));
    ctx.bezierCurveTo(middle + 52 * unit, up(chin - low), right - 24 * unit, up(chin - 9 - low), right, up(chin - 9 - low));
    ctx.lineTo(right, up(0));
    ctx.fill();
  };
  ctx.fillStyle = "#fcd9df";
  blanket(0);
  ctx.fillStyle = PINK;
  blanket(6);
  // The posts are as tall as in a handwriting book: twice as high as the small letters.
  letter(ctx, "b", at.b, y, unit, THICK, INK, strokesOf("b").map((s) => s.replace(" 12 ", " -10 ")));
  letter(ctx, "e", at.e, y, unit, THICK);
  letter(ctx, "d", at.d, y, unit, THICK, INK, strokesOf("d").map((s) => s.replace(" 12 ", " -10 ")));
  return { b: at.b + (wideOf("b") * unit) / 2, d: at.d + (wideOf("d") * unit) / 2 };
}

const poster = (ctx: Ctx, write: Write) => {
  write("Deb goes to bed.", W / 2, 150, 176, 800, "center");
  const unit = 7.6;
  const at = bed(ctx, (W - BED * unit) / 2, 1290, unit, true);
  write("b comes first.", at.b, 1456, 78, 800, "center");
  write("d comes last.", at.d, 1456, 78, 800, "center");
  const [size, step, floor] = [4.1, 32, 2150];
  for (const of of ["b", "d"] as const) {
    const wide = (wideOf(of) + THICK) * size;
    const left = W * (of === "b" ? 0.25 : 0.75) - (wide + 84 + PARTS[of] * step) / 2;
    letter(ctx, of, left + (THICK / 2) * size, floor - (THICK / 2) * size, size, THICK);
    parts(ctx, of, left + wide + 84, floor, step);
    write(SAYS[of], W * (of === "b" ? 0.25 : 0.75), 2290, 62, 600, "center");
  }
};

const SAYS = { b: "First the bat, then the ball.", d: "First the drum, then the stick." };
const WORDS = { b: ["bat", "ball", "bed"], d: ["dog", "duck", "dad"] };
/** A word, without its first letter or with that one to go over. Says how wide it is. */
function word(ctx: Ctx, text: string, x: number, y: number, unit: number, first: "faint" | "none", put = true) {
  let at = x;
  [...text].forEach((name, i) => {
    if (i && put) letter(ctx, name, at, y, unit, 9);
    else if (put && first === "faint") faint(ctx, name, at, y, unit);
    at += (wideOf(name) + 24) * unit;
  });
  return at - 24 * unit - x;
}
const named = (ctx: Ctx, write: Write) => {
  ctx.fillRect(0, 378, 400, 5);
  write("Name", 0, 430, 46, 600);
};
const scan = (ctx: Ctx, write: Write, y: number) => {
  drawCode(ctx, W - 300, y, 300, CODE);
  write("Scan to play", W - 150, y + 354, 44, 600, "center");
};

const trace = (of: "b" | "d") => (ctx: Ctx, write: Write) => {
  write(SAYS[of], W / 2, 112, 122, 800, "center");
  const many = numbered(ctx, write, of, 70, 1362, 8.3);
  write(`Color the beads from 1 to ${many}. Then write it, and say its sound.`, W / 2, 200, 58, 600, "center");
  named(ctx, write);

  const middle = 1030;
  parts(ctx, of, middle - (PARTS[of] * 37) / 2, 990, 37);
  paintBeads(ctx, deb(middle + 20, 1390, 440, { mood: "celebrating", watch: { x: -0.7, y: -0.9 } }));
  scan(ctx, write, 1000);

  const unit = 2.1;
  const rows = [1690, 1985, 2280];
  rows.forEach((y) => lines(ctx, y, unit));
  for (let i = 0; i < 8; i++) faint(ctx, of, 50 + (i * W) / 8, rows[0], unit);
  for (let i = 0; i < 2; i++) faint(ctx, of, 50 + (i * W) / 8, rows[1], unit);
  const wide = WORDS[of].map((text) => word(ctx, text, 0, 0, unit, "none", false));
  const between = (W - 100 - wide.reduce((a, b) => a + b, 0)) / (wide.length - 1);
  let x = 50;
  WORDS[of].forEach((text, i) => {
    word(ctx, text, x, rows[2], unit, "faint");
    x += wide[i] + between;
  });
};

/** b is the way to bed, and d is everywhere else. */
const WAY = ["bdbbbdbbb", "bdbdbdbdb", "bbbdbbbdb", "ddddddddb", "ddbbbdbbb", "ddbdbdbdd", "bbbdbbbdd"];
const find = (ctx: Ctx, write: Write) => {
  write("Deb wants to go to bed.", W / 2, 112, 122, 800, "center");
  write("Step only on b.", W / 2, 200, 58, 600, "center");
  const step = W / WAY[0].length;
  const top = 634;
  WAY.forEach((row, r) => [...row].forEach((name, c) => {
    const [x, y] = [(c + 0.5) * step, top + r * step];
    ctx.strokeStyle = GREY;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, step * 0.465, 0, Math.PI * 2);
    ctx.stroke();
    letter(ctx, name, x - wideOf(name) / 2, y + 52, 1, 11);
  }));
  paintBeads(ctx, deb(step * 0.5 + 62, top - step * 0.5, 320, { mood: "celebrating", watch: { x: 0.2, y: 0.9 } }));
  bed(ctx, 24, 2340, 1.95, false);
  scan(ctx, write, 1996);
};

const THINGS: [word: string, rows: string[]][] = [
  ["bus", beadsOf("bus")], ["dog", DOG], ["duck", beadsOf("duck")], ["bee", beadsOf("bee")],
  ["drum", DRUMMING], ["ball", BALL], ["bat", BATS], ["door", DOOR],
];
const either = (ctx: Ctx, write: Write) => {
  write("b or d?", W / 2, 112, 122, 800, "center");
  write("Say the word. Then write how it starts.", W / 2, 200, 58, 600, "center");
  named(ctx, write);
  paintBeads(ctx, deb(W - 190, 560, 370, { mood: "idle", watch: { x: -0.8, y: 0.9 } }));
  const unit = 1.84;
  THINGS.forEach(([text, rows], i) => {
    const x = i % 2 ? W / 2 + 46 : 0;
    const y = 880 + Math.floor(i / 2) * 430;
    // The small ones have bigger beads.
    const seen = rows.filter((row) => /[^.]/.test(row));
    const step = seen.length < 9 ? 31 : Math.min(21, 290 / seen.length);
    paintBeads(ctx, drawn(seen, COLORS, x + 160, y - 110, step));
    const at = x + 360;
    ctx.fillStyle = INK;
    ctx.fillRect(at - 22, y + 14, wideOf(text[0]) * unit + 44, 6);
    word(ctx, text, at, y, unit, "none");
  });
};

/** The same bed with two hands, as a child sees them: knuckles together and thumbs up. 600 by 400, on a ground of its own. */
function hands(ctx: Ctx) {
  const [skin, shade] = ["#ffc233", "#e39f17"];
  ctx.fillStyle = PINK;
  ctx.fillRect(0, 0, 600, 400);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(300, 0);
    ctx.scale(side, 1);
    const box = (color: string, x: number, y: number, wide: number, high: number, round: number | number[]) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x, y, wide, high, round);
      ctx.fill();
    };
    // The arm, the thumb, and a fist with the lines between its fingers
    box(skin, 150, 226, 200, 96, 0);
    box(skin, 128, 50, 64, 220, 32);
    for (let i = 0; i < 4; i++) box(skin, 4, 160 + i * 46, 176, 50, [0, 24, 24, 0].map((r, n) => (n === 0 || n === 3 ? 25 : r)));
    ctx.strokeStyle = shade;
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 1; i < 4; i++) {
      ctx.moveTo(22, 160 + i * 46 + 2);
      ctx.lineTo(104, 160 + i * 46 + 2);
    }
    ctx.stroke();
    ctx.restore();
  }
  for (const [name, x] of [["b", 140], ["d", 460 - wideOf("d") * 2.5]] as const) letter(ctx, name, x, 322, 2.5, 6.4, WHITE);
}

type Page = (canvas: HTMLCanvasElement) => Promise<unknown>;
const on = (draw: (ctx: Ctx, write: Write) => void): Page => async (canvas) => {
  const { ctx, write } = await paper(canvas);
  draw(ctx, write);
};
/** By the names they are saved under (src/landing/sheets.ts). */
const PAGES: Record<string, Page> = {
  "b-and-d-poster": on(poster),
  "trace-b-worksheet": on(trace("b")),
  "find-b-worksheet": on(find),
  "trace-d-worksheet": on(trace("d")),
  "b-or-d-worksheet": on(either),
  "color-b-and-d-worksheet": (canvas) => drawDream(canvas, HIDDEN.find((h) => h.word === "Deb")!, "b-or-d"),
};
const HANDS = Object.assign(document.createElement("canvas"), { width: 1200, height: 800 });
Object.assign(window, {
  sheets: {
    hands() {
      const ctx = HANDS.getContext("2d")!;
      ctx.reset();
      ctx.scale(2, 2);
      hands(ctx);
      return HANDS.toDataURL("image/jpeg", 0.85);
    },
    names: Object.keys(PAGES),
    /** As a PNG, `scale` of its full size. */
    async draw(name: string, scale = 1, type = "image/png", quality?: number) {
      const canvas = document.createElement("canvas");
      await PAGES[name](canvas);
      if (scale === 1) return canvas.toDataURL(type, quality);
      const small = Object.assign(document.createElement("canvas"), { width: WIDE * scale, height: HIGH * scale });
      const ctx = small.getContext("2d")!;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(canvas, 0, 0, small.width, small.height);
      return small.toDataURL(type, quality);
    },
  },
});
