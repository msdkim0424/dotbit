// The sheet that /chart prints: Nora with a number in each of her 25 beads, for a child to colour one a night, the lamb they
// make, and a code that opens the app. It is all one picture, so the paper looks like the page, and it can be sent too.
import { CODE } from "../beads/code";
import { LAYER, noraBeads, WOOL } from "../beads/nora";
import { beadReady, disc, type Draw, INK, paintBeads, type Spot } from "../beads/paint";
import { COLS } from "../beads/pose";

/** In tenths of a millimetre, with a margin all round. It fits on A4 and on Letter paper (chart.css). */
export const WIDE = 2000;
export const HIGH = 2640;
const MARGIN = 72;
/** Between the margins. */
export const W = WIDE - 2 * MARGIN;

/**
 * Her wool on paper. In the app some of her beads are nearly behind her cheeks, and here a number has to fit into each one:
 * 16 round the edge, 6 over her ears, and the 3 on her forehead a little lower. In Nora's own units (nora.ts).
 */
const EDGE = Array.from({ length: 16 }, (_, i) => {
  const a = -Math.PI / 2 + ((i + 0.5) / 16) * Math.PI * 2;
  const wobble = Math.sin(i * 2.4 + 0.6) * 0.14;
  return [13 + Math.cos(a) * (10.76 + wobble), 10.3 + Math.sin(a) * (9.06 + wobble), 2.43 + wobble / 2] as const;
});
const OVER = Array.from({ length: 6 }, (_, i) => {
  const a = (-90 - 65.7 + i * 26.3) * (Math.PI / 180);
  return [13 + Math.cos(a) * 7.97, 10.3 + Math.sin(a) * 6.15, 2.15] as const;
});
const LOWER = 0.59;
/** Which bead gets which number: the next one is always somewhere else, and the last one is in the middle of her forehead. */
const ORDER = [1, 8, 17, 15, 6, 22, 13, 20, 4, 11, 18, 2, 9, 23, 0, 21, 7, 14, 16, 5, 12, 19, 3, 10, 24];

/** The part of a bead that nothing is in front of: its middle, and how much room there is around that. */
function openPart(bead: Spot, front: Spot[]) {
  const others = front.filter((s) => Math.hypot(s.x - bead.x, s.y - bead.y) < s.r * 1.5 + bead.r);
  let best = { x: 0, y: 0, room: 0 };
  for (let out = 0; out < 0.9; out += 0.1) {
    for (let a = 0; a < 24; a++) {
      const x = Math.cos((a / 12) * Math.PI) * out * bead.r;
      const y = Math.sin((a / 12) * Math.PI) * out * bead.r;
      const room = Math.min(bead.r * (1 - out), ...others.map((s) => Math.hypot(s.x - bead.x - x, s.y - bead.y - y) - s.r * (s.as === "dot" ? 1.47 : 1)));
      if (room > best.room + 0.5) best = { x, y, room };
    }
  }
  return best;
}

/** A bead without a colour: a line around it, and its number in the open part. */
export const blank = (line: number, number = "", at = { x: 0, y: 0, room: 0 }): Draw => (ctx, x, y, r) => {
  disc(ctx, x, y, r, "#ffffff");
  ctx.strokeStyle = INK;
  ctx.lineWidth = line;
  ctx.beginPath();
  ctx.arc(x, y, r - line / 2, 0, Math.PI * 2);
  ctx.stroke();
  const size = Math.min(r * 0.86, at.room * 1.2);
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.letterSpacing = "0px";
  ctx.font = `800 ${size}px Gabarito`;
  ctx.fillText(number, x + at.x, y + at.y + size * 0.35);
};

