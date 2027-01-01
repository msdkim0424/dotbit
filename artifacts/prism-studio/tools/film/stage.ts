// Short upright films with Nora and her friends, drawn by the app's own code, one frame after the other, so a film never
// shows a Nora who isn't in the app. films.ts has the films, and shoot.mjs saves them.
import { Actor, type Cue } from "../../src/beads/acting";
import { castBeads, type Friend, PACE, type Who } from "../../src/beads/cast";
import type { Lamb } from "../../src/beads/lambs";
import { INK, paintBeads, type Spot } from "../../src/beads/paint";
import { COLS, type Pose, ROWS } from "../../src/beads/pose";
import type { SpeciesKey } from "../../src/lib/types";
import type { Heard, Music } from "./sound";

export const W = 1080;
export const H = 1920;
/** Phones put their own buttons and captions below this, and above 130. */
export const LOW = 1560;
export const SUN = "#ffc233";
export const PINK = "#f9a8b4";
export const SKY = "#bfe1fb";
export const GREEN = "#0b6b4a";
export const NIGHT = "#1b1c21";
export const NIGHT_HILL = "#30323a";
export const WHITE = "#ffffff";
export { INK };

export interface Film {
  seconds: number;
  music?: Music[];
  /** The second that shows what it is, for the cover. */
  cover: number;
  /** It goes on from its end to its start, sound and all. */
  loop?: boolean;
  /** Pictures that have to be there first. */
  ready?: () => Promise<unknown>;
  /** Gets everyone ready, and returns what draws the stage's frame. */
  play: (stage: Stage) => () => void;
}

