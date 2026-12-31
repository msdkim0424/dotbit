// What makes them alive: they breathe, blink, look about, talk, jump for joy, yawn, fall asleep and get a fright when they
// are woken. Time only goes on in `step`, so a film can be drawn frame by frame with the same moves.
import { bubbleAt } from "./nora.ts";
import { ASLEEP, AWAKE, type Pose } from "./pose.ts";

export type Mood = "idle" | "speaking" | "listening" | "celebrating" | "asleep";

/** What an animal is told. */
export interface Cue {
  mood: Mood;
  /** From 0 for wide awake to 1 for nodding off. */
  tired?: number;
  /** What it keeps an eye on, from -1 to 1, with right and down as 1. Without it, it looks about. */
  watch?: { x: number; y: number };
  /** How big the bubble gets that it snores. None: 0. */
  snore?: number;
}

/** A small bead of what the bubble was, on its way down. */
export interface Drop { x: number; y: number; r: number; vx: number; vy: number; left: number }

const MOVES = ["lid", "lookX", "lookY", "headX", "headY", "tilt", "ears", "ear2", "squash", "lean", "lie", "bubble"] as const;
type Move = (typeof MOVES)[number];
type Goal = Record<Move, number>;
/** Every move is a spring: how hard it pulls, and how fast it settles. Ears are floppy, heads are heavy. */
const SPRING: Record<Move, [pull: number, settle: number]> = {
  lid: [420, 36], lookX: [380, 34], lookY: [380, 34], headX: [110, 15], headY: [110, 15], tilt: [90, 13],
  ears: [170, 10], ear2: [150, 9], squash: [330, 15], lean: [80, 11], lie: [34, 10.5], bubble: [70, 14],
};
const GRAVITY = 72;
/** How long a yawn takes, and how long it takes to lie down and go under after it. */
const YAWN = 2.2;
const LIE_AT = YAWN + 0.9;
const SNORE_AT = LIE_AT + 1.3;
const NOD = 6.5;
/** When a yawn starts to close. */
const CLOSING = 1.45;

const clamp = (n: number, low = 0, high = 1) => Math.min(high, Math.max(low, n));
/** From 0 to 1 between two moments, gently. */
const rise = (t: number, from: number, to: number) => {
  const p = clamp((t - from) / (to - from));
  return p * p * (3 - 2 * p);
};

/** How far the mouth is open, so long into a yawn. */
const yawnAt = (t: number) => (t < YAWN ? rise(t, 0.05, 0.6) * (1 - rise(t, CLOSING, 2)) : 0);

export class Actor {
  /** Beads of a bubble that burst. */
  drops: Drop[] = [];
  /** Hardly anything moves. */
  quiet = true;
  private at: Goal;
  private speed = Object.fromEntries(MOVES.map((m) => [m, 0])) as Goal;
  private hop = 0;
  private hopSpeed = 0;
  private now = 0;
  private mood: Mood;
  /** When this mood began. Long ago for the first one, so nobody yawns before they are found asleep. */
  private since = -60;
  private yawned = -60;
  private woke = -60;
  private jumpAt = -60;
  /** How fast the next jump starts. */
  private jumpSpeed = 0;
  private next: { blink: number; look: number; flick: number; yawn: number };
  private blinked = -60;
  private look = { x: 0, y: 0 };
  private readonly pace: number;
  private readonly random: () => number;

  /** `pace` is how quick it is. */
  constructor(mood: Mood = "idle", pace = 1, random: () => number = Math.random) {
    this.mood = mood;
    this.pace = pace;
    this.random = random;
    const pose = mood === "asleep" ? ASLEEP : AWAKE;
    this.at = Object.fromEntries(MOVES.map((m) => [m, m === "bubble" ? 0 : pose[m]])) as Goal;
    this.next = { blink: this.between(0.8, 3), look: this.between(1, 3), flick: this.between(2, 7), yawn: this.between(9, 20) };
  }

  private between(low: number, high: number) {
    return low + this.random() * (high - low);
  }

  yawn() {
    if (this.now - this.yawned > YAWN) this.yawned = this.now;
  }
  /** Comes down from `high` beads up. */
  fall(high: number) {
    this.hop = high;
    this.hopSpeed = -4;
  }
  /** Something landed on it. */
  bump() {
    this.speed.squash += 1.5;
  }
  /** Up in the air. */
  get flying() {
    return this.hop > 0;
  }
  /** A jump, after bending its knees. `high` in beads. */
  jump(high = 2) {
    if (this.hop > 0 || this.jumpSpeed) return;
    this.jumpAt = this.now + 0.1;
    this.jumpSpeed = Math.sqrt(2 * GRAVITY * high);
  }

