// First sketches of the sheep. Units are bead steps on the 26 x 22 board.
import { beadReady, disc, INK, paintBeads, type Draw, type Spot } from "../../src/beads/paint";

const board = document.getElementById("board")!;
export function card(label: string, w: number, h: number, ground: string, make: (unit: number) => Spot[], s = 2) {
  const f = document.createElement("figure"), c = document.createElement("canvas"), cap = document.createElement("figcaption");
  c.width = w * s; c.height = h * s; c.style.width = `${w}px`; c.style.height = `${h}px`; c.style.background = ground;
  cap.textContent = label; f.append(c, cap); board.append(f);
  paintBeads(c.getContext("2d")!, make(w / 30), s);
}

const curve = (dip: number, waves = 1, thick = 0.33): Draw => (ctx, x, y, r) => {
  const wide = (r * 2) / waves;
  ctx.strokeStyle = INK; ctx.lineWidth = r * thick; ctx.lineCap = ctx.lineJoin = "round";
  ctx.beginPath(); ctx.moveTo(x - r, y);
  for (let left = x - r, n = 0; n < waves; n++, left += wide) ctx.quadraticCurveTo(left + wide / 2, y + r * dip * 2, left + wide, y);
  ctx.stroke();
};
const eye: Draw = (ctx, x, y, r) => {
  disc(ctx, x, y, r, INK); disc(ctx, x - r * 0.32, y - r * 0.34, r * 0.38, "#fff"); disc(ctx, x + r * 0.38, y + r * 0.4, r * 0.17, "rgb(255 255 255 / .8)");
};
const nose: Draw = (ctx, x, y, r) => { ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.72, 0, 0, 7); ctx.fill(); };

export interface Opt { skin: string; wool: string; cheek: string; ring: number; r: number; inner: number; ears: "side" | "down"; colors?: Record<number, string>; as?: "ball"; headW?: number; headH?: number; tuft?: number }

export function nora(o: Opt, unit: number, ox = 2, oy = 2): Spot[] {
  const spots: Spot[] = [];
  const at = (x: number, y: number, r: number, rest: Partial<Spot>): Spot => ({ x: (ox + x) * unit, y: (oy + y) * unit, r: r * unit, color: o.wool, ...rest });
  const cx = 13, cy = 11.6;
  // feet
  for (const side of [-1, 1]) for (let r = 0; r < 3; r++) for (let c = -1.5; c <= 1.5; c++) spots.push(at(cx + side * 4.2 + c, 19.4 + r, 0.485, { color: o.skin, as: "dot" }));
  // wool, back to front
  let n = 0;
  const col = () => o.colors?.[n++];
  const put = (x: number, y: number, r: number) => { const c = col(); spots.push(at(x, y, r, { color: c ?? o.wool, as: o.as })); };
  for (let i = 0; i < o.ring; i++) { const a = -Math.PI / 2 + (i / o.ring) * Math.PI * 2; put(cx + Math.cos(a) * 8.6, cy + Math.sin(a) * 7.1, o.r); }
  for (let i = 0; i < o.inner; i++) { const a = -Math.PI / 2 + ((i + 0.5) / o.inner) * Math.PI * 2; put(cx + Math.cos(a) * 5.6, cy + Math.sin(a) * 4.6, o.r); }
  // head: small beads in an oval, with ears
  const hw = o.headW ?? 5.6, hh = o.headH ?? 4.9, hy = 12.6;
  const head: [number, number][] = [];
  for (let y = -6; y <= 6; y++) for (let x = -6.5; x <= 6.5; x++) if ((x / hw) ** 2 + (y / hh) ** 2 <= 1.02) head.push([cx + x, hy + y]);
  const ear = o.ears === "side"
    ? [[-9.5, -1.5], [-8.5, -1.5], [-7.5, -1.5], [-6.5, -1.5], [-9.5, -0.5], [-8.5, -0.5], [-7.5, -0.5], [-6.5, -0.5], [-8.5, 0.5], [-7.5, 0.5], [-8.5, -2.5], [-7.5, -2.5]]
    : [[-7.5, -2.5], [-6.5, -2.5], [-8.5, -1.5], [-7.5, -1.5], [-6.5, -1.5], [-9.5, -0.5], [-8.5, -0.5], [-7.5, -0.5], [-9.5, 0.5], [-8.5, 0.5], [-7.5, 0.5], [-9.5, 1.5], [-8.5, 1.5]];
  for (const side of [-1, 1]) for (const [x, y] of ear) head.push([cx - side * x, hy + y]);
  for (const [x, y] of head) spots.push(at(x, y, 0.485, { color: o.skin, as: "dot" }));
  // face: a five on a die. Two eyes, a nose, two cheeks.
  for (const side of [-1, 1]) spots.push(at(cx + side * 4.1, hy + 2.6, 1.15, { draw: (ctx, x, y, r) => disc(ctx, x, y, r, o.cheek) }));
  for (const side of [-1, 1]) spots.push(at(cx + side * 3, hy - 0.2, 1.55, { draw: eye }));
  spots.push(at(cx, hy + 1.5, 0.62, { draw: nose }));
  spots.push(at(cx, hy + 2.3, 1.35, { draw: curve(0.5) }));
  return spots;
}

export function tuft(o: Opt, unit: number, ox = 2, oy = 2): Spot[] {
  const at = (x: number, y: number, r: number): Spot => ({ x: (ox + x) * unit, y: (oy + y) * unit, r: r * unit, color: o.wool, as: o.as });
  const n = o.tuft ?? 3;
  return n === 3 ? [at(10.6, 7.9, 1.75), at(15.4, 7.9, 1.75), at(13, 7.2, 2.05)] : [at(13, 7.4, 2.2)];
}

export function draw(label: string, w: number, h: number, ground: string, o: Opt, s = 2) {
  const f = document.createElement("figure"), c = document.createElement("canvas"), cap = document.createElement("figcaption");
  c.width = w * s; c.height = h * s; c.style.width = `${w}px`; c.style.height = `${h}px`; c.style.background = ground;
  cap.textContent = label; f.append(c, cap); board.append(f);
  const u = w / 30, ctx = c.getContext("2d")!;
  paintBeads(ctx, nora(o, u), s);
  paintBeads(ctx, tuft(o, u), s);
}
