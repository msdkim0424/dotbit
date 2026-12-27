// Loose beads that know where they belong. They drop in row by row, lean away from a pointer, and jump apart to
// come back together as something else. Nothing runs while nothing moves.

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
/** How near a pointer has to come to push beads away, and how hard it pushes. */
const REACH = 110;
const PUSH = 9000;

const between = (low: number, high: number) => low + Math.random() * (high - low);

export class BeadField {
  private canvas: HTMLCanvasElement;
  private beads: Bead[] = [];
  private pointer: { x: number; y: number } | null = null;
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
    this.beads = spots.map((home) => ({ ...home, home, vx: 0, vy: 0, wait: 0, air: 0, falling: false }));
    this.wake();
  }

  /** Drops the beads in from above, bottom row first. */
  pour(spots: Spot[]) {
    this.set(spots);
    const floor = Math.max(...spots.map((s) => s.y));
    for (const b of this.beads) {
      b.wait = (floor - b.home.y) / (b.r * 2) * 0.055 + between(0, 0.09);
      b.x += between(-b.r, b.r) * 2;
      b.y = -b.r * between(2, 6);
      b.falling = true;
    }
  }

  /** Throws the beads apart and brings them back together as something else. */
  become(spots: Spot[]) {
    const cx = spots.reduce((sum, s) => sum + s.x, 0) / spots.length;
    const cy = spots.reduce((sum, s) => sum + s.y, 0) / spots.length;
    // One shape can have more beads than the next: spare ones shrink away, missing ones grow from the middle.
    const count = Math.max(spots.length, this.beads.length);
    this.beads = Array.from({ length: count }, (_, i) => {
      const home = spots[i] ?? { ...this.beads[i].home, x: cx, y: cy, r: 0 };
      const b = this.beads[i] ?? { ...home, x: cx, y: cy, r: 0 };
      const angle = Math.atan2(b.y - cy, b.x - cx) + between(-0.5, 0.5);
      const speed = between(420, 1050);
      return {
        ...b, home, wait: 0, falling: false, air: between(0.3, 0.46),
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed * 0.8 - 620,
      };
    });
    this.wake();
  }

  /** New places or colours without any fuss: a new window size, a blink, a glance. */
  adjust(spots: Spot[], jump: boolean) {
    this.beads.forEach((b, i) => {
      if (!spots[i]) return;
      b.home = spots[i];
      if (jump) Object.assign(b, { x: b.home.x, y: b.home.y, r: b.home.r, vx: 0, vy: 0, wait: 0, air: 0, falling: false });
      if (b.air <= 0) b.color = b.home.color;
    });
    this.wake();
  }

  /** A small jump, feet first. */
  hop() {
    const floor = Math.max(...this.beads.map((b) => b.home.y));
    for (const b of this.beads) {
      b.wait = ((floor - b.home.y) / (b.r * 2)) * 0.012;
      b.vy = -b.r * 24;
    }
    this.wake();
  }

  pointAt(p: { x: number; y: number } | null) {
    this.pointer = p;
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
      if (b.air <= 0) b.color = b.home.color;
      return true;
    }
    let ax = (b.home.x - b.x) * SPRING - b.vx * DAMPING;
    let ay = (b.home.y - b.y) * SPRING - b.vy * DAMPING;
    if (this.pointer) {
      const dx = b.x - this.pointer.x;
      const dy = b.y - this.pointer.y;
      const far = Math.hypot(dx, dy) || 1;
      if (far < REACH) {
        const push = PUSH * (1 - far / REACH) ** 2;
        ax += (dx / far) * push;
        ay += (dy / far) * push;
      }
    }
    b.vx += ax * dt;
    b.vy += ay * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.r += (b.home.r - b.r) * Math.min(1, dt * 14);
    const still = Math.abs(b.vx) + Math.abs(b.vy) < 2 && Math.abs(ax) + Math.abs(ay) < 60 && Math.abs(b.home.r - b.r) < 0.05;
    return !still;
  }
}
