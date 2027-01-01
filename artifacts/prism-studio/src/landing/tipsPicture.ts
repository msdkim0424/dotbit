// What helps, as one tall picture for a parent to send to someone or keep: who does it, the three tips with what they look like,
// and where to read more. The same pictures are the pins (tools/posts).
import { stillPose } from "../beads/acting";
import { castBeads } from "../beads/cast";
import { beadReady, INK, paintBeads } from "../beads/paint";
import { COLS, ROWS } from "../beads/pose";
import { ADVICE, DOES, type HabitOf, LOOK } from "./friends";
import { TIP, TIPS } from "./tips";

export type Ctx = CanvasRenderingContext2D;
export const TALL = { wide: 1000, high: 1500 };
const WHITE = "#ffffff";

export function font(ctx: Ctx, size: number, weight = 800) {
  ctx.font = `${weight} ${size}px Gabarito`;
  ctx.letterSpacing = `${-size * 0.015}px`;
}
/** Writes from x, y down in lines that fit, and says where the next one would be. What belongs together has a space that doesn't break. */
export function write(ctx: Ctx, text: string, x: number, y: number, size: number, wide: number, { weight = 800, color = INK, high = 1.34 } = {}): number {
  font(ctx, size, weight);
  ctx.textAlign = "left";
  ctx.fillStyle = color;
  const lines = [""];
  for (const word of text.split(" ")) {
    const longer = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (ctx.measureText(longer).width <= wide) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * size * high));
  return y + lines.length * size * high;
}
/** A title on one line, as big as it can be. */
export function title(ctx: Ctx, text: string, x: number, y: number, size: number, wide: number) {
  font(ctx, size);
  write(ctx, text, x, y, Math.min(size, (size * wide) / ctx.measureText(text).width), Infinity);
}
/** A tip's picture on its ground, in a box of its own. */
export function drawTip(ctx: Ctx, of: HabitOf, i: number, x: number, y: number, wide: number, round = 0, above = 0) {
  const scale = wide / TIP.wide;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, wide, above + TIP.high * scale, round);
  ctx.clip();
  ctx.fillStyle = TIPS[of].ground;
  ctx.fillRect(x, y, wide, above + TIP.high * scale);
  ctx.translate(x, y + above);
  ctx.scale(scale, scale);
  TIPS[of].pictures[i](ctx);
  ctx.restore();
}
/** That friend, with its feet at floor. */
export function friend(ctx: Ctx, of: HabitOf, x: number, floor: number, wide: number, mood: "celebrating" | "idle" = "celebrating") {
  const pose = stillPose({ mood, watch: { x: -0.7, y: -0.8 } });
  paintBeads(ctx, castBeads(LOOK[of].who, x - wide / 2, floor - (wide * ROWS) / COLS, wide, pose));
}

/** The beads and Gabarito have to be there. */
export function drawTips(ctx: Ctx, of: HabitOf) {
  const { wide, high } = TALL;
  const [side, room] = [64, wide - 128];
  const color = of === "jeff" ? WHITE : INK;
  ctx.fillStyle = LOOK[of].ground;
  ctx.fillRect(0, 0, wide, high);
  const under = write(ctx, DOES[of], side, 148, 92, room, { high: 1.04, color });
  write(ctx, "Yours too? Three things that help:", side, under + 14, 42, room, { weight: 600, color });
  const top = under + 84;
  ctx.fillStyle = WHITE;
  ctx.beginPath();
  ctx.roundRect(0, top, wide, high - top, [48, 48, 0, 0]);
  ctx.fill();
  ADVICE[of].helps.forEach(([name, text], i) => {
    const y = top + 48 + i * 318;
    const x = side + 441;
    drawTip(ctx, of, i, side, y, 405, 32);
    title(ctx, name, x, y + 46, 43, wide - side - x);
    write(ctx, text, x, y + 98, 32, wide - side - x, { weight: 600, high: 1.32 });
  });
  friend(ctx, of, 852, top + 3, 188);
  write(ctx, `kids.fivestudy.com/${of}`, side, high - 46, 40, room);
}

export async function tipsPicture(of: HabitOf): Promise<File> {
  await Promise.all([beadReady(), ...[800, 600].map((weight) => document.fonts.load(`${weight} 60px Gabarito`))]);
  const canvas = Object.assign(document.createElement("canvas"), { width: TALL.wide, height: TALL.high });
  drawTips(canvas.getContext("2d")!, of);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  if (!blob) throw new Error("No picture");
  return new File([blob], `what-helps-${of}.png`, { type: "image/png" });
}
