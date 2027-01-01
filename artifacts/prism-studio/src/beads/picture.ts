// A painting turned into beads: one bead for every bit of it, in the colour it has in the middle of that bit. The app itself
// takes its pictures from the emoji of the device it runs on (session/DotPicture.tsx). Those belong to the maker of the device,
// so what we send to people or print, and the films (tools/film/pictures.ts), have paintings of our own.
import type { Spot } from "./paint";
import { SNUG } from "./pose";

const BEADS = 24;
export const CELL = 10;
/** Every painting is on a square this wide. */
export const SIDE = BEADS * CELL;

export type Paint = (ctx: CanvasRenderingContext2D) => void;
export const oval = (ctx: CanvasRenderingContext2D, color: string, x: number, y: number, rx: number, ry: number, turn = 0) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  ctx.fill();
};

export const frog: Paint = (ctx) => {
  oval(ctx, "#1f9d57", 62, 62, 40, 42);
  oval(ctx, "#1f9d57", 178, 62, 40, 42);
  oval(ctx, "#2ebd6b", 120, 130, 112, 84);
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
