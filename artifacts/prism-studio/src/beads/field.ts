// Loose beads that know where they belong, and drop in row by row. A face is never in pieces: it opens once its beads are
// in place. Nothing runs while nothing moves.

import { beadReady, paintBeads, type Spot } from "./paint";

interface Bead extends Spot {
  vx: number;
  vy: number;
  /** Where it belongs. */
  home: Spot;
  /** Seconds until it moves. */
  wait: number;
  /** Still dropping in from above. */
  falling: boolean;
}

const GRAVITY = 4400;
const SPRING = 230;
const DAMPING = 19;

const between = (low: number, high: number) => low + Math.random() * (high - low);

/** Drops the beads in from above onto the canvas, bottom row first, and calls `done` when they all lie still. */
export function pour(canvas: HTMLCanvasElement, spots: Spot[], done: () => void): () => void {
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(canvas.clientWidth * scale);
  canvas.height = Math.round(canvas.clientHeight * scale);
  const ctx = canvas.getContext("2d");
  const floor = Math.max(...spots.map((s) => s.y));
  const height = floor - Math.min(...spots.map((s) => s.y)) || 1;
  const beads = spots.map((home): Bead => {
    const loose = { ...home, home, vx: 0, vy: 0 };
    if (home.draw) return { ...loose, r: 0, wait: 1.05, falling: false };
    const up = (floor - home.y) / height;
    return { ...loose, wait: up * 0.55 + between(0, 0.09), x: home.x + between(-0.08, 0.08) * height, y: -height * between(0.1, 0.3), falling: true };
  });
  let frame = 0;
  let last = 0;
  const step = (now: number) => {
    const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
    last = now;
    let moving = false;
    for (const b of beads) if (move(b, dt)) moving = true;
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      paintBeads(ctx, beads, scale);
    }
    if (moving) frame = requestAnimationFrame(step);
    else done();
  };
  let live = true;
  void beadReady().then(() => {
    if (live) frame = requestAnimationFrame(step);
  });
  return () => {
    live = false;
    cancelAnimationFrame(frame);
  };
}

/** Moves one bead on by dt seconds. Returns whether it is still on its way. */
function move(b: Bead, dt: number): boolean {
  if (b.wait > 0) {
    b.wait -= dt;
    return true;
  }
  if (b.falling) {
    b.vy += GRAVITY * dt;
    b.y += b.vy * dt;
    b.x += (b.home.x - b.x) * Math.min(1, dt * 9);
    if (b.y >= b.home.y) {
      b.y = b.home.y;
      b.falling = false;
      b.vy *= -0.16;
    }
    return true;
  }
  const ax = (b.home.x - b.x) * SPRING - b.vx * DAMPING;
  const ay = (b.home.y - b.y) * SPRING - b.vy * DAMPING;
  b.vx += ax * dt;
  b.vy += ay * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.r += (b.home.r - b.r) * Math.min(1, dt * 14);
  return Math.abs(b.vx) + Math.abs(b.vy) > 2 || Math.abs(ax) + Math.abs(ay) > 60 || Math.abs(b.home.r - b.r) > 0.05;
}
