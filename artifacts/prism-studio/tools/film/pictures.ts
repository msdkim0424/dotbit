// Pictures of our own, made of beads like the ones in the app. The app draws its pictures from the emoji of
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
const shape = (ctx: CanvasRenderingContext2D, color: string, points: [number, number][]) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.fill();
};
const box = (ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number, round = 0) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, round);
  ctx.fill();
};
const line = (ctx: CanvasRenderingContext2D, color: string, wide: number, draw: () => void) => {
  ctx.strokeStyle = color;
  ctx.lineWidth = wide;
  ctx.lineCap = "round";
  ctx.beginPath();
  draw();
  ctx.stroke();
};
const DARK = "#1b1c21";
/** Whole beads, by column and row: for eyes and mouths, which are too small to come out of a curve. */
const dots = (ctx: CanvasRenderingContext2D, color: string, ...cells: [c: number, r: number, wide?: number, tall?: number][]) => {
  ctx.fillStyle = color;
  for (const [c, r, wide = 1, tall = 1] of cells) ctx.fillRect(c * CELL, r * CELL, wide * CELL, tall * CELL);
};

const sun: Paint = (ctx) => {
  for (let i = 0; i < 8; i++) {
    const turn = (i / 8) * Math.PI * 2;
    oval(ctx, "#ff9f2e", 120 + Math.cos(turn) * 96, 120 + Math.sin(turn) * 96, 24, 13, turn);
  }
  oval(ctx, "#ffc233", 120, 120, 72, 72);
  dots(ctx, DARK, [8, 10, 2, 2], [14, 10, 2, 2], [9, 14], [14, 14], [10, 15, 4]);
};
const moon: Paint = (ctx) => {
  oval(ctx, "#ffd76a", 112, 120, 104, 104);
  ctx.globalCompositeOperation = "destination-out";
  oval(ctx, DARK, 166, 92, 84, 84);
  ctx.globalCompositeOperation = "source-over";
  dots(ctx, DARK, [4, 12], [7, 12], [5, 13, 2]);
  dots(ctx, "#ffb45c", [6, 16, 2]);
};
const bee: Paint = (ctx) => {
  oval(ctx, "#a9d8ff", 92, 62, 34, 50, -0.5);
  oval(ctx, "#cfe8ff", 146, 58, 34, 50, 0.4);
  shape(ctx, DARK, [[214, 122], [238, 138], [214, 154]]);
  oval(ctx, "#ffc233", 122, 140, 98, 64);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(122, 140, 98, 64, 0, 0, Math.PI * 2);
  ctx.clip();
  for (const x of [104, 146, 188]) box(ctx, DARK, x, 60, 20, 160);
  ctx.restore();
  dots(ctx, DARK, [5, 11, 2, 2], [4, 15], [5, 16, 2]);
};
const duck: Paint = (ctx) => {
  shape(ctx, "#ffc233", [[186, 122], [236, 92], [224, 168]]);
  oval(ctx, "#ffc233", 132, 158, 92, 62);
  oval(ctx, "#ffc233", 78, 76, 56, 54);
  oval(ctx, "#ff8a3c", 24, 92, 26, 14);
  oval(ctx, "#f0a71f", 146, 154, 48, 30, -0.15);
  dots(ctx, "#ffffff", [6, 5, 3, 3]);
  dots(ctx, DARK, [6, 6, 2, 2]);
};
const hat: Paint = (ctx) => {
  box(ctx, "#ff7a6b", 62, 34, 116, 150, 14);
  box(ctx, "#ffc233", 62, 128, 116, 32);
  box(ctx, "#ff7a6b", 10, 160, 220, 40, 20);
};
const egg: Paint = (ctx) => {
  oval(ctx, "#ffffff", 104, 128, 92, 74, -0.2);
  oval(ctx, "#ffffff", 164, 116, 66, 62);
  oval(ctx, "#ffffff", 134, 172, 70, 46);
  oval(ctx, "#ffc233", 126, 124, 46, 44);
  oval(ctx, "#ffe08a", 110, 108, 14, 12);
};
const cup: Paint = (ctx) => {
  line(ctx, "#3478d8", 20, () => ctx.arc(182, 132, 32, -Math.PI / 2, Math.PI / 2));
  shape(ctx, "#5aa2ff", [[34, 66], [190, 66], [172, 214], [52, 214]]);
  box(ctx, "#cfe5ff", 30, 52, 164, 28, 14);
  dots(ctx, "#ffffff", [7, 11, 2, 2], [13, 11, 2, 2], [10, 15, 2, 2]);
};
const bus: Paint = (ctx) => {
  box(ctx, "#ffc233", 10, 58, 220, 126, 26);
  for (const x of [30, 82, 134]) box(ctx, "#bfe1fb", x, 80, 40, 40, 6);
  box(ctx, "#bfe1fb", 186, 80, 34, 60, 6);
  box(ctx, "#ff7a6b", 10, 140, 220, 16);
  for (const x of [66, 176]) {
    oval(ctx, DARK, x, 186, 28, 28);
    oval(ctx, "#e6e6ea", x, 186, 11, 11);
  }
};
const sock: Paint = (ctx) => {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(98, 14, 84, 160, 10);
  ctx.roundRect(28, 152, 154, 68, 34);
  ctx.clip();
  ctx.fillStyle = "#2ad69b";
  ctx.fillRect(0, 0, SIDE, SIDE);
  for (const y of [54, 98]) box(ctx, "#ffffff", 0, y, SIDE, 22);
  box(ctx, "#ff7a6b", 0, 150, 60, 80);
  box(ctx, "#ff7a6b", 0, 0, SIDE, 36);
  ctx.restore();
};
const pig: Paint = (ctx) => {
  shape(ctx, "#f28aa0", [[24, 18], [108, 44], [34, 104]]);
  shape(ctx, "#f28aa0", [[216, 18], [132, 44], [206, 104]]);
  oval(ctx, "#ffb3c1", 120, 130, 106, 92);
  oval(ctx, "#f28aa0", 120, 156, 48, 34);
  dots(ctx, DARK, [10, 15, 1, 2], [13, 15, 1, 2], [6, 10, 2, 2], [16, 10, 2, 2]);
};
const cat: Paint = (ctx) => {
  shape(ctx, "#ff9f2e", [[22, 18], [104, 62], [30, 126]]);
  shape(ctx, "#ff9f2e", [[218, 18], [136, 62], [210, 126]]);
  oval(ctx, "#ff9f2e", 120, 136, 104, 86);
  oval(ctx, "#ffe7c4", 120, 172, 52, 36);
  dots(ctx, DARK, [6, 12, 2, 2], [16, 12, 2, 2], [9, 17], [10, 18], [11, 17, 2], [13, 18], [14, 17]);
  dots(ctx, "#f28aa0", [11, 15, 2]);
};
export const PICTURES = { fish, frog, sun, moon, bee, duck, hat, egg, cup, bus, sock, pig, cat };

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

/** A drawing in beads around x, y, with a letter for each colour. */
export function drawing(rows: string[], colors: Record<string, string>, x: number, y: number, step: number): Spot[] {
  return rows.flatMap((row, r) => [...row].flatMap((key, c) => (colors[key]
    ? [{ x: x + (c - (row.length - 1) / 2) * step, y: y + (r - (rows.length - 1) / 2) * step, r: step * SNUG, color: colors[key], as: "dot" as const, layer: 9 }]
    : [])));
}