  /** `dt` seconds later. */
  step(dt: number, cue: Cue): Pose {
    if (cue.mood !== this.mood) this.change(cue);
    let pose = AWAKE;
    // Small steps, so a slow frame doesn't throw a spring off.
    for (let left = Math.min(dt, 0.1) * this.pace; left > 1e-5; left -= 1 / 120) pose = this.tick(Math.min(left, 1 / 120), cue);
    return dt > 0 ? pose : this.tick(0, cue);
  }

  private change({ mood }: Cue) {
    const before = this.mood;
    this.mood = mood;
    this.since = this.now;
    const yawn = this.now - this.yawned;
    if (mood === "asleep") this.yawned = this.now;
    else if (yawn < CLOSING) {
      // Something to say: the mouth shuts from however far it was open.
      let t = CLOSING;
      while (yawnAt(t) > yawnAt(yawn)) t += 0.02;
      this.yawned = this.now - t;
    }
    if (before !== "asleep") return;
    // Woken up: the bubble bursts, and it jumps.
    this.woke = this.now;
    this.next.blink = this.now + this.between(1.3, 2.6);
    const r = this.at.bubble;
    if (r > 0.6) {
      const { x, y } = bubbleAt({ ...AWAKE, ...this.at });
      this.drops = Array.from({ length: 9 }, (_, i) => {
        const angle = (i / 9) * Math.PI * 2 + this.between(-0.25, 0.25);
        const fast = this.between(13, 22);
        return {
          x: x + Math.cos(angle) * r * 0.8, y: y + Math.sin(angle) * r * 0.8, r: r * this.between(0.07, 0.15),
          vx: Math.cos(angle) * fast, vy: Math.sin(angle) * fast - 9, left: 0.55,
        };
      });
    }
    this.at.bubble = this.speed.bubble = 0;
    this.speed.lie = -9;
    this.jumpAt = this.now + 0.02;
    this.jumpSpeed = 17;
  }

