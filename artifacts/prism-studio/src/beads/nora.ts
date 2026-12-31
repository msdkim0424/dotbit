// Nora, the sheep who plays with every child and falls asleep when the ten minutes are over. Her wool is made of the
// beads children count, 25 of them, and one gets a colour for every night they play. Her face, ears and feet are small
// beads, like her friends' (buddy.ts).

import { disc, type Draw, INK, type Spot } from "./paint.ts";
import { AWAKE, cheek, curve, eyes, mouth, nose, type Pose, ROWS, SNUG, standing } from "./pose.ts";

export const SKIN = "#eeb07a";
export const WOOL = "#fffaf0";
const EAR = "#f9d3b0";
const LID = "#e3a36c";
const HOOF = "#8a5a3c";
const CHEEK = "#ff8f8f";

// ---------------------------------------------------------------------------
// Where every bead of her goes
// ---------------------------------------------------------------------------

type Point = readonly [x: number, y: number, r: number];

const ring = (n: number, rx: number, ry: number, r: number, turn = 0): Point[] =>
  Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + ((i + turn) / n) * Math.PI * 2;
    // Not quite even: a sheep, not a flower.
    const wobble = Math.sin(i * 2.4 + 0.6);
    return [13 + Math.cos(a) * (rx + wobble * 0.18), 11.4 + Math.sin(a) * (ry + wobble * 0.16), r + wobble * 0.16] as const;
  });
/** 13 round the edge, 9 inside them, and 3 on her forehead. */
const BACK = [...ring(13, 8.9, 7.5, 2.45), ...ring(9, 5.7, 4.9, 2.5, 0.5)];
const FRINGE: Point[] = [[10.35, 7.5, 1.85], [15.65, 7.5, 1.85], [13, 6.75, 2.2]];
export const WOOL_BEADS = BACK.length + FRINGE.length;
/** The order they get their colours in: a few already look good, and one is never next to the one before it. */
const ORDER = [1, 9, 4, 11, 6, 22, 3, 10, 7, 12, 2, 5, 8, 0, 23, 13, 20, 16, 21, 14, 18, 15, 19, 17, 24];

const HEAD = { x: 13, y: 12.9 };
const inHead = (x: number, y: number) => {
  // Wider at the cheeks than at the top, with a flat, round chin.
  const w = 5.9 + y * 0.11;
  return Math.abs(x / w) ** 2.5 + Math.abs(y / 5.3) ** 2.5 <= 1;
};
const FACE: [number, number][] = [];
for (let y = -5; y <= 5; y++) for (let x = -6.5; x <= 6.5; x++) if (inHead(x, y)) FACE.push([x, y]);
/** An ear, from where it joins the head outwards. 2 is the inside of it. */
const EAR_BEADS: [number, number, 1 | 2][] = [
  [0.4, -0.5, 1], [0.4, 0.5, 1],
  [1.4, -1, 1], [1.4, 0, 2], [1.4, 1, 1],
  [2.4, -1, 1], [2.4, 0, 2], [2.4, 1, 1],
  [3.4, -0.5, 1], [3.4, 0.5, 1],
];
const FOOT: [number, number][] = [];
for (let y = 0; y < 3; y++) for (let x = -1.5; x <= 1.5; x++) FOOT.push([x, y]);

/** What is behind what, from the back. Friends who sleep on her are half in her wool (cast.ts), and lambs are next to her (lambs.ts). */
export const LAYER = { feet: 0, hiding: 0.5, friends: 1, wool: 2, head: 3, fringe: 4, lambs: 4.5, bubble: 5, flying: 8 };

/** The bubble she snores: a bead you can nearly see through, hanging from her nose by its top left corner. */
const bubbleDraw: Draw = (ctx, x, y, r) => {
  disc(ctx, x + r * 0.06, y + r * 0.1, r, "rgb(27 28 33 / 0.1)");
  const glass = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  glass.addColorStop(0, "rgb(240 249 255 / 0.62)");
  glass.addColorStop(0.62, "rgb(205 232 255 / 0.66)");
  glass.addColorStop(1, "rgb(150 203 250 / 0.92)");
  ctx.fillStyle = glass;
  // Its neck, from the corner of the nose
  ctx.beginPath();
  ctx.moveTo(x - r * 0.96, y - r * 0.66);
  ctx.quadraticCurveTo(x - r * 0.5, y - r * 0.72, x - r * 0.3, y - r * 0.9);
  ctx.lineTo(x - r * 0.9, y - r * 0.2);
  ctx.quadraticCurveTo(x - r * 0.74, y - r * 0.44, x - r * 0.96, y - r * 0.66);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineCap = "round";
  ctx.lineWidth = r * 0.15;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.7, Math.PI * 1.08, Math.PI * 1.44);
  ctx.stroke();
  disc(ctx, x + r * 0.42, y + r * 0.46, r * 0.09, "#ffffff");
};

