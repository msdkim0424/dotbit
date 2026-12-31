// Everything in FiveStudy Kids is made of round, solid beads. bead.svg is only the light and shade of the ones children
// count, trace and string, lit from the top left; the colour is whatever it is laid on. Pages use it through the .bead
// class (index.css), canvases through paintBeads below, so they always match. Where many beads make one picture they are
// smaller and close up. None has a hole: a dark middle looks like a staring eye, and a crowd of them is hard to look at.

export const INK = "#1b1c21";

export interface Spot {
  x: number;
  y: number;
  /** Radius. */
  r: number;
  color: string;
  /** A small solid bead that closes up with the ones around it, a big smooth one, or white wool. Left out: a bead to count. */
  as?: "dot" | "ball" | "wool";
  /** Part of a face, drawn flat on top of the beads. */
  draw?: Draw;
  /** What `draw` draws is turned by this, in radians. */
  turn?: number;
  /** Higher layers go on top of lower ones, shadows and all. */
  layer?: number;
}
/** Draws something at x, y with radius r, in canvas pixels. */
export type Draw = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number) => void;

export function disc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

let light: HTMLImageElement | null = null;
const ready = new Promise<void>((done) => {
  if (typeof Image === "undefined") return;
  const img = new Image();
  img.onload = () => {
    light = img;
    done();
  };
  // Without the shading the beads are flat dots, and everything still works.
  img.onerror = () => done();
  img.src = new URL("./bead.svg", import.meta.url).href;
});
/** Resolves when beads can be painted with their shading. */
export const beadReady = () => ready;

// Shading and shadow at one size, drawn once: scaling them again for every bead of every frame is slow.
const stamps = new Map<string, HTMLCanvasElement>();
function stamp(name: string, size: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const key = `${name}${size}`;
  let made = stamps.get(key);
  if (!made) {
    made = document.createElement("canvas");
    made.width = made.height = size;
    draw(made.getContext("2d")!);
    stamps.set(key, made);
  }
  return made;
}
const shadeStamp = (size: number) => stamp("shade", size, (ctx) => light && ctx.drawImage(light, 0, 0, size, size));
const shadowStamp = (size: number) =>
  stamp("shadow", size, (ctx) => {
    const half = size / 2;
    const soft = ctx.createRadialGradient(half, half, half * 0.52, half, half, half);
    soft.addColorStop(0, "rgb(27 28 33 / 0.26)");
    soft.addColorStop(0.6, "rgb(27 28 33 / 0.12)");
    soft.addColorStop(1, "rgb(27 28 33 / 0)");
    ctx.fillStyle = soft;
    ctx.fillRect(0, 0, size, size);
  });

/** The light on a solid bead. A big one shines more. */
const shineStamp = (size: number, big: boolean) =>
  stamp(big ? "ball" : "dot", size, (ctx) => {
    const half = size / 2;
    const shine = ctx.createRadialGradient(half * 0.65, half * 0.6, 0, half * 0.8, half * 0.75, half * 1.1);
    shine.addColorStop(0, `rgb(255 255 255 / ${big ? 0.6 : 0.34})`);
    shine.addColorStop(1, "rgb(255 255 255 / 0)");
    disc(ctx, half, half, half, "#000");
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = shine;
    ctx.fillRect(0, 0, size, size);
  });

/** The light on a white bead, with a warm shade: ink turns white wool grey. */
const woolStamp = (size: number) =>
  stamp("wool", size, (ctx) => {
    const half = size / 2;
    const shade = ctx.createRadialGradient(half * 0.72, half * 0.66, half * 0.5, half * 0.86, half * 0.82, half * 1.36);
    shade.addColorStop(0, "rgb(255 255 255 / 0.9)");
    shade.addColorStop(0.42, "rgb(255 250 240 / 0)");
    shade.addColorStop(0.72, "rgb(176 128 96 / 0.16)");
    shade.addColorStop(1, "rgb(150 100 76 / 0.46)");
    disc(ctx, half, half, half, "#000");
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, size, size);
  });

/** Paints beads a layer at a time, with every shadow of a layer under its beads. `scale` turns the spots' units into canvas pixels. */
export function paintBeads(ctx: CanvasRenderingContext2D, spots: Spot[], scale = 1) {
  const layers = new Set(spots.map((s) => s.layer ?? 0));
  if (layers.size < 2) return paintLayer(ctx, spots, scale);
  for (const layer of [...layers].sort((a, b) => a - b)) paintLayer(ctx, spots.filter((s) => (s.layer ?? 0) === layer), scale);
}

function paintLayer(ctx: CanvasRenderingContext2D, spots: Spot[], scale: number) {
  const seen = spots.filter((s) => s.r > 0.3);
  const put = (made: HTMLCanvasElement, x: number, y: number) => ctx.drawImage(made, x * scale - made.width / 2, y * scale - made.width / 2);
  // Small beads stand on wider ones in their own colour, a shade darker, so the ground never shows between them.
  // Together they cast one shadow.
  const under = new Map<string, Path2D>();
  const shadow = new Path2D();
  const widen = (path: Path2D, x: number, y: number, r: number) => {
    path.moveTo((x + r) * scale, y * scale);
    path.arc(x * scale, y * scale, r * scale, 0, Math.PI * 2);
  };
  for (const { x, y, r, color, as } of seen) {
    if (as !== "dot") continue;
    if (!under.has(color)) under.set(color, new Path2D());
    widen(under.get(color)!, x, y, r * 1.47);
    widen(shadow, x + r * 0.45, y + r * 0.95, r * 1.47);
  }
  ctx.fillStyle = "rgb(27 28 33 / 0.1)";
  ctx.fill(shadow);
  for (const { x, y, r, as, draw } of seen) {
    if ((!as || as === "wool") && !draw) put(shadowStamp(Math.max(2, Math.round(r * 2.6 * scale))), x + r * 0.3, y + r * 0.42);
  }
  for (const s of seen) if (s.as === "ball") bead(s);
  for (const [color, path] of under) {
    for (const fill of [color, "rgb(27 28 33 / 0.09)"]) {
      ctx.fillStyle = fill;
      ctx.fill(path);
    }
  }
  for (const s of seen) {
    if (s.draw && s.turn) {
      ctx.save();
      ctx.translate(s.x * scale, s.y * scale);
      ctx.rotate(s.turn);
      s.draw(ctx, 0, 0, s.r * scale);
      ctx.restore();
    } else if (s.draw) s.draw(ctx, s.x * scale, s.y * scale, s.r * scale);
    else if (s.as !== "ball") bead(s);
  }

  function bead({ x, y, r, color, as }: Spot) {
    disc(ctx, x * scale, y * scale, r * scale, color);
    const size = Math.max(2, Math.round(r * 2 * scale));
    if (as === "wool") put(woolStamp(size), x, y);
    else if (as) put(shineStamp(size, as === "ball"), x, y);
    else if (light) put(shadeStamp(size), x, y);
  }
}
