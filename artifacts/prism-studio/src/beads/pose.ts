// How one of the animals looks right now. nora.ts and buddy.ts draw a pose, and acting.ts moves it.
import { disc, type Draw, INK, type Spot } from "./paint.ts";

/** Everyone stands on the same pegboard: 26 beads by 22, with 0, 0 its top left corner and the ground at the bottom. */
export const COLS = 26;
export const ROWS = 22;
/** How much of the space between two bead centres a small bead fills. */
export const SNUG = 0.485;

export interface Pose {
  /** Eyelids, from 0 for open to 1 for shut. Below 0 the eyes are wide with fright. */
  lid: number;
  /** The right eye closes by this much on its own. */
  wink: number;
  /** Eyes curved up. */
  joy: boolean;
  /** Mouth open to talk, from 0 to 1. */
  talk: number;
  /** A yawn, from 0 to 1: eyes shut, mouth wide, chin up. */
  yawn: number;
  /** Where it looks, from -1 to 1, with right and down as 1. */
  lookX: number;
  lookY: number;
  /** The head: how far it has moved, in beads, and its tilt in radians. */
  headX: number;
  headY: number;
  tilt: number;
  /** Ears: 0 at rest, 1 up, -1 hanging. The right one can move by itself. */
  ears: number;
  ear2: number;
  /** Flat and wide above 0, tall and thin below it. */
  squash: number;
  /** Feet off the ground, in beads. */
  hop: number;
  /** The whole body's tilt, in radians. */
  lean: number;
  /** Lying down, from 0 to 1. */
  lie: number;
  /** The bubble Nora snores: its radius in beads. */
  bubble: number;
  /** Upside down, in a fall. */
  over: boolean;
}

export const AWAKE: Pose = {
  lid: 0, wink: 0, joy: false, talk: 0, yawn: 0, lookX: 0, lookY: 0, headX: 0, headY: 0, tilt: 0,
  ears: 0, ear2: 0, squash: 0, hop: 0, lean: 0, lie: 0, bubble: 0, over: false,
};
export const ASLEEP: Pose = { ...AWAKE, lid: 1, lie: 1, ears: -1, ear2: -1, headY: 1.1, tilt: 0.05, bubble: 3.2 };

/** From the pegboard to the page: squashed towards the ground, tilted about the feet, then lifted. */
export function standing(x: number, y: number, width: number, pose: Pose) {
  const step = width / COLS;
  const wide = 1 + pose.squash * 0.55;
  const tall = 1 - pose.squash;
  const cos = Math.cos(pose.lean);
  const sin = Math.sin(pose.lean);
  return (c: number, r: number, radius: number, layer: number, rest: Pick<Spot, "color"> & Partial<Spot>): Spot => {
    const dx = (c - COLS / 2) * wide;
    const dy = (r - ROWS) * tall;
    return {
      x: x + (COLS / 2 + dx * cos - dy * sin) * step,
      y: y + (ROWS + dx * sin + dy * cos - pose.hop) * step,
      r: radius * step,
      layer,
      turn: pose.lean,
      ...rest,
    };
  };
}

// ---------------------------------------------------------------------------
// Faces: drawn flat on top of the beads
// ---------------------------------------------------------------------------

const line = (ctx: CanvasRenderingContext2D, width: number) => {
  ctx.strokeStyle = INK;
  ctx.lineWidth = width;
  ctx.lineCap = ctx.lineJoin = "round";
};

/** A round eye with its lid some way down. The lid hangs lower on the outside: tired, not bored. */
export const eye = (lid: number, side: number, lidColor: string): Draw => (ctx, x, y, r) => {
  disc(ctx, x, y, r, INK);
  disc(ctx, x - r * 0.32, y - r * 0.34, r * 0.38, "#ffffff");
  disc(ctx, x + r * 0.38, y + r * 0.4, r * 0.17, "rgb(255 255 255 / 0.8)");
  if (lid <= 0.02) return;
  const edge = -r + r * 2 * lid;
  const slope = side * 0.3 * Math.min(1, lid * 2.5);
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.04, 0, Math.PI * 2);
  ctx.clip();
  const lash = () => {
    ctx.beginPath();
    ctx.moveTo(-r * 1.3, edge - r * 0.12 - slope * r);
    ctx.quadraticCurveTo(0, edge + r * 0.2, r * 1.3, edge - r * 0.12 + slope * r);
  };
  lash();
  ctx.lineTo(r * 1.3, -r * 1.6);
  ctx.lineTo(-r * 1.3, -r * 1.6);
  ctx.closePath();
  ctx.fillStyle = lidColor;
  ctx.fill();
  lash();
  line(ctx, r * 0.22);
  ctx.stroke();
  ctx.restore();
};

/** A line as wide as the spot that hangs down in the middle: a smile, or an eye that is shut. Two waves make a cat's mouth. */
export const curve = (dip: number, waves = 1, weight = 0.33): Draw => (ctx, x, y, r) => {
  const wide = (r * 2) / waves;
  line(ctx, r * weight);
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  for (let left = x - r, n = 0; n < waves; n++, left += wide) ctx.quadraticCurveTo(left + wide / 2, y + r * dip * 2, left + wide, y);
  ctx.stroke();
};

export const nose: Draw = (ctx, x, y, r) => {
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
};

/** An open mouth, `wide` across and `tall` down, with a tongue. */
export const mouth = (wide: number, tall: number): Draw => (ctx, x, y, r) => {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y, r * wide, r * tall, 0, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.clip();
  ctx.beginPath();
  ctx.ellipse(x, y + r * tall * 0.75, r * wide * 0.72, r * tall * 0.62, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#ff7a6b";
  ctx.fill();
  ctx.restore();
};

export const cheek = (color: string): Draw => (ctx, x, y, r) => disc(ctx, x, y, r, color);

/** The eyes for a pose, from the middle of the face: `apart` to each side, `big` across. */
export function eyes(pose: Pose, apart: number, big: number, lidColor: string, put: (c: number, r: number, radius: number, draw: Draw) => void) {
  for (const side of [-1, 1]) {
    const lid = Math.max(pose.lid, Math.min(1, pose.yawn * 1.6), side > 0 ? pose.wink : -1);
    if (pose.joy) put(side * apart, 0.6, big * 0.9, curve(-0.75));
    else if (lid > 0.9) put(side * apart, 0.4, big * 0.9, curve(0.6));
    else put(side * apart, 0, big * (1 + Math.max(0, -pose.lid) * 0.14), eye(lid, side, lidColor));
  }
}