/** Nora with her numbers. The beads a child has already are in their colours. */
function nora(x: number, y: number, step: number, wool: readonly string[]): Spot[] {
  const spots = noraBeads(x, y, step * COLS);
  const body = spots.filter((s) => s.layer !== LAYER.wool && s.layer !== LAYER.fringe);
  const bead = ([c, r, radius]: readonly [number, number, number], layer: number): Spot => ({ x: x + c * step, y: y + r * step, r: radius * step, color: WOOL, layer });
  const beads = [
    ...[...EDGE, ...OVER].map((at) => bead(at, LAYER.wool)),
    ...spots.filter((s) => s.layer === LAYER.fringe).map((s) => ({ ...s, as: undefined, y: s.y + LOWER * step })),
  ];
  return [...body, ...beads.map((one, i) => {
    const night = ORDER.indexOf(i);
    if (wool[night]) return { ...one, color: wool[night] };
    const front = [...beads.slice(i + 1), ...(one.layer === LAYER.wool ? body.filter((s) => s.layer === LAYER.head) : [])];
    return { ...one, draw: blank(5, `${night + 1}`, openPart(one, front)) };
  })];
}
/** Her lamb, to colour in when it is there. */
const lamb = (x: number, y: number, width: number): Spot[] => noraBeads(x, y, width).map((s) => (s.color === WOOL ? { ...s, draw: blank(4) } : s));

/** The code, `size` wide. Its three big corners are whole and the rest of it are beads. */
export function drawCode(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, code = CODE) {
  const n = code.length;
  const step = size / n;
  const inCorner = (c: number, r: number) => (c < 7 || c >= n - 7) && r < 7 || c < 7 && r >= n - 7;
  code.forEach((row, r) => [...row].forEach((dark, c) => {
    if (dark === "#" && !inCorner(c, r)) disc(ctx, x + (c + 0.5) * step, y + (r + 0.5) * step, step * 0.52, INK);
  }));
  for (const [c, r] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
    for (const [inset, color] of [[0, INK], [1, "#ffffff"], [2, INK]] as const) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x + (c + inset) * step, y + (r + inset) * step, (7 - 2 * inset) * step, (7 - 2 * inset) * step, (2 - inset * 0.55) * step);
      ctx.fill();
    }
  }
}

/** White paper with the code and our name at the bottom, once everything is loaded. What comes on it starts at the margins. */
export async function paper(canvas: HTMLCanvasElement) {
  const icon = new Image();
  icon.src = `${import.meta.env.BASE_URL}icon-192.png`;
  await Promise.all([beadReady(), icon.decode(), ...[800, 600].map((weight) => document.fonts.load(`${weight} 60px Gabarito`))]);
  canvas.width = WIDE;
  canvas.height = HIGH;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, WIDE, HIGH);
  ctx.translate(MARGIN, MARGIN);
  const write = (text: string, x: number, y: number, size: number, weight: 600 | 800, align: CanvasTextAlign = "left") => {
    ctx.font = `${weight} ${size}px Gabarito`;
    ctx.letterSpacing = `${-size * 0.015}px`;
    ctx.textAlign = align;
    ctx.fillStyle = INK;
    ctx.fillText(text, x, y);
  };
  ctx.drawImage(icon, 0, 2412, 84, 84);
  write("kids.fivestudy.com", 104, 2471, 50, 800);
  write("Ten minutes of math, reading and writing a night, for ages 4 to 8", W, 2471, 44, 600, "right");
  return { ctx, write };
}

/** Draws the sheet, for a child with a name and some beads, or for anyone. */
export async function drawSheet(canvas: HTMLCanvasElement, { name, wool }: { name?: string; wool: readonly string[] }) {
  const { ctx, write } = await paper(canvas);
  const title = name ? `${name}'s beads` : "My beads";
  ctx.font = "800 100px Gabarito";
  write(title, W / 2, 158, Math.min(200, (W / ctx.measureText(title).width) * 96), 800, "center");
  write("Ten minutes a night, then color the next number.", W / 2, 272, 74, 600, "center");
  paintBeads(ctx, nora(57, 410, 67, wool));

  paintBeads(ctx, lamb(-14, 1938, 484));
  write("25 beads make a lamb.", 520, 2050, 88, 800);
  ctx.fillRect(520, 2250, 880, 5);
  write("Its name", 520, 2308, 50, 600);

  drawCode(ctx, W - 340, 1950, 340);
  write("Scan to play", W - 170, 2350, 46, 600, "center");
}
