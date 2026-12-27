// Loose beads that know where they belong. They drop in row by row, and jump apart to come back together as something
// else. A face is never in pieces: it opens once its beads are in place. Nothing runs while nothing moves.

import { beadReady, paintBeads, type Spot } from "./paint";

interface Bead extends Spot {
  vx: number;
  vy: number;
  /** Where it belongs. */
  home: Spot;
  /** Seconds until it moves. */
  wait: number;
  /** Seconds left in the air before it heads home. */
  air: number;
  /** Still dropping in from above. */
  falling: boolean;
}

const GRAVITY = 4400;
const SPRING = 230;
const DAMPING = 19;

const between = (low: number, high: number) => low + Math.random() * (high - low);
/** Gives a bead the looks of the place it belongs. */
const dress = (b: Bead) => Object.assign(b, { color: b.home.color, as: b.home.as, draw: b.home.draw });
const still = (home: Spot): Bead => ({ ...home, home, vx: 0, vy: 0, wait: 0, air: 0, falling: false });
/** Part of a face that opens after `wait` seconds. */
const opening = (home: Spot, wait: number): Bead => ({ ...still(home), r: 0, wait });

export class BeadField {
  private canvas: HTMLCanvasElement;
  private beads: Bead[] = [];
  private frame = 0;
  private last = 0;
  private scale = 1;
  private shown = true;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    void beadReady().then(() => this.wake());
  }

  /** Matches the canvas to its box on the page. */
  fit() {
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(this.canvas.clientWidth * scale);
    const h = Math.round(this.canvas.clientHeight * scale);
    this.scale = scale;
    if (this.canvas.width === w && this.canvas.height === h) return;
    this.canvas.width = w;
    this.canvas.height = h;
    this.wake();
  }

  /** Puts every bead straight where it belongs. */
  set(spots: Spot[]) {
    this.beads = spots.map(still);
    this.wake();
  }

  /** How high the whole thing is, and how far up it each bead belongs, from 0 to 1. */
  private measure() {
    const floor = Math.max(...this.beads.map((b) => b.home.y));
    const height = floor - Math.min(...this.beads.map((b) => b.home.y)) || 1;
    return { height, up: (b: Bead) => (floor - b.home.y) / height };
  }

  /** Drops the beads in from above, bottom row first. */
  pour(spots: Spot[]) {
    this.set(spots);
    const { height, up } = this.measure();
    this.beads = this.beads.map((b) => {
      if (b.draw) return opening(b.home, 1.05);
      const aside = between(-0.08, 0.08) * height;
      return { ...b, wait: up(b) * 0.55 + between(0, 0.09), x: b.x + aside, y: -height * between(0.1, 0.3), falling: true };
    });
  }

  /** Throws the beads apart and brings them back together as something else. */
  become(spots: Spot[]) {
    const cx = spots.reduce((sum, s) => sum + s.x, 0) / spots.length;
    const cy = spots.reduce((sum, s) => sum + s.y, 0) / spots.length;
    const before = this.beads.filter((b) => !b.draw);
    const thrown = (b: Bead, home: Spot): Bead => {
      const angle = Math.atan2(b.y - cy, b.x - cx) + between(-0.5, 0.5);
      const speed = between(420, 1050);
      return { ...b, home, wait: 0, falling: false, air: between(0.3, 0.46), vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed * 0.8 - 620 };
    };
    // One shape can have more beads than the next: missing ones grow from the middle, spare ones shrink away.
    const nothing = { x: cx, y: cy, r: 0 };
    this.beads = spots.map((home, i) => (home.draw ? opening(home, 0.85) : thrown(before[i] ?? still({ ...home, ...nothing }), home)));
    const body = spots.filter((s) => !s.draw).length;
    for (const b of before.slice(body)) this.beads.push(thrown(b, { ...b.home, ...nothing }));
    this.wake();
  }

  /** New places or colours without any fuss: a new window size, a blink, a glance. */
  adjust(spots: Spot[], jump: boolean) {
    this.beads = this.beads.map((b, i) => {
      if (!spots[i]) return b;
      if (jump) return still(spots[i]);
      b.home = spots[i];
      return b.air > 0 ? b : dress(b);
    });
    this.wake();
  }

  /** A small jump, feet first. */
  hop() {
    const { height, up } = this.measure();
    for (const b of this.beads) {
      if (b.wait > 0) continue;
      b.wait = up(b) * 0.13;
      b.vy = -height * 1.15;
    }
    this.wake();
  }

  /** Off screen, nothing is drawn. */
  show(shown: boolean) {
    this.shown = shown;
    if (shown) this.wake();
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.shown = false;
  }

  private wake() {
    if (this.frame || !this.shown) return;
    this.last = 0;
    this.frame = requestAnimationFrame(this.step);
  }

  private step = (now: number) => {
    const dt = this.last ? Math.min((now - this.last) / 1000, 1 / 30) : 1 / 60;
    this.last = now;
    let moving = false;
    for (const b of this.beads) if (this.move(b, dt)) moving = true;
    const ctx = this.canvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      paintBeads(ctx, this.beads, this.scale);
    }
    this.frame = moving && this.shown ? requestAnimationFrame(this.step) : 0;
  };

  /** Moves one bead on by dt seconds. Returns whether it is still on its way somewhere. */
  private move(b: Bead, dt: number): boolean {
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
    if (b.air > 0) {
      b.air -= dt;
      b.vy += GRAVITY * 0.55 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.air <= 0) dress(b);
      return true;
    }
    const ax = (b.home.x - b.x) * SPRING - b.vx * DAMPING;
    const ay = (b.home.y - b.y) * SPRING - b.vy * DAMPING;
    b.vx += ax * dt;
    b.vy += ay * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.r += (b.home.r - b.r) * Math.min(1, dt * 14);
    const resting = Math.abs(b.vx) + Math.abs(b.vy) < 2 && Math.abs(ax) + Math.abs(ay) < 60 && Math.abs(b.home.r - b.r) < 0.05;
    return !resting;
  }
}
