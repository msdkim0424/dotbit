// The sheet that /color prints: Nora asleep, and her dream above her, full of beads with a number, a sum or a letter on each.
// The answer is a colour in the key, and then there is something to see in the dream, and a word to write.
import { LAYER, noraBeads, WOOL } from "../beads/nora";
import { disc, INK, paintBeads } from "../beads/paint";
import { ASLEEP } from "../beads/pose";
import { ACROSS, CRAYONS, type Hidden, type Level, puzzleOf } from "./hidden";
import { blank, drawCode, paper, W } from "./sheet";

const SKY = "#8cc8f7";
const GREY = "#8d9099";
/** The dream: its middle, and how wide a bead in it is. */
const X = W / 2;
const Y = 1010;
const STEP = 97;
const ROUND = STEP * 7.86;
export const RADIUS = STEP * 0.46;
/** Where a bead of the dream is on the paper. */
export const beadAt = (c: number, r: number) => ({ x: X + (c - (ACROSS - 1) / 2) * STEP, y: Y + (r - (ACROSS - 1) / 2) * STEP });

const HOW: Record<Level, string> = {
  numbers: "The number in each bead tells you the color.",
  adding: "Do the math in each bead. The answer tells you the color.",
  taking: "Do the math in each bead. The answer tells you the color.",
  "past-ten": "Do the math in each bead. The answer tells you the color.",
  "b-or-d": "Is it b or d? The letter in each bead tells you the color.",
};

export async function drawDream(canvas: HTMLCanvasElement, hidden: Hidden, level: Level) {
  const { ctx, write } = await paper(canvas);
  const { beads, key } = puzzleOf(hidden, level);
  const ring = (x: number, y: number, r: number, line: number) => {
    ctx.strokeStyle = SKY;
    ctx.lineWidth = line;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  };

  write(hidden.word === "sheep" ? "Whose year is 2027?" : "What is Nora dreaming about?", W / 2, 112, 122, 800, "center");
  write(HOW[level], W / 2, 200, 58, 600, "center");

  ctx.fillRect(0, 378, 400, 5);
  write("Name", 0, 430, 46, 600);

  // The dream
  ring(X, Y, ROUND, 12);
  for (const { c, r, ask } of beads) {
    const { x, y } = beadAt(c, r);
    ctx.strokeStyle = GREY;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    write(ask, x, y + (ask.length > 2 ? 14 : level === "b-or-d" ? 16 : 19), ask.length > 3 ? 37 : ask.length > 2 ? 43 : 56, 600, "center");
  }

  // Nora, for whoever has beads left to color
  for (const [x, y, r] of [[484, 1866, 16], [513, 1812, 25], [558, 1748, 36]]) ring(x, y, r, 8);
  paintBeads(ctx, noraBeads(-16, 1700, 560, { ...ASLEEP, bubble: 0 })
    .map((s) => (s.color === WOOL ? { ...s, as: undefined, draw: blank(4) } : s))
    .filter((s) => s.layer !== LAYER.bubble));

  // The key, in two columns
  const rows = Math.max(3, Math.ceil(key.length / 2));
  const high = Math.min(112, 344 / rows);
  key.forEach(({ crayon, answer }, i) => {
    const x = 700 + Math.floor(i / rows) * 400;
    const y = 1908 + (i % rows) * high;
    const [name, color] = CRAYONS[crayon];
    const r = Math.min(46, high * 0.45);
    disc(ctx, x, y, r, crayon === "." ? "#ffffff" : color);
    if (crayon === ".") {
      ctx.strokeStyle = GREY;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, r - 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.font = `800 ${r * 1.14}px Gabarito`;
    ctx.fillStyle = crayon === "K" ? "#ffffff" : INK;
    ctx.textAlign = "center";
    ctx.fillText(answer, x, y + r * (level === "b-or-d" ? 0.32 : 0.4));
    write(crayon === "." ? "leave it" : name, x + r + 22, y + 19, 58, 600);
  });
  drawCode(ctx, W - 300, 1850, 300);
  write("Scan to play", W - 150, 2204, 44, 600, "center");

  // The word
  const BOX = 116;
  const GAP = 16;
  ctx.font = "800 84px Gabarito";
  ctx.letterSpacing = "-1.26px";
  const before = ctx.measureText(hidden.before).width;
  const wide = before + 34 + hidden.word.length * (BOX + GAP) - GAP;
  const left = (W - wide) / 2;
  write(hidden.before, left, 2352, 84, 800);
  [...hidden.word].forEach((_, i) => {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(left + before + 34 + i * (BOX + GAP), 2256, BOX, 124, 22);
    ctx.stroke();
  });
}
