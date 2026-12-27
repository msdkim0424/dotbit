// Everything in FiveStudy Kids is made of one thing: craft beads, the kind children iron into pictures.
// bead.svg is only the light and shade of one bead, lit from the top left; the colour is whatever it is laid on.
// Pages use it through the .bead class (index.css), canvases through paintBeads below, so they always match.

import beadUrl from "./bead.svg";

export const INK = "#1b1c21";

export interface Spot {
  x: number;
  y: number;
  /** Radius. */
  r: number;
  color: string;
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
  img.src = beadUrl;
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

/** Paints beads, with every shadow under every bead. `scale` turns the spots' units into canvas pixels. */
export function paintBeads(ctx: CanvasRenderingContext2D, spots: Spot[], scale = 1) {
  const seen = spots.filter((s) => s.r > 0.3);
  for (const { x, y, r } of seen) {
    const size = Math.max(2, Math.round(r * 2.6 * scale));
    ctx.drawImage(shadowStamp(size), (x + r * 0.3) * scale - size / 2, (y + r * 0.42) * scale - size / 2);
  }
  for (const { x, y, r, color } of seen) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x * scale, y * scale, r * scale, 0, Math.PI * 2);
    ctx.fill();
    if (!light) continue;
    const size = Math.max(2, Math.round(r * 2 * scale));
    ctx.drawImage(shadeStamp(size), x * scale - size / 2, y * scale - size / 2);
  }
}
