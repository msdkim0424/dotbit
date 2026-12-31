// A page from /color as it looks half way, with the strokes of a crayon: the picture on that page and in links to it.
// ../tools/make-icons.mjs saves it.
import { beadAt, drawDream, RADIUS } from "../dreamSheet";
import { CRAYONS, HIDDEN, type Level, puzzleOf } from "../hidden";

/** A number from 0 to 1 that is always the same for the same place. */
const some = (n: number) => Math.abs(Math.sin(n * 127.1 + 311.7) * 43758.5453) % 1;

export async function drawHalfway(canvas: HTMLCanvasElement, word: string, level: Level, rows = 8) {
  const hidden = HIDDEN.find((h) => h.word === word)!;
  await drawDream(canvas, hidden, level);
  const ctx = canvas.getContext("2d")!;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.globalCompositeOperation = "multiply";
  for (const { c, r, crayon } of puzzleOf(hidden, level).beads) {
    // The eyes come first: there are only a few of those
    if (crayon === "." || (r >= rows && crayon !== "K")) continue;
    const { x, y } = beadAt(c, r);
    const seed = r * 15 + c;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.72 + (some(seed) - 0.5) * 0.35);
    ctx.strokeStyle = CRAYONS[crayon][1];
    ctx.lineWidth = 17;
    ctx.globalAlpha = 0.86;
    ctx.beginPath();
    const lines = 7;
    for (let i = 0; i < lines; i++) {
      const at = ((i + 0.5) / lines - 0.5) * 2 * RADIUS * 0.94;
      // One line from side to side, now and then a little over the edge
      const half = Math.sqrt(Math.max(0, RADIUS ** 2 - at ** 2)) - 7 + some(seed * 9 + i) * 8;
      ctx.lineTo(i % 2 ? half : -half, at - 3);
      ctx.lineTo(i % 2 ? -half : half, at + 3);
    }
    ctx.stroke();
    ctx.restore();
  }
}