export const clamp = (n: number, from = 0, to = 1) => Math.min(to, Math.max(from, n));
/** From 0 to 1 between two moments, gently. */
export const ease = (t: number, from: number, to: number) => {
  const p = clamp((t - from) / (to - from));
  return p * p * (3 - 2 * p);
};
/** From 0 to 1, a little past it, and back. */
export const spring = (t: number, from: number, long = 0.42) => {
  const p = clamp((t - from) / long);
  return p === 1 ? 1 : 1 - Math.cos(p * Math.PI * 1.5) * Math.exp(-p * 4.2);
};
export const between = (a: number, b: number, p: number) => a + (b - a) * p;
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mix = (a: string, b: string, p: number) => {
  const [x, y] = [rgb(a), rgb(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * clamp(p))).join(" ")})`;
};
/** Chance that is the same every time a film is made. */
export function dice(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TEN = ["Ten minutes", "a night."];

export class Stage {
  t = 0;
  dt = 0;
  heard: Heard[] = [];
  private seed = 11;

  /** With `more`, the ground goes on for so much on both sides, for a picture that is less tall than a film. */
  constructor(readonly ctx: CanvasRenderingContext2D, readonly icon: HTMLImageElement, readonly more = 0) {}

  sound(name: Heard["name"], more: Partial<Heard> = {}) {
    this.heard.push({ at: this.t, name, ...more });
  }
  /** The app's recorded voice says one of its lines. */
  say(line: string, more: Partial<Heard> = {}) {
    this.sound("say", { line, ...more });
  }
  /** The same voice, telling the story. Only films have these lines: tools/film/lines, one file for each. */
  tell(line: string, more: Partial<Heard> = {}) {
    this.sound("say", { line: `told|${line}`, ...more });
  }
  /** True in the one frame that gets to this moment. */
  now(at: number) {
    // A moment that is right on a frame is no other one's, whatever the last digits say.
    const late = this.t - at + 1e-6;
    return late >= 0 && (late < this.dt || this.t === 0);
  }
  actor(who: Who, mood: Cue["mood"] = "idle") {
    return new Actor(mood, PACE[who], dice((this.seed += 97)));
  }
  /** A yawn, with its sound. */
  yawn(who: Who, actor: Actor, loud = 1) {
    actor.yawn();
    this.sound("yawn", { line: who, loud });
  }

  fill(color: string, x = -this.more, y = 0, w = W + 2 * this.more, h = H) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, w, h);
  }
  /** The ground they stand on. Its top is at `y`, in the middle. */
  hill(color: string, y: number, steep = 150) {
    const { ctx, more } = this;
    const side = y + steep * (1 + (2 * more) / W) ** 2;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-more, side);
    ctx.quadraticCurveTo(W / 2, 2 * y - side, W + more, side);
    ctx.lineTo(W + more, H);
    ctx.lineTo(-more, H);
    ctx.fill();
  }
  /** A part of the picture with its own colour, that nothing in it sticks out of. */
  pane(color: string, x: number, y: number, w: number, h: number, inside: () => void) {
    const { ctx } = this;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    this.fill(color, x, y, w, h);
    inside();
    ctx.restore();
  }
  /** `x` is the middle of the animal, and `floor` where its feet are. */
  cast(who: Who, x: number, floor: number, width: number, pose: Pose, wool: readonly string[] = [], friends: Friend[] = [], seats?: number, lambs?: Lamb[]) {
    this.beads(castBeads(who, x - width / 2, floor - (width * ROWS) / COLS, width, pose, wool, friends, seats, lambs));
  }
  beads(spots: Spot[]) {
    paintBeads(this.ctx, spots);
  }

  /** Words that come up one after another, and go together. A new line for each entry; `y` is where the first one stands. */
  words(lines: string[], { y = 320, size = 156, color = INK, from = -1, to = Infinity, step = 0.07, told }: {
    y?: number; size?: number; color?: string; from?: number; to?: number; step?: number;
    /** What she says as they come up. */
    told?: string;
  }) {
    const { ctx, t } = this;
    if (told && this.now(Math.max(from, 0.08))) this.tell(told);
    if (t < from || t > to + 0.12) return;
    ctx.save();
    ctx.font = `800 ${size}px Gabarito`;
    ctx.letterSpacing = `${-size * 0.02}px`;
    ctx.fillStyle = color;
    const seen = 1 - ease(t, to, to + 0.12);
    const space = ctx.measureText(" ").width;
    let n = 0;
    lines.forEach((line, i) => {
      const words = line.split(" ");
      const wide = words.map((w) => ctx.measureText(w).width);
      let x = (W - wide.reduce((a, b) => a + b, 0) - space * (words.length - 1)) / 2;
      words.forEach((word, j) => {
        const start = from + n++ * step;
        const p = spring(t, start, 0.36);
        ctx.save();
        ctx.translate(x + wide[j] / 2, y + i * size - size * 0.34);
        ctx.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p);
        ctx.globalAlpha = seen * clamp((t - start) / 0.07);
        ctx.fillText(word, -wide[j] / 2, size * 0.34);
        ctx.restore();
        x += wide[j] + space;
      });
    });
    ctx.restore();
  }

  /** Words around a point, in one go. */
  plain(text: string, x: number, y: number, size: number, color: string, { weight = 800, alpha = 1 } = {}) {
    const { ctx } = this;
    ctx.save();
    ctx.font = `${weight} ${size}px Gabarito`;
    ctx.letterSpacing = `${-size * 0.015}px`;
    ctx.textAlign = "center";
    ctx.fillStyle = color;
    ctx.globalAlpha *= alpha;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  /** What somebody says. The tail's tip is at x, y; `inside` draws around 0, 0. `big` goes from 0 to 1 as it comes up. */
  says(x: number, y: number, big: number, wide: number, inside: () => void, side = 1) {
    if (big <= 0) return;
    const { ctx } = this;
    const high = wide * 0.84;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(big, big);
    ctx.fillStyle = WHITE;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(side * wide * 0.1, -high * 0.12, side * wide * 0.08, -high * 0.36);
    ctx.lineTo(side * wide * 0.42, -high * 0.3);
    ctx.quadraticCurveTo(side * wide * 0.2, -high * 0.06, 0, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(side * wide * 0.4 - wide / 2, -high * 1.2, wide, high, wide * 0.26);
    ctx.fill();
    ctx.translate(side * wide * 0.4, -high * 0.7);
    inside();
    ctx.restore();
  }

  /** What it is, and where. The room between 600 and 1300 is for a picture. */
  card(from: number, color: string, { title = TEN, what = "Math, reading and writing for ages 4 to 8.", where = "kids.fivestudy.com", told = title === TEN ? "Ten minutes a night." : undefined }: { title?: string[]; what?: string; where?: string; told?: string } = {}) {
    const { ctx, t } = this;
    this.words(title, { color, from, told });
    const p = ease(t, from + 0.4, from + 0.7);
    if (!p) return;
    this.plain(what, W / 2, 574, 46, color, { weight: 600, alpha: p });
    ctx.save();
    ctx.globalAlpha = p;
    ctx.font = "800 66px Gabarito";
    ctx.letterSpacing = "-1px";
    const wide = ctx.measureText("FiveStudy Kids").width;
    const left = (W - wide - 114) / 2;
    ctx.drawImage(this.icon, left, LOW - 178, 92, 92);
    ctx.restore();
    this.plain("FiveStudy Kids", left + 114 + wide / 2, LOW - 108, 66, color, { alpha: p });
    this.plain(where, W / 2, LOW - 28, 46, color, { weight: 600, alpha: p });
  }
}

/** Nora with her friends on her back. */
export class Pile {
  readonly nora: Actor;
  pose!: Pose;
  readonly others: { species: SpeciesKey; actor: Actor }[];
  private friends: Friend[] = [];
  private bubble = 0;
  private growing = false;
  private begun = false;

  constructor(private readonly s: Stage, who: SpeciesKey[], mood: Cue["mood"] = "idle", theirs = mood) {
    this.nora = s.actor("nora", mood);
    this.others = who.map((species) => ({ species, actor: s.actor(species, theirs) }));
  }
  /** `theirs` says what each friend does. Nobody there yet: null, and it drops in from above as soon as it is. */
  step(cue: Cue, theirs: (i: number) => Cue | null = () => null, fast = 1) {
    const { s } = this;
    const before = this.friends;
    this.pose = this.nora.step(s.dt * fast, cue);
    this.friends = this.others.flatMap(({ species, actor }, i) => {
      const cue = theirs(i);
      if (!cue) return [];
      if (this.begun && !before.some((f) => f.species === species)) actor.fall(38);
      const flew = actor.flying;
      const pose = actor.step(s.dt * (flew ? 1.7 : 1), { snore: 0, ...cue });
      if (flew && !actor.flying) {
        this.nora.bump();
        s.sound("land", { pitch: 1 + i * 0.1, loud: 0.8 });
      }
      return [{ species, pose }];
    });
    this.begun = true;
    // Her bubble grows as she breathes out.
    const { bubble } = this.pose;
    const grows = bubble > this.bubble + 1e-4 ? true : bubble < this.bubble - 1e-4 ? false : this.growing;
    if (grows !== this.growing && bubble > 0.3) s.sound(grows ? "out" : "in");
    if (this.bubble < 0.3 && bubble >= 0.3) s.sound("out");
    this.growing = grows;
    this.bubble = bubble;
  }
  draw(x: number, floor: number, width: number, wool: readonly string[] = [], lambs: Lamb[] = []) {
    this.s.cast("nora", x, floor, width, this.pose, wool, this.friends, this.others.length, lambs);
  }
}
