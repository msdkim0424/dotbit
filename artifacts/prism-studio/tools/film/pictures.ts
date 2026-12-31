// A fish and a frog of our own, made of beads like the pictures in the app. The app draws its pictures from the emoji of
// the device it runs on; those belong to the maker of the device, so a film can't use them.
import type { Spot } from "../../src/beads/paint";
import { SNUG } from "../../src/beads/pose";

const BEADS = 24;
const CELL = 10;
const SIDE = BEADS * CELL;

type Paint = (ctx: CanvasRenderingContext2D) => void;
const oval = (ctx: CanvasRenderingContext2D, color: string, x: number, y: number, rx: number, ry: number, turn = 0) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  ctx.fill();
};

/** Everything here is on a square of 240. */
const fish: Paint = (ctx) => {
  ctx.fillStyle = "#3478d8";
  ctx.beginPath();
  ctx.moveTo(168, 120);
  ctx.lineTo(238, 62);
  ctx.lineTo(222, 120);
  ctx.lineTo(238, 178);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(78, 74);
  ctx.quadraticCurveTo(120, 18, 160, 78);
  ctx.fill();
  oval(ctx, "#5aa2ff", 98, 120, 94, 62);
  oval(ctx, "#cfe5ff", 88, 148, 66, 32);
  oval(ctx, "#3478d8", 122, 126, 20, 13, 0.4);
  oval(ctx, "#ffffff", 48, 104, 19, 19);
  oval(ctx, "#1b1c21", 46, 105, 11, 11);
};
const frog: Paint = (ctx) => {
  oval(ctx, "#1f9d57", 62, 62, 40, 42);
  oval(ctx, "#1f9d57", 178, 62, 40, 42);
  oval(ctx, "#2ebd6b", 120, 132, 112, 84);
  oval(ctx, "#a9ecc3", 120, 172, 80, 42);
  oval(ctx, "#ffffff", 62, 60, 26, 28);
  oval(ctx, "#ffffff", 178, 60, 26, 28);
  oval(ctx, "#1b1c21", 66, 62, 14, 16);
  oval(ctx, "#1b1c21", 174, 62, 14, 16);
  ctx.strokeStyle = "#1b1c21";
  ctx.lineWidth = 11;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(66, 138);
  ctx.quadraticCurveTo(120, 178, 174, 138);
  ctx.stroke();
};
export const PICTURES = { fish, frog };

const made = new Map<Paint, { c: number; r: number; color: string }[]>();
/** The picture in beads, `size` across, with its middle at x, y. */
export function picture(paint: Paint, x: number, y: number, size: number): Spot[] {
  let cells = made.get(paint);
  if (!cells) {
    cells = [];
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIDE;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    paint(ctx);
    const { data } = ctx.getImageData(0, 0, SIDE, SIDE);
    for (let r = 0; r < BEADS; r++) {
      for (let c = 0; c < BEADS; c++) {
        const i = ((r * CELL + CELL / 2) * SIDE + c * CELL + CELL / 2) * 4;
        if (data[i + 3] > 127) cells.push({ c, r, color: `rgb(${data[i]} ${data[i + 1]} ${data[i + 2]})` });
      }
    }
    made.set(paint, cells);
  }
  const step = size / BEADS;
  return cells.map(({ c, r, color }) => ({ x: x + (c + 0.5 - BEADS / 2) * step, y: y + (r + 0.5 - BEADS / 2) * step, r: step * SNUG, color, as: "dot" as const }));
}
