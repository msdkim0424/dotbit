// What they dream about: Nora of Hank, Hank of Viv, Viv of Deb, Deb of Jeff, and Jeff of Nora. A dream floats over whoever has
// it, with all of the next picture in it. /dream goes down into them (Dive.tsx), and so does a film (tools/film/dreams.ts).
import { Actor } from "../beads/acting";
import { castBeads, type Friend, type Who } from "../beads/cast";
import { INK, paintBeads } from "../beads/paint";
import { ASLEEP, COLS, type Pose, ROWS } from "../beads/pose";
import { GROUND } from "../lib/ground";

export interface World {
  who: Who;
  ground: string;
  hill: string;
  ink: string;
  /** How wide the sleeper is. */
  wide: number;
}
export const WORLDS: World[] = [
  { who: "nora", ground: GROUND.night, hill: "#30323a", ink: "#ffffff", wide: 640 },
  { who: "bibo", ground: GROUND.sun, hill: "#ff7a6b", ink: INK, wide: 520 },
  { who: "lumi", ground: GROUND.pink, hill: GROUND.sun, ink: INK, wide: 520 },
  { who: "mochi", ground: GROUND.sky, hill: GROUND.green, ink: INK, wide: 520 },
  { who: "pip", ground: GROUND.green, hill: GROUND.pink, ink: "#ffffff", wide: 520 },
];

/** What is different about one dream: what it says, Nora's beads, the coats of her lambs, and who sleeps on her. */
export interface Dream {
  words: string[];
  wool?: readonly string[];
  lambs?: readonly (readonly string[])[];
  friends?: Friend[];
  /** Nobody dreams any deeper than here. */
  last?: boolean;
}

/** Everything is drawn on 1080 by 1920, in the middle of whatever screen there is. */
const WIDE = 1080;
const HIGH = 1920;
export const BUBBLE = { x: WIDE / 2 + 10, y: 736, r: 292 };
export const FLOOR = 1372;

/** One breath in somebody's sleep, a pose for each of so many frames. The last one leads to the first one again. */
export const BREATH = 180;
export function breath(who: Who, snore = who === "nora" ? 2.4 : 0): Pose[] {
  // Chance that never comes: nothing twitches, so every breath is the same.
  const actor = new Actor("asleep", 1, () => 1e6);
  const dt = 3.8 / BREATH;
  for (let n = 0; n < BREATH * 6; n++) actor.step(dt, { mood: "asleep", snore });
  return Array.from({ length: BREATH }, () => actor.step(dt, { mood: "asleep", snore }));
}

