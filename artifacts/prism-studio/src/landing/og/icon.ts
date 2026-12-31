// Nora's head for the app icons and the browser tab: asleep, with her wool close round a larger face and bolder lines
// than in the app, so that a fingertip of her is still a sheep. One bead is blue: the first night (beads/wool.ts).
// ../tools/make-icons.mjs saves what is drawn here.
import { LAYER, noraBeads, SKIN, WOOL } from "../../beads/nora";
import { beadReady, type Draw, INK, paintBeads, type Spot } from "../../beads/paint";
import { AWAKE, cheek, COLS, curve, nose, type Pose } from "../../beads/pose";
import { WOOL_COLORS } from "../../beads/wool";

const YELLOW = "#ffc233";
const CHEEK = "#ff8f8f";
const POSE: Pose = { ...AWAKE, lid: 1, tilt: 0.05, ears: -0.35, ear2: -0.35 };
/** The point of her board that is in the middle of the icon, and the neck her head turns about. */
const MIDDLE = { x: 13, y: 11.6 };
const NECK = { x: 13, y: 16.9 };

/** x, y and radius in beads. The first one is blue. */
const RING = Array.from({ length: 11 }, (_, i) => {
  const a = -Math.PI / 2 + ((i + 0.5) / 11) * Math.PI * 2;
  const wobble = Math.sin(i * 2.4 + 0.6);
  return [13 + Math.cos(a) * (7.9 + wobble * 0.2), 12 + Math.sin(a) * (7 + wobble * 0.2), 2.95 + wobble * 0.18];
});
const BEHIND = [[7.8, 10.4, 3.5], [18.2, 10.4, 3.5], [13, 15, 4.6]];
/** x and y from the middle of her head, radius, and what is drawn there. */
const FACE: [number, number, number, Draw][] = [
  [-4.5, 2.9, 1.59, cheek(CHEEK)],
  [4.5, 2.9, 1.59, cheek(CHEEK)],
  [-3.3, 0, 2.14, curve(0.6, 1, 0.42)],
  [3.3, 0, 2.14, curve(0.6, 1, 0.42)],
  [0, 1.7, 0.85, nose],
  [0, 2.75, 1.65, curve(0.5, 1, 0.4)],
];

/** From the middle of her tilted head to her board. */
const onBoard = (c: number, r: number) => ({
  x: NECK.x + c * Math.cos(POSE.tilt) - (r - 4) * Math.sin(POSE.tilt),
  y: NECK.y + c * Math.sin(POSE.tilt) + (r - 4) * Math.cos(POSE.tilt),
});

/** The icon, `size` pixels across and `wide` beads. */
function beads(size: number, wide: number): Spot[] {
  const step = size / wide;
  const left = size / 2 - MIDDLE.x * step;
  const top = size / 2 - MIDDLE.y * step;
  const at = (x: number, y: number, r: number) => ({ x: left + x * step, y: top + y * step, r: r * step });
  const nora = noraBeads(left, top, COLS * step, POSE);
  return [
    ...BEHIND.map(([x, y, r]) => ({ ...at(x, y, r), layer: LAYER.feet, color: WOOL, as: "wool" as const })),
    ...RING.map(([x, y, r], i) => ({ ...at(x, y, r), layer: LAYER.wool, ...(i ? { color: WOOL, as: "wool" as const } : { color: WOOL_COLORS[0] }) })),
    ...nora.filter((s) => s.layer === LAYER.head && !s.draw),
    ...FACE.map(([c, r, radius, draw]) => {
      const { x, y } = onBoard(c, r);
      return { ...at(x, y, radius), layer: LAYER.head, turn: POSE.tilt, color: INK, draw };
    }),
    ...nora.filter((s) => s.layer === LAYER.fringe),
  ];
}

/** `round`: the corners, as a part of the side. Phones cut their own, so most icons are square. */
export async function png(size: number, { wide = 20.6, round = 0 } = {}) {
  await beadReady();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, size * round);
  ctx.clip();
  ctx.fillStyle = YELLOW;
  ctx.fillRect(0, 0, size, size);
  paintBeads(ctx, beads(size, wide));
  return canvas.toDataURL("image/png");
}

/** For the browser tab, where beads would be smaller than a pixel: the same head in flat shapes. */
export function svg() {
  const wide = 19;
  const n = (v: number) => String(Math.round(v * 100) / 100);
  const circle = (x: number, y: number, r: number, fill: string) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}"/>`;
  const arc = (x: number, y: number, r: number, dip: number) => `<path d="M${n(x - r)} ${n(y)}Q${n(x)} ${n(y + r * dip * 2)} ${n(x + r)} ${n(y)}"/>`;
  const ear = (side: number) => `<ellipse cx="${n(side * 7.4)}" cy="-1" rx="2.6" ry="1.55" transform="rotate(${side * 22} ${n(side * 6)} -1)"/>`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${wide}">`,
    `<rect width="${wide}" height="${wide}" rx="${n(wide * 0.22)}" fill="${YELLOW}"/>`,
    `<g transform="translate(${n(wide / 2 - MIDDLE.x)} ${n(wide / 2 - MIDDLE.y)})">`,
    ...RING.map(([x, y, r], i) => circle(x, y, r + 0.1, i ? WOOL : WOOL_COLORS[0])),
    ...BEHIND.map(([x, y, r]) => circle(x, y, r, WOOL)),
    `<g transform="translate(13 12.9) rotate(${n((POSE.tilt * 180) / Math.PI)})">`,
    `<g fill="${SKIN}">${ear(-1)}${ear(1)}<rect x="-6.4" y="-5.4" width="12.8" height="10.9" rx="4.4"/></g>`,
    circle(-4.4, 2.9, 1.7, CHEEK), circle(4.4, 2.9, 1.7, CHEEK),
    `<g fill="none" stroke="${INK}" stroke-width="1.05" stroke-linecap="round">${arc(-3.3, 0, 2.1, 0.6)}${arc(3.3, 0, 2.1, 0.6)}${arc(0, 2.9, 1.6, 0.5)}</g>`,
    `<ellipse cy="1.75" rx=".95" ry=".7" fill="${INK}"/>`,
    circle(-2.65, -5.4, 1.9, WOOL), circle(2.65, -5.4, 1.9, WOOL), circle(0, -6.1, 2.3, WOOL),
    "</g></g></svg>\n",
  ].join("");
}