/** Where the middle of her bubble is on her board: it hangs from her nose. */
export const bubbleAt = (pose: Pose) => ({
  x: HEAD.x + pose.headX + 0.7 + pose.bubble * 0.9,
  y: HEAD.y + pose.headY + pose.lie * 3 + 1.75 + pose.bubble * 0.5,
});
/** Where bead number `n` of her wool is on her board, counting in the order they get their colours. */
export const woolAt = (n: number): Point => [...BACK, ...FRINGE][ORDER[n % WOOL_BEADS]];
/** The same bead among the ones noraBeads gives. */
export const woolIn = (beads: Spot[], n: number): Spot => {
  const i = ORDER[n];
  return i < BACK.length ? beads[FOOT.length * 2 + i] : beads[beads.length - 1 - WOOL_BEADS + i];
};

/**
 * Nora `width` wide with the top left corner of her box at x, y. `wool` holds the colour of each night's bead, the first
 * night first. Always the same beads in the same order, so that they can be moved one by one.
 */
export function noraBeads(x: number, y: number, width: number, pose: Pose = AWAKE, wool: readonly string[] = []): Spot[] {
  const at = standing(x, y, width, pose);
  const { lie, lookX, lookY, yawn, talk } = pose;
  const drop = lie * 3;
  const spots: Spot[] = [];

  // Feet: tucked in when she lies down.
  for (const side of [-1, 1]) {
    for (const [c, r] of FOOT) {
      spots.push(at(13 + side * (4.3 + lie * 1.6) + c * (1 - lie * 0.1), 19.5 + r + lie * 0.1, SNUG, LAYER.feet, { color: r === 2 ? HOOF : SKIN, as: "dot" }));
    }
  }

  // Wool. It settles a little when she lies down.
  const colors = new Map(wool.slice(0, WOOL_BEADS).map((color, n) => [ORDER[n], color]));
  const look = (i: number): Pick<Spot, "color" | "as"> => {
    const color = colors.get(i) ?? WOOL;
    return color === WOOL ? { color, as: "wool" } : { color };
  };
  BACK.forEach(([c, r, radius], i) => {
    const low = Math.max(0, r - 11.4) * lie * 0.18;
    spots.push(at(13 + (c - 13) * (1 + lie * 0.05), r + drop - low, radius, LAYER.wool, look(i)));
  });

  // The head turns about her neck.
  const hx = HEAD.x + pose.headX;
  const hy = HEAD.y + pose.headY + drop - yawn * 0.9;
  const cos = Math.cos(pose.tilt);
  const sin = Math.sin(pose.tilt);
  const onHead = (c: number, r: number, radius: number, layer: number, rest: Pick<Spot, "color"> & Partial<Spot>) =>
    at(hx + c * cos - (r - 4) * sin, hy + 4 + c * sin + (r - 4) * cos, radius, layer, { turn: pose.lean + pose.tilt, ...rest });
  for (const side of [-1, 1]) {
    const lift = (side < 0 ? pose.ears : pose.ear2) * 0.75 - 0.22;
    const c = Math.cos(lift);
    const s = Math.sin(lift);
    for (const [ex, ey, part] of EAR_BEADS) {
      spots.push(onHead(side * (5.6 + ex * c + ey * s), -1.6 - ex * s + ey * c, SNUG, LAYER.head, { color: part === 2 ? EAR : SKIN, as: "dot" }));
    }
  }
  for (const [c, r] of FACE) spots.push(onHead(c, r, SNUG, LAYER.head, { color: SKIN, as: "dot" }));

  // A face is a five on a die: two eyes, a nose and two cheeks.
  const face = (c: number, r: number, radius: number, draw: Draw, turn = 1) => {
    spots.push(onHead(c + lookX * 0.75 * turn, r + lookY * 0.6 * turn, radius, LAYER.head, { color: INK, draw }));
  };
  for (const side of [-1, 1]) face(side * 4.25, 2.7, 1.3, cheek(CHEEK), 0.5);
  eyes(pose, 3.15, 1.8, LID, (c, r, radius, draw) => face(c, r - 0.1, radius, draw));
  face(0, 1.75, 0.66, nose);
  if (yawn > 0.05) face(0, 2.5 + yawn * 1.25, 1, mouth(0.75 + yawn * 0.75, 0.3 + yawn * 1.5));
  else if (talk > 0.05) face(0, 3.05 + talk * 0.25, 1, mouth(0.95, 0.35 + talk * 0.75));
  else face(0, 2.55, 1.35, curve(0.52));

  // Her fringe goes where her head goes.
  FRINGE.forEach(([c, r, radius], i) => spots.push(onHead(c - HEAD.x, r - HEAD.y, radius, LAYER.fringe, look(BACK.length + i))));

  const b = bubbleAt(pose);
  spots.push(at(b.x, b.y, Math.max(0.0001, pose.bubble), LAYER.bubble, { color: INK, draw: bubbleDraw, turn: 0 }));
  return spots;
}

/** How high her back is above the ground, for whoever lies on it. */
export const BACK_TOP = ROWS - 1.6;