const rise = (p: number, from = 0, to = 1) => {
  const t = Math.min(1, Math.max(0, (p - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Clear in the middle, so what is in it can be seen. */
export function glass(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const rim = ctx.createRadialGradient(x, y, r * 0.72, x, y, r);
  rim.addColorStop(0, "rgb(220 240 255 / 0)");
  rim.addColorStop(0.72, "rgb(214 236 255 / 0.22)");
  rim.addColorStop(1, "rgb(196 226 255 / 0.78)");
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgb(255 255 255 / 0.92)";
  ctx.lineCap = "round";
  ctx.lineWidth = r * 0.055;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.86, Math.PI * 1.1, Math.PI * 1.4);
  ctx.stroke();
  ctx.fillStyle = "rgb(255 255 255 / 0.92)";
  ctx.beginPath();
  ctx.arc(x + r * 0.6, y + r * 0.6, r * 0.04, 0, Math.PI * 2);
  ctx.fill();
}

const sleeper = (who: Who, x: number, y: number, width: number, pose: Pose, { wool, friends, lambs = [] }: Dream) =>
  castBeads(who, x, y, width, pose, wool, friends, undefined, lambs.map((coat) => ({ wool: coat, pose })));

/** Somebody asleep, drawn once, for as long as they are only a few pixels wide. */
const TINY = 96;
/** Room around them, for lambs. */
const ROOM = 16;
const tiny = new Map<string, HTMLCanvasElement>();
function tinyOne(who: Who, dream: Dream) {
  const key = [who, dream.wool?.length, dream.lambs?.length].join();
  let made = tiny.get(key);
  if (!made) {
    made = document.createElement("canvas");
    made.width = made.height = TINY + ROOM * 2;
    paintBeads(made.getContext("2d")!, sleeper(who, ROOM, ROOM, TINY, ASLEEP, dream));
    tiny.set(key, made);
  }
  return made;
}

/** Draws what you see `deep` dreams down, in canvas pixels. `frame` goes on by 60 a second, and `dream` says what number n is. */
export class Depths {
  private readonly poses = WORLDS.map(({ who }) => breath(who));

  draw(ctx: CanvasRenderingContext2D, width: number, height: number, deep: number, frame: number, dream: (n: number) => Dream) {
    const unit = Math.min(width / WIDE, height / HIGH);
    const [left, top] = [(width - WIDE * unit) / 2, (height - HIGH * unit) / 2];
    const own = { x: left + BUBBLE.x * unit, y: top + BUBBLE.y * unit, r: BUBBLE.r * unit };
    // All of the next picture is in the bubble, corners and all.
    const smaller = own.r / (Math.hypot(width, height) / 2 + 8 * unit);
    // The one point that stays where it is while everything comes closer.
    const still = { x: (own.x - (smaller * width) / 2) / (1 - smaller), y: (own.y - (smaller * height) / 2) / (1 - smaller) };

    const first = Math.floor(deep + 1e-9);
    const part = deep - first;
    const rims: { x: number; y: number; r: number }[] = [];
    ctx.save();
    for (let n = first; ; n++) {
      const big = smaller ** (n - first - part);
      if (n > first && big * unit < 0.004) break;
      const here = dream(n);
      const x = still.x - still.x * big;
      const y = still.y - still.y * big;
      const bubble = { x: x + own.x * big, y: y + own.y * big, r: own.r * big };
      // From its middle to the farthest corner: with a bubble as big as that, there is nothing to see around it.
      const all = !here.last && Math.hypot(Math.max(bubble.x, width - bubble.x), Math.max(bubble.y, height - bubble.y)) < bubble.r * 0.72;
      if (!all) this.world(ctx, WORLDS[n % WORLDS.length], n, { big: big * unit, x: x + left * big, y: y + top * big }, frame, here);
      if (here.last) break;
      rims.push(bubble);
      ctx.beginPath();
      ctx.arc(bubble.x, bubble.y, bubble.r, 0, Math.PI * 2);
      ctx.clip();
    }
    ctx.restore();
    for (const { x, y, r } of rims.reverse()) {
      if (r < 1) continue;
      // You are nearly in it, and then there is no glass any more.
      ctx.globalAlpha = 1 - rise(r / Math.hypot(width, height), 0.28, 0.49);
      glass(ctx, x, y, r);
    }
    ctx.globalAlpha = 1;
  }

  private world(
    ctx: CanvasRenderingContext2D, { who, ground, hill, ink, wide }: World, n: number, { big, x, y }: { big: number; x: number; y: number },
    frame: number, dream: Dream,
  ) {
    const { words, last } = dream;
    const at = (px: number, py: number) => [x + px * big, y + py * big] as const;
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    // The hill goes on for as far as a wide screen can see.
    const [peak, far] = [FLOOR - 56, 4000];
    const down = (far / 1440) ** 2 * 530;
    ctx.fillStyle = hill;
    ctx.beginPath();
    ctx.moveTo(...at(WIDE / 2 - far, peak + down));
    ctx.quadraticCurveTo(...at(WIDE / 2, peak - down), ...at(WIDE / 2 + far, peak + down));
    ctx.fill();

    const lines = words.length;
    const size = lines > 1 ? 142 : 168;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(big, big);
    ctx.font = `800 ${size}px Gabarito`;
    ctx.letterSpacing = `${-size * 0.015}px`;
    ctx.textAlign = "center";
    ctx.fillStyle = ink;
    words.forEach((line, i) => {
      const long = ctx.measureText(line).width;
      ctx.save();
      ctx.translate(WIDE / 2, (lines > 1 ? 262 : 340) + i * size);
      ctx.scale(Math.min(1, 1000 / long), Math.min(1, 1000 / long));
      ctx.fillText(line, 0, 0);
      ctx.restore();
    });
    ctx.restore();

    const size1 = last ? 760 : wide;
    const px = WIDE / 2 - size1 / 2;
    const py = FLOOR - (size1 * ROWS) / COLS;
    if (size1 * big < TINY * 0.8 && !dream.friends?.length) {
      const scale = (size1 * big) / TINY;
      const made = tinyOne(who, dream);
      ctx.drawImage(made, x + px * big - ROOM * scale, y + py * big - ROOM * scale, made.width * scale, made.height * scale);
    } else {
      const pose = this.poses[n % WORLDS.length][Math.floor(frame) % BREATH];
      const { width, height } = ctx.canvas;
      const seen = sleeper(who, x + px * big, y + py * big, size1 * big, pose, dream);
      paintBeads(ctx, seen.filter((s) => s.x > -s.r * 2 && s.y > -s.r * 2 && s.x < width + s.r * 2 && s.y < height + s.r * 2));
    }
    if (!last) this.rising(ctx, { big, x, y }, frame);
  }

  /** Small bubbles on their way up to the big one, a new one with every breath. */
  private rising(ctx: CanvasRenderingContext2D, { big, x, y }: { big: number; x: number; y: number }, frame: number) {
    for (const late of [0, 1 / 3, 2 / 3]) {
      const p = (frame / BREATH + late) % 1;
      const up = rise(p);
      const r = (10 + 16 * up) * big * rise(p, 0, 0.12) * (1 - rise(p, 0.88, 1));
      if (r < 0.4) continue;
      const bx = x + (WIDE / 2 + 74 + Math.sin(p * 5) * 18 - up * 40) * big;
      const by = y + (FLOOR - 130 + (BUBBLE.y + BUBBLE.r + 32 - FLOOR + 130) * up) * big;
      ctx.fillStyle = "rgb(214 236 255 / 0.9)";
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(bx - r * 0.32, by - r * 0.36, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
