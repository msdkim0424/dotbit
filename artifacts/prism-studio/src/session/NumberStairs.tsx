// A short game after the night's puzzles: the buddy climbs a staircase, one sum at a time. Each step offers two
// stairs with a number on each. The right one holds. The wrong one falls apart, and that ends the climb.
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { buddyBeads, isCalm } from "../beads/buddy";
import { paintBeads, type Spot } from "../beads/paint";
import { AWAKE, SNUG } from "../beads/pose";
import { climbDirections, createStairsQuestion, stairsLevel, type StairSide, type StairsQuestion } from "../lib/numberStairs";
import { playGentleBoop, playHatchChime, playSuccessFanfare, playTapSound } from "../lib/sfx";
import type { SpeciesKey } from "../lib/types";
import { Frame, Sign, Thing } from "./tasks/parts";

/** The buddy's hop onto a stair, in ms. Nothing can be picked until it lands. */
const HOP = 230;
/** The view follows a little behind, so each climb reads as one move. */
const FOLLOW = 340;
/** A wrong stair wobbles this long, then falls apart. */
const WOBBLE = 260;
/** From a wrong pick to the end of the climb. */
const FALL = 1350;
const CHEER = 1600;
/** A new sum can't be answered this soon, so a double tap never answers one nobody has seen. */
const SETTLE = 250;
/** The keys at the end wait too, for a child who is still tapping. */
const ARM = 600;

// Sizes are in the beads of a stair. The buddy is 13 of them wide and 11 high; its own are half as big.
const LANE = 13;
const RISE = 5;
const STAIR = 11;
/** How many stairs below the buddy are still drawn. */
const TRAIL = 9;
/** Beads per ms, per ms. */
const GRAVITY = 0.00012;

const BLUE = "#5aa2ff", CORAL = "#ff7a6b", SUN = "#ffc233", MINT = "#2ad69b", WHITE = "#ffffff";
const CONFETTI = [SUN, CORAL, BLUE, MINT, WHITE];

interface Climb {
  /** The lane of every stair climbed. The first is the ground. */
  path: number[];
  question: StairsQuestion;
  /** performance.now() when the sum came up. */
  asked: number;
  /** The stair the buddy is on its way to. */
  move: { side: StairSide; right: boolean; at: number } | null;
  over: boolean;
  cheered: number;
}
const begin = (): Climb => ({ path: [0], question: createStairsQuestion(0), asked: performance.now(), move: null, over: false, cheered: -1e9 });

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const ease = (t: number) => 1 - (1 - clamp(t)) ** 3;
/** Always the same number from 0 to 1 for the same two. */
const mix = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const to = (side: StairSide) => (side === "left" ? -1 : 1);

function readBest(key: string): number {
  try {
    return Math.max(0, Math.floor(Number(localStorage.getItem(key)) || 0));
  } catch {
    return 0;
  }
}
function writeBest(key: string, steps: number) {
  try {
    localStorage.setItem(key, String(steps));
  } catch {
    // Private or full storage: the best climb just isn't kept.
  }
}

