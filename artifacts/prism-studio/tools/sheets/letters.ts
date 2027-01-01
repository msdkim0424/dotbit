// Letters as the app writes them, the bed that b, e and d make, and two fists that look like it. For the pages to print
// (sheets.ts) and for the film (tools/film/bed.ts).
import { stillPose } from "../../src/beads/acting";
import { castBeads } from "../../src/beads/cast";
import { INK, paintBeads, type Spot } from "../../src/beads/paint";
import { COLS, ROWS } from "../../src/beads/pose";
import { LETTERS } from "../../src/session/letters";
import { dotsAlong } from "../../src/session/trace";

export type Ctx = CanvasRenderingContext2D;
/** The blanket with its edge folded over, and the pillow. */
export const [PINK, FOLD, SKY] = ["#f9a8b4", "#fcd9df", "#bfe1fb"];

export const strokesOf = (name: string) => LETTERS.find((l) => l.letter === name)!.strokes;
/** With posts twice as high as the small letters, as in a handwriting book. */
export const tall = (name: string) => strokesOf(name).map((s) => s.replace(" 12 ", " -10 "));

const SPAN = new Map<string, [left: number, right: number]>();
/** From where to where a letter goes across, on its page of 100 by 150. */
export function span(name: string): [number, number] {
  if (!SPAN.has(name)) {
    const across = strokesOf(name).flatMap(dotsAlong).map(({ x }) => x);
    SPAN.set(name, [Math.min(...across), Math.max(...across)]);
  }
  return SPAN.get(name)!;
}
/** A letter that stands on y, with the middle of its first line at x. */
export function letter(ctx: Ctx, name: string, x: number, y: number, unit: number, thick: number, color = INK, strokes = strokesOf(name)) {
  ctx.save();
  ctx.translate(x - span(name)[0] * unit, y - 110 * unit);
  ctx.scale(unit, unit);
  ctx.strokeStyle = color;
  ctx.lineWidth = thick;
  ctx.lineCap = ctx.lineJoin = "round";
  for (const stroke of strokes) ctx.stroke(new Path2D(stroke));
  ctx.restore();
}
export const wideOf = (name: string) => span(name)[1] - span(name)[0];

export const [THICK, APART] = [17, 27];
/** How wide the bed is, without the round ends of its posts. */
export const BED = wideOf("b") + wideOf("e") + wideOf("d") + 2 * APART;

export const deb = (x: number, floor: number, wide: number, cue: Parameters<typeof stillPose>[0]): Spot[] =>
  castBeads("mochi", x - wide / 2, floor - (wide * ROWS) / COLS, wide, stillPose(cue));

/** The word bed is one: b is where it starts, and d is where it ends. Somebody may be asleep in it. */
export function bed(ctx: Ctx, x: number, y: number, unit: number, asleep: boolean) {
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
  ctx.fillStyle = FOLD;
  blanket(0);
  ctx.fillStyle = PINK;
  blanket(6);
  // The posts are as tall as in a handwriting book: twice as high as the small letters.
  letter(ctx, "b", at.b, y, unit, THICK, INK, tall("b"));
  letter(ctx, "e", at.e, y, unit, THICK);
  letter(ctx, "d", at.d, y, unit, THICK, INK, tall("d"));
  return { b: at.b + (wideOf("b") * unit) / 2, d: at.d + (wideOf("d") * unit) / 2 };
}

/** One of two hands, as a child sees them, on a page of 600 by 400: knuckles in the middle, and the thumb `up` from 0 to 1. */
export function fist(ctx: Ctx, side: -1 | 1, up = 1) {
  const [skin, shade] = ["#ffc233", "#e39f17"];
  ctx.save();
  ctx.translate(300, 0);
  ctx.scale(side, 1);
  const box = (x: number, y: number, wide: number, high: number, round: number | number[]) => {
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.roundRect(x, y, wide, high, round);
    ctx.fill();
  };
  // The arm, the thumb, and a fist with the lines between its fingers
  box(150, 226, 200, 96, 0);
  box(128, 160 - 110 * up, 64, 110 + 110 * up, 32);
  for (let i = 0; i < 4; i++) box(4, 160 + i * 46, 176, 50, [25, 24, 24, 25]);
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
/** Where b and d go on them: on the ground at 322, 2.5 times as big. */
export const ON_HANDS = [["b", 140], ["d", 460 - wideOf("d") * 2.5]] as const;