  private tick(dt: number, cue: Cue): Pose {
    this.now += dt;
    const { now, next } = this;
    const { mood } = this;
    const t = now - this.since;
    const yawn = now - this.yawned;
    const woke = now - this.woke;
    const yawning = yawn < YAWN;
    const tired = clamp(((cue.tired ?? 0) - 0.35) / 0.65);
    const goal: Goal = { lid: 0, lookX: 0, lookY: 0, headX: 0, headY: 0, tilt: 0, ears: 0, ear2: 0, squash: 0, lean: 0, lie: 0, bubble: 0 };
    let talk = 0;
    let joy = false;

    if (mood === "asleep") {
      const under = rise(t, YAWN - 0.4, LIE_AT);
      const down = rise(t, LIE_AT - 0.35, LIE_AT + 0.25);
      const breath = Math.sin(((now % 3.8) / 3.8) * Math.PI * 2);
      goal.lid = Math.max(under, tired * 0.4);
      goal.headY = under * 0.9 + down * (ASLEEP.headY - 0.9);
      goal.tilt = under * 0.08 - down * 0.03;
      goal.ears = goal.ear2 = -0.4 * under - 0.6 * down;
      goal.lie = down;
      goal.squash = down * breath * 0.026;
      const snore = cue.snore ?? 3.2;
      // A small bubble comes and goes. A big one is there to be pressed, so it stays about as big.
      if (snore && t > SNORE_AT) goal.bubble = snore * (snore > 4 ? 0.93 + 0.07 * breath : 0.74 + 0.26 * breath);
      if (snore > 4) goal.headX = -1.1 * down;
      if (now > next.flick) {
        // Dreaming
        this.speed[this.random() < 0.5 ? "ears" : "ear2"] += 7;
        next.flick = now + this.between(3, 8);
      }
    } else {
      goal.squash = Math.sin(((now % 3.1) / 3.1) * Math.PI * 2) * 0.011;
      goal.lid = tired * 0.4;
      goal.headY = tired * 0.55;
      goal.ears = goal.ear2 = -0.5 * tired;
      if (now > next.flick) {
        this.speed[this.random() < 0.5 ? "ears" : "ear2"] += this.random() < 0.5 ? 8 : -8;
        next.flick = now + this.between(3, 9);
      }
      if (now > next.look) {
        // At something for a while, then back at you, and the other way round with something to watch.
        const away = this.look.x || this.look.y;
        this.look = away ? { x: 0, y: 0 } : { x: this.random() < 0.5 ? -0.85 : 0.85, y: this.between(-0.4, 0.8) };
        next.look = now + (away ? this.between(2.2, 5) : this.between(0.7, 1.5));
      }
      const glancing = this.look.x || this.look.y;
      const look = cue.watch ? (glancing ? { x: 0, y: 0 } : cue.watch) : this.look;

      if (mood === "speaking") {
        const beat = t * Math.PI * 2 * 3.1;
        const open = Math.sin(beat) * 0.6 + Math.sin(beat * 0.47 + 1.1) * 0.45;
        talk = open > 0.1 ? Math.min(1, open) : 0;
        goal.lookX = look.x * 0.4;
        goal.lookY = look.y * 0.3;
        goal.headY += Math.sin(beat / 3) * 0.3;
        goal.tilt = Math.sin(beat / 5) * 0.045;
        goal.ears += 0.15;
        goal.ear2 += 0.15;
        goal.lid *= 0.6;
      } else if (mood === "listening") {
        goal.tilt = -0.15;
        goal.headX = -0.4;
        goal.ears = 0.85;
        goal.ear2 = 0.15;
        goal.lookX = 0.25;
        goal.lid = 0;
      } else if (mood === "celebrating") {
        joy = !yawning;
        goal.ears = goal.ear2 = 0.75;
        goal.lean = Math.sin(t * 5.1) * 0.05;
        this.jump(1.9);
      } else {
        goal.lookX = look.x;
        goal.lookY = look.y;
        goal.headX = look.x * 0.5;
        goal.headY += look.y * 0.35;
        goal.tilt = look.x * 0.035;
        if (tired > 0.15 && now > next.yawn) {
          this.yawn();
          next.yawn = now + this.between(22, 40);
        }
        // So tired that the head sinks, until it notices.
        const nod = (cue.tired ?? 0) > 0.9 ? t % NOD : 0;
        if (nod > 1.4) {
          const sunk = rise(nod, 1.4, 4) * (1 - rise(nod, 4.6, 4.68));
          goal.lid = Math.max(goal.lid * (nod > 4.6 ? 0.2 : 1), sunk);
          goal.headY += sunk * 2;
          goal.tilt += sunk * 0.13;
          goal.ears = goal.ear2 = nod > 4.6 && nod < 5.4 ? 0.9 : goal.ears - sunk * 0.5;
          if (sunk) goal.lookX = goal.lookY = goal.headX = 0;
        }
      }
      if (woke < 0.55) {
        goal.lid = -1;
        goal.ears = goal.ear2 = 1;
        goal.lookX = goal.lookY = goal.headX = goal.tilt = 0;
        goal.headY = -0.5;
      }
      if (now > next.blink) {
        this.blinked = now;
        // Now and then twice
        next.blink = now + (this.random() < 0.18 ? 0.28 : this.between(1.9, 4.8));
      }
    }
    if (yawning) {
      goal.lookX = goal.lookY = goal.headX = 0;
      goal.tilt = 0.05;
      goal.ears = goal.ear2 = -0.7;
      goal.squash = -0.05 * rise(yawn, 0, 0.7) * (1 - rise(yawn, 1.3, 1.8));
    }

    // Jumping: down first, then up, and a little flat on landing.
    if (now < this.jumpAt) goal.squash += 0.13;
    else if (this.jumpSpeed) {
      this.hopSpeed = this.jumpSpeed;
      this.jumpSpeed = 0;
      this.speed.squash = -1.6;
    }
    if (this.hop > 0 || this.hopSpeed > 0) {
      this.hopSpeed -= GRAVITY * dt;
      this.hop += this.hopSpeed * dt;
      goal.squash -= 0.04;
      if (this.hop <= 0) {
        this.speed.squash += Math.min(2.6, -this.hopSpeed * 0.15);
        this.speed.ears -= 9;
        this.speed.ear2 -= 9;
        this.hop = this.hopSpeed = 0;
      }
    }

    for (const m of MOVES) {
      const [pull, settle] = SPRING[m];
      this.speed[m] += ((goal[m] - this.at[m]) * pull - this.speed[m] * settle) * dt;
      this.at[m] += this.speed[m] * dt;
    }
    for (const d of this.drops) {
      d.vy += GRAVITY * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.left -= dt;
    }
    if (this.drops.length) this.drops = this.drops.filter((d) => d.left > 0);

    const shut = tired ? 0.2 : 0.13;
    const blink = mood !== "asleep" && !joy ? 1 - Math.abs(clamp((now - this.blinked) / shut) * 2 - 1) : 0;
    this.quiet = (mood === "idle" || (mood === "asleep" && t > SNORE_AT)) && !this.hop && !this.drops.length && now > this.jumpAt + 0.8;
    return {
      ...this.at,
      lid: Math.max(this.at.lid, blink * 1.2),
      bubble: Math.max(0, this.at.bubble),
      lie: clamp(this.at.lie, -0.1, 1.1),
      wink: 0,
      joy,
      talk,
      yawn: yawnAt(yawn),
      hop: this.hop,
      over: false,
    };
  }
}

/** How they look without moving, for someone who has asked for less motion. */
export const stillPose = ({ mood, tired = 0, watch, snore }: Cue): Pose => {
  if (mood === "asleep") return { ...ASLEEP, bubble: snore ?? ASLEEP.bubble, headX: (snore ?? 0) > 4 ? -1.1 : 0 };
  return { ...AWAKE, joy: mood === "celebrating", lid: clamp((tired - 0.35) / 0.65) * 0.4, lookX: watch?.x ?? 0, lookY: watch?.y ?? 0 };
};