/** Draws the climb as it is at `now`. Returns whether anything is moving. */
function paint(ctx: CanvasRenderingContext2D, w: number, h: number, scale: number, climb: Climb, species: SpeciesKey, now: number, calm: boolean): boolean {
  const { path, question, asked, move, cheered } = climb;
  // The same sums as in session.css (.climb-stage), where the two keys stand on their stairs.
  const bead = Math.min(w / 41, h / 30, 20);
  const level = path.length - 1;
  const lane = path[level];
  const since = move ? now - move.at : 0;
  const hop = move ? (calm ? 1 : clamp(since / HOP)) : 0;
  const landed = !!move && since >= HOP;
  const falling = !!move && !move.right && since >= HOP + WOBBLE;
  const cheering = !calm && now - cheered < CHEER;

  // The view goes from stair to stair behind the buddy. After a wrong pick it stays.
  const [from, toward, along] = move?.right
    ? [[lane, level], [lane + to(move.side), level + 1], (now - move.at) / FOLLOW]
    : [[path[level - 1] ?? 0, Math.max(0, level - 1)], [lane, level], (now - asked + HOP) / FOLLOW];
  const p = calm ? 1 : ease(along);
  const viewX = (from[0] + (toward[0] - from[0]) * p) * LANE;
  const viewY = -(from[1] + (toward[1] - from[1]) * p) * RISE;
  const x = (at: number) => w / 2 + (at - viewX) * bead;
  const y = (at: number) => h * 0.66 + (at - viewY) * bead;

  // Stars, far away
  ctx.fillStyle = "rgb(255 255 255 / 0.4)";
  for (let c = Math.floor((viewX / 2 - w / bead / 2) / 7); c * 7 < viewX / 2 + w / bead / 2; c++) {
    for (let r = Math.floor((viewY / 2 - h / bead) / 7); r * 7 < viewY / 2 + h / bead; r++) {
      if (mix(c, r) > 0.42) continue;
      ctx.beginPath();
      ctx.arc(w / 2 + ((c + mix(c, r + 9)) * 7 - viewX / 2) * bead, h * 0.66 + ((r + mix(c + 9, r)) * 7 - viewY / 2) * bead, bead * (0.1 + mix(r, c) * 0.12), 0, 7);
      ctx.fill();
    }
  }
  // The hill the climb starts from
  ctx.fillStyle = "#30323a";
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let px = 0; px <= w; px += w / 24) ctx.lineTo(px, Math.min(h, y((((px - x(0)) / w) * 2) ** 2 * 7)));
  ctx.lineTo(w, h);
  ctx.fill();

  const stairs: Spot[] = [], buddy: Spot[] = [], confetti: Spot[] = [];
  const stair = (at: number, height: number, color: string, place?: (i: number, row: number) => [number, number]) => {
    for (let i = 0; i < STAIR; i++) {
      for (let row = 0; row < 2; row++) {
        const [dx, dy] = place?.(i, row) ?? [0, 0];
        stairs.push({ x: x(at * LANE - (STAIR - 1) / 2 + i + dx), y: y(-height * RISE + row + 0.5 + dy), r: SNUG * bead, color, as: "dot" });
      }
    }
  };
  for (let n = Math.max(1, level - TRAIL); n <= level; n++) stair(path[n], n, n % 10 === 0 ? SUN : WHITE);
  // The two to choose between
  for (const side of ["left", "right"] as const) {
    const color = side === "left" ? BLUE : CORAL;
    if (move?.side !== side || move.right) {
      if (!move?.right || move.side === side) stair(lane + to(side), level + 1, move?.right && landed ? WHITE : color);
      continue;
    }
    if (calm && landed) continue;
    const shake = landed && !falling ? Math.sin(since / 14) * 0.45 : 0;
    stair(lane + to(side), level + 1, color, (i, row) => {
      const t = falling ? Math.max(0, since - HOP - WOBBLE - mix(i, row) * 140) : 0;
      return [shake + (falling ? (mix(row, i) - 0.5) * t * 0.006 : 0), 0.5 * GRAVITY * t * t];
    });
  }

  // The buddy looks at one stair, then the other.
  const beat = Math.floor(now / 160);
  const step = move ? to(move.side) * hop : 0;
  const drop = falling ? 0.5 * GRAVITY * (since - HOP - WOBBLE) ** 2 : 0;
  if (!(calm && move && !move.right)) {
    const feet = -(level + (move ? hop : 0)) * RISE - Math.sin(Math.PI * hop) * (calm ? 0 : 4) + drop - (cheering && beat % 4 < 2 ? 1 : 0);
    const left = (lane + step) * LANE - 6.5;
    const pose = {
      ...AWAKE, lid: beat % 26 === 25 ? 1 : 0, joy: cheering, talk: (cheering || falling) && beat % 2 === 0 ? 1 : 0,
      lookX: move ? to(move.side) : beat % 20 < 10 ? -1 : 1, lookY: -1, over: falling,
    };
    buddy.push(...buddyBeads(species, x(left), y(feet - 11), 13 * bead, pose));
  }
  if (cheering) {
    const t = now - cheered;
    for (let i = 0; i < 34; i++) {
      confetti.push({
        x: mix(i, 1) * w + Math.sin(t / 240 + i) * bead, y: ((mix(i, 2) + t / 1700) % 1) * (h + 40) - 20,
        r: bead * 0.5 * (1 - clamp((t - CHEER + 300) / 300)), color: CONFETTI[i % CONFETTI.length],
      });
    }
  }
  // Beads come with their own shading, drawn at the canvas's real size.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const layer of [stairs, buddy, confetti]) paintBeads(ctx, layer.filter((s) => s.y > -bead && s.y < h + bead), scale);
  return !calm && (cheering || (!!move && since < FALL + 200) || now - asked < FOLLOW);
}

function Stage({ climb, species, children }: { climb: Climb; species: SpeciesKey; children: React.ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(climb);
  const wake = useRef(() => {});
  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d")!;
    const calm = isCalm();
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const draw = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      const w = el.clientWidth, h = el.clientHeight;
      // No size: it is on its way off the page.
      if (!w || !h) return;
      const wide = Math.round(w * scale), high = Math.round(h * scale);
      if (el.width !== wide || el.height !== high) Object.assign(el, { width: wide, height: high });
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, w, h);
      // Between moves it only blinks and looks around, so a few times a second will do.
      if (paint(ctx, w, h, scale, latest.current, species, performance.now(), calm)) frame = requestAnimationFrame(draw);
      else timer = setTimeout(draw, 160);
    };
    wake.current = () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      draw();
    };
    wake.current();
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [species]);
  useLayoutEffect(() => {
    latest.current = climb;
    wake.current();
  }, [climb]);
  return (
    <div className="climb-stage">
      <canvas ref={canvas} aria-hidden="true" />
      {children}
    </div>
  );
}

const beads = (n: number, blue: boolean) => (
  <Frame size={n > 5 ? 10 : 5} label={`${n} beads`} cell={(i) => i < n && <Thing blue={blue} />} />
);

export function NumberStairs({ species, bestKey, onExit }: {
  species: SpeciesKey;
  /** Where this child's best climb is kept. */
  bestKey: string;
  onExit: () => void;
}) {
  const [climb, setClimb] = useState(begin);
  const [best, setBest] = useState(() => readBest(bestKey));
  /** The best before this climb. */
  const [toBeat, setToBeat] = useState(best);
  const [armed, setArmed] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (ms: number, then: () => void) => timers.current.push(setTimeout(then, ms));
  useEffect(() => {
    playHatchChime();
    return () => timers.current.forEach(clearTimeout);
  }, []);

  const { path, question, move, over } = climb;
  const steps = path.length - 1;

  function pick(side: StairSide) {
    const now = performance.now();
    if (move || over || now - climb.asked < SETTLE) return;
    const right = side === question.correctSide;
    setClimb({ ...climb, move: { side, right, at: now } });
    if (!right) {
      later(HOP, playGentleBoop);
      later(FALL, () => setClimb((c) => ({ ...c, over: true })));
      later(FALL + ARM, () => setArmed(true));
      return;
    }
    // Each stair is the next note up the scale.
    playTapSound(steps);
    later(HOP, () => {
      const climbed = [...path, path[steps] + to(side)];
      const now = steps + 1;
      const cheer = now % 10 === 0 || stairsLevel(now) > stairsLevel(steps);
      if (cheer) playSuccessFanfare();
      if (now > best) {
        setBest(now);
        writeBest(bestKey, now);
      }
      setClimb((c) => ({
        ...c, path: climbed, question: createStairsQuestion(now, question, climbDirections(climbed)), asked: performance.now(), move: null,
        cheered: cheer ? performance.now() : c.cheered,
      }));
    });
  }
  function again() {
    setToBeat(best);
    setArmed(false);
    setClimb(begin());
    playHatchChime();
  }

  // Arrow keys climb too.
  const latest = useRef(pick);
  latest.current = pick;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "ArrowLeft") latest.current("left");
      if (e.key === "ArrowRight") latest.current("right");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const { a, b, answer } = question;
  const solved = !!move;
  return (
    <main className="play climb">
      <header className="climb-top">
        <button type="button" className="tool" aria-label="Stop climbing" onClick={onExit}><X aria-hidden="true" /></button>
        <p className="equation" aria-live="polite" aria-label={solved ? `${a} plus ${b} is ${answer}` : `${a} plus ${b}`}>
          {a} + {b} = <span className="blank" data-lit={solved || undefined}>{solved ? answer : "?"}</span>
        </p>
        <div className="climb-beads">{beads(a, false)}<Sign>+</Sign>{beads(b, true)}</div>
      </header>
      <Stage climb={climb} species={species}>
        {(["left", "right"] as const).map((side) => (
          <button key={`${steps}${side}`} type="button" className="key climb-key" data-side={side} disabled={solved || over}
            aria-label={`${side === "left" ? "Left" : "Right"} stair: ${question[side]}`}
            data-right={(move?.right && move.side === side) || undefined}
            data-gone={(move && (move.right || move.side === side)) || undefined}
            data-lit={(move && !move.right && question.correctSide === side) || undefined}
            onClick={() => pick(side)}>
            {question[side]}
          </button>
        ))}
        {over && (
          <div className="sheet climb-over" role="status">
            <h1>{steps === 0 ? "Oops! Have another go." : `You climbed ${steps} ${steps === 1 ? "stair" : "stairs"}!`}</h1>
            {steps > 0 && <p>{steps > toBeat ? "That's your best yet." : `Your best is ${best}.`}</p>}
            <div className="note-keys">
              <button type="button" className="key" disabled={!armed} onClick={onExit}>Done</button>
              <button type="button" className="key key-act" disabled={!armed} onClick={again}>Climb again</button>
            </div>
          </div>
        )}
      </Stage>
    </main>
  );
}
