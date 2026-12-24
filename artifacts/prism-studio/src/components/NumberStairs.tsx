import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Play, RotateCcw, Trophy, X } from "lucide-react";
import type { SpeciesKey, TokenKey } from "../lib/supabase";
import { PixelToken, SPECIES_META, SPRITE_COLS, SPRITE_ROWS } from "./DotBitCreature";
import {
  climbDirections,
  createStairsQuestion,
  stairsLevel,
  type StairSide,
  type StairsQuestion,
  type StairsResult,
} from "../lib/numberStairs";
import { playGentleBoop, playHatchChime, playSuccessFanfare, playTapSound } from "../lib/sfx";

/* ------------------------------------------------------------------ */
/* Timing                                                             */
/* ------------------------------------------------------------------ */

/** The buddy's hop onto the chosen stair. Input is ignored until it lands. */
const HOP_MS = 230;
/** The view follows the buddy a little behind, so each climb reads as one move. */
const CAM_MS = 340;
/** New stairs grow out from their middle. */
const POP_MS = 150;
/** A wrong stair wobbles this long before it crumbles. */
const CRACK_MS = 260;
/** From a wrong tap to the game-over panel. */
const FALL_MS = 1350;
/** Confetti after every 10 steps and every new level. */
const CHEER_MS = 1600;
/** A new question ignores taps this long, so a double tap can't answer one the child hasn't seen. */
const SETTLE_MS = 250;
/** A finger that moves further than this between down and up was scrolling, not tapping. */
const TAP_SLOP_PX = 12;
/** How long the game-over buttons wait, so a child still tapping doesn't hit them by accident. */
const PANEL_ARM_MS = 600;
/** Falling speed, in dots per ms². */
const GRAVITY = 0.00012;

/* ------------------------------------------------------------------ */
/* Stage geometry, in dots                                            */
/* ------------------------------------------------------------------ */

/** Distance between neighbouring stair centres. */
const LANE = 13;
/** Stairs are 11 dots wide. */
const STEP_HALF = 5;
const STEP_ROWS = 3;
/** How much higher each stair sits than the one before. */
const RISE = 5;
/** The stage always shows at least this many dots, whatever its shape. */
const MIN_COLS = 43;
const MIN_ROWS = 46;
/** How many climbed stairs below the buddy are still drawn. */
const TRAIL = 14;

const SKY = "#5AA2FF";
const CORAL = "#FF7A6B";
const MINT = "#2AD69B";
const GOLD = "#FFC533";
const WHITE = "#FFFFFF";
const CONFETTI = ["#FFC533", "#FF7A6B", "#5AA2FF", "#2AD69B", "#FFFFFF"];

/* 5 x 7 numbers for the stairs, 3 x 5 for the score in the corner. */
const BIG_DIGITS: Record<string, string[]> = {
  "0": [".111.", "1...1", "1...1", "1...1", "1...1", "1...1", ".111."],
  "1": ["..1..", ".11..", "..1..", "..1..", "..1..", "..1..", ".111."],
  "2": [".111.", "1...1", "....1", "...1.", "..1..", ".1...", "11111"],
  "3": ["11111", "...1.", "..1..", "...1.", "....1", "1...1", ".111."],
  "4": ["...1.", "..11.", ".1.1.", "1..1.", "11111", "...1.", "...1."],
  "5": ["11111", "1....", "1111.", "....1", "....1", "1...1", ".111."],
  "6": ["..11.", ".1...", "1....", "1111.", "1...1", "1...1", ".111."],
  "7": ["11111", "....1", "...1.", "..1..", ".1...", ".1...", ".1..."],
  "8": [".111.", "1...1", "1...1", ".111.", "1...1", "1...1", ".111."],
  "9": [".111.", "1...1", "1...1", ".1111", "....1", "...1.", ".11.."],
};
const SMALL_DIGITS: Record<string, string[]> = {
  "0": ["111", "1.1", "1.1", "1.1", "111"],
  "1": [".1.", "11.", ".1.", ".1.", "111"],
  "2": ["111", "..1", "111", "1..", "111"],
  "3": ["111", "..1", ".11", "..1", "111"],
  "4": ["1.1", "1.1", "111", "..1", "..1"],
  "5": ["111", "1..", "111", "..1", "111"],
  "6": ["111", "1..", "111", "1.1", "111"],
  "7": ["111", "..1", "..1", ".1.", ".1."],
  "8": ["111", "1.1", "111", "1.1", "111"],
  "9": ["111", "1.1", "111", "..1", "111"],
};

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

function clamp01(n: number): number {
  return n < 0 ? 0 : n > 1 ? 1 : n;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/** Stable pseudo-random number in [0, 1) for a pair of integers. */
function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

function readBest(key: string): number {
  try {
    const n = Number(window.localStorage.getItem(key));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

function writeBest(key: string, value: number) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Private mode or storage full: the best score just won't survive a reload.
  }
}

/* ------------------------------------------------------------------ */
/* The dot-matrix stage                                               */
/* ------------------------------------------------------------------ */

type Phase = "ready" | "playing" | "moving" | "falling" | "over";

interface StairsMove {
  side: StairSide;
  correct: boolean;
  /** performance.now() when the stair was picked. */
  at: number;
}

interface StairsStageProps {
  species: SpeciesKey;
  /** One lane per height; path[0] is the ground. */
  path: number[];
  question: StairsQuestion | null;
  questionAt: number;
  move: StairsMove | null;
  phase: Phase;
  cheerAt: number;
  label: string;
  onPick: (side: StairSide) => void;
}

/**
 * Everything is drawn as lit dots on the same dark matrix the buddy lives on.
 * The view is measured so the matrix fills whatever space it gets, and
 * positions are rounded to whole dots so movement steps like an LCD toy.
 */
function StairsStage({
  species,
  path,
  question,
  questionAt,
  move,
  phase,
  cheerAt,
  label,
  onPick,
}: StairsStageProps) {
  const reduced = usePrefersReducedMotion();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [box, setBox] = useState({ w: 640, h: 440 });
  const [, setTick] = useState(0);
  const camRef = useRef({ fx: 0, fy: 0, tx: 0, ty: 0, at: -1e9 });
  const tapRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      if (width > 0 && height > 0) setBox({ w: width, h: height });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Reading the clock while rendering keeps every frame exact; the tick only asks for the next frame.
  const now = performance.now();
  const frame = Math.floor(now / 240);

  const pitch = Math.min(box.w / MIN_COLS, box.h / MIN_ROWS);
  const cols = Math.max(MIN_COLS, Math.floor(box.w / pitch));
  const rows = Math.max(MIN_ROWS, Math.floor(box.h / pitch));
  const ax = Math.floor(cols / 2);
  const ay = Math.round(rows * 0.54);

  const level = path.length - 1;
  const lane = path[level];
  const dir = move ? (move.side === "left" ? -1 : 1) : 0;
  const since = move ? now - move.at : 0;
  const hopT = move ? (reduced ? 1 : clamp01(since / HOP_MS)) : 0;
  const landed = move !== null && since >= HOP_MS;
  const crumbling = move !== null && !move.correct && since >= HOP_MS + CRACK_MS;
  const cheering = !reduced && now - cheerAt < CHEER_MS;

  // The view follows the buddy up. After a wrong pick it stays between the two
  // stairs, so the right answer is still on screen when the buddy falls.
  const targetX = (lane + (move?.correct ? dir : 0)) * LANE;
  const targetY = -(level + (move ? 1 : 0)) * RISE;
  const camAt = (t: number) => {
    const c = camRef.current;
    const p = reduced ? 1 : easeOutCubic(clamp01((t - c.at) / CAM_MS));
    return [c.fx + (c.tx - c.fx) * p, c.fy + (c.ty - c.fy) * p] as const;
  };
  if (camRef.current.tx !== targetX || camRef.current.ty !== targetY) {
    const [fx, fy] = camAt(now);
    camRef.current = { fx, fy, tx: targetX, ty: targetY, at: now };
  }
  const [camXf, camYf] = camAt(now);
  const camX = Math.round(camXf);
  const camY = Math.round(camYf);

  const animating =
    !reduced &&
    ((move !== null && since < FALL_MS + 200) ||
      now - questionAt < POP_MS + 60 ||
      now - camRef.current.at < CAM_MS + 60 ||
      cheering);

  // Smooth ticks while something moves; a slow tick for blinking otherwise.
  useEffect(() => {
    if (animating) {
      let id = 0;
      let last = 0;
      const loop = (t: number) => {
        if (t - last >= 33) {
          last = t;
          setTick((n) => n + 1);
        }
        id = requestAnimationFrame(loop);
      };
      id = requestAnimationFrame(loop);
      return () => cancelAnimationFrame(id);
    }
    if (reduced) return;
    const id = window.setInterval(() => setTick((n) => n + 1), 240);
    return () => window.clearInterval(id);
  }, [animating, reduced]);

  /* --- Collect lit dots, later ones on top --- */
  const lit = new Map<number, [string, number]>();
  const put = (c: number, r: number, fill: string, o = 1) => {
    if (c < 0 || c >= cols || r < 0 || r >= rows || o <= 0) return;
    lit.set(r * cols + c, [fill, o]);
  };
  const putWorld = (wx: number, wy: number, fill: string, o = 1) =>
    put(wx - camX + ax, wy - camY + ay, fill, o);

  // A slow star field behind the stairs, so the climb feels like rising into the sky.
  const px = Math.floor(camX / 2);
  const py = Math.floor(camY / 2);
  for (let r = 0; r < rows; r++) {
    if (r - ay + camY >= -1) continue;
    for (let c = 0; c < cols; c++) {
      const h = hash2(c + px, r + py);
      if (h < 0.014) put(c, r, WHITE, Math.floor(h * 9000 + frame) % 5 === 0 ? 0.5 : 0.2);
    }
  }

  // The ground the climb starts from.
  for (let r = 0; r < rows; r++) {
    const wy = r - ay + camY;
    if (wy < 0) continue;
    for (let c = 0; c < cols; c++) {
      if (wy === 0) put(c, r, WHITE, 0.5);
      else if (wy <= 2) put(c, r, WHITE, 0.2);
      else if ((c + wy) % 2 === 0) put(c, r, WHITE, 0.09);
    }
  }

  const buddy = SPECIES_META[species] || SPECIES_META.pip;
  const rowShade = [1, 0.55, 0.28];

  const drawStair = (stairLane: number, height: number, fill: string, o = 1, half = STEP_HALF, jitter = 0) => {
    const cx = stairLane * LANE + jitter;
    const top = -height * RISE;
    for (let dx = -half; dx <= half; dx++) {
      for (let k = 0; k < STEP_ROWS; k++) putWorld(cx + dx, top + k, fill, o * rowShade[k]);
    }
  };

  const drawNumber = (value: number, cx: number, top: number, fill: string, o = 1) => {
    const digits = String(value).split("");
    const width = digits.length * 6 - 1;
    let x = cx - Math.floor(width / 2);
    digits.forEach((d) => {
      BIG_DIGITS[d]?.forEach((row, r) => {
        for (let c = 0; c < row.length; c++) if (row[c] === "1") putWorld(x + c, top + r, fill, o);
      });
      x += 6;
    });
  };

  // Climbed stairs stay white so the buddy stands out on them; every tenth one is gold.
  for (let h = Math.max(1, level - TRAIL); h <= level; h++) {
    drawStair(path[h], h, h % 10 === 0 ? GOLD : WHITE, h % 10 === 0 ? 1 : 0.9);
  }

  // The two stairs to choose between.
  if (question && phase !== "ready") {
    const pop = reduced ? 1 : clamp01((now - questionAt) / POP_MS);
    (["left", "right"] as const).forEach((side) => {
      const stairLane = lane + (side === "left" ? -1 : 1);
      const value = side === "left" ? question.left : question.right;
      const cx = stairLane * LANE;
      const top = -(level + 1) * RISE;
      const chosen = move?.side === side;
      const isAnswer = question.correctSide === side;
      let fill = side === "left" ? SKY : CORAL;
      let o = 1;
      let labelFill = fill;
      let labelO = pop >= 0.7 ? 1 : 0;

      if (move && chosen && !move.correct) {
        // The wrong stair: it wobbles under the buddy, then falls apart.
        labelO = landed ? 0 : 1;
        if (!crumbling) {
          const jitter = landed && !reduced ? (Math.floor(since / 50) % 2 ? 1 : -1) : 0;
          drawStair(stairLane, level + 1, fill, 1, STEP_HALF, jitter);
        } else if (!reduced) {
          const fallT = since - HOP_MS - CRACK_MS;
          for (let dx = -STEP_HALF; dx <= STEP_HALF; dx++) {
            for (let k = 0; k < STEP_ROWS; k++) {
              const t = fallT - hash2(dx, k) * 140;
              const drop = t > 0 ? Math.round(0.5 * GRAVITY * t * t) : 0;
              putWorld(cx + dx, top + k + drop, fill, rowShade[k]);
            }
          }
        }
      } else {
        if (move && chosen && move.correct) {
          if (hopT > 0.45) labelO = 0;
        } else if (move && move.correct) {
          o = 0.22;
          labelO = Math.min(labelO, 0.22);
        } else if (move && !move.correct && isAnswer && landed) {
          // Show where the right answer was.
          fill = MINT;
          labelFill = MINT;
          labelO = reduced || frame % 2 === 0 ? 1 : 0.35;
        }
        drawStair(stairLane, level + 1, fill, o, Math.round(STEP_HALF * pop));
      }
      if (labelO > 0) drawNumber(value, cx, top - 8, labelFill, labelO);
    });
  }

  // Confetti on milestones.
  if (cheering) {
    const fall = Math.floor((now - cheerAt) / 70);
    for (let k = 0; k < 28; k++) {
      const c = Math.floor(hash2(k, 1) * cols);
      const r = (Math.floor(hash2(k, 2) * rows) + fall) % rows;
      put(c, r, CONFETTI[k % CONFETTI.length]);
    }
  }

  // The buddy.
  {
    let bx = lane * LANE + dir * LANE * hopT;
    let by = -level * RISE - (RISE * hopT + (reduced ? 0 : Math.sin(Math.PI * hopT) * 3));
    let flip = false;
    if (crumbling) {
      const t = since - HOP_MS - CRACK_MS;
      by += reduced ? 999 : 0.5 * GRAVITY * t * t;
      flip = true;
    } else if (!move && (phase === "ready" || phase === "playing")) {
      if (cheering ? frame % 2 === 0 : frame % 12 >= 10) by -= 1;
    }
    const falling = move !== null && !move.correct && landed;
    const blink = frame % 14 === 13;
    const mouthOpen = (cheering || falling) && frame % 2 === 0;
    const lastDir = move ? move.side : level > 0 ? (path[level] < path[level - 1] ? "left" : "right") : "left";
    const mirror = lastDir === "right";
    const left = Math.round(bx) - Math.floor(SPRITE_COLS / 2);
    const top = Math.round(by) - SPRITE_ROWS;
    buddy.grid.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        let fill: string | null = null;
        if (ch === "1") fill = buddy.color;
        else if (ch === "2" && blink) fill = buddy.color;
        else if (ch === "3" && mouthOpen) fill = WHITE;
        else if (ch === "4") fill = buddy.glow;
        else if (ch === "5") fill = blink ? buddy.color : WHITE;
        if (!fill) continue;
        const sc = mirror ? SPRITE_COLS - 1 - c : c;
        const sr = flip ? SPRITE_ROWS - 1 - r : r;
        putWorld(left + sc, top + sr, fill);
      }
    });
  }

  // Score in the corner, like a handheld.
  if (phase !== "ready") {
    const score = String(level).split("");
    score.forEach((d, i) => {
      SMALL_DIGITS[d]?.forEach((row, r) => {
        for (let c = 0; c < row.length; c++) if (row[c] === "1") put(2 + i * 4 + c, 2 + r, WHITE, 0.85);
      });
    });
  }

  return (
    <div
      ref={wrapRef}
      className="stage relative w-full h-full overflow-hidden rounded-[1.25rem] select-none touch-manipulation"
      // A pick happens when the finger lifts without having moved, so dragging
      // on the stage to scroll the page never picks a stair.
      onPointerDown={(e) => {
        tapRef.current = e.button > 0 ? null : { id: e.pointerId, x: e.clientX, y: e.clientY };
      }}
      onPointerUp={(e) => {
        const tap = tapRef.current;
        tapRef.current = null;
        if (!tap || tap.id !== e.pointerId || phase !== "playing") return;
        if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > TAP_SLOP_PX) return;
        const rect = e.currentTarget.getBoundingClientRect();
        onPick(e.clientX - rect.left < rect.width / 2 ? "left" : "right");
      }}
      onPointerCancel={() => {
        tapRef.current = null;
      }}
    >
      <svg
        viewBox={`0 0 ${cols * 10} ${rows * 10}`}
        className="absolute inset-0 w-full h-full"
        role="img"
        aria-label={label}
      >
        <defs>
          <pattern id={`off-${uid}`} width="10" height="10" patternUnits="userSpaceOnUse">
            <circle cx="5" cy="5" r="3.3" fill={WHITE} fillOpacity="0.07" />
          </pattern>
          <filter id={`glow-${uid}`} x="-5%" y="-5%" width="110%" height="110%">
            <feGaussianBlur stdDeviation="2.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <rect width={cols * 10} height={rows * 10} fill={`url(#off-${uid})`} />
        <g filter={`url(#glow-${uid})`}>
          {[...lit].map(([key, [fill, o]]) => (
            <circle
              key={key}
              cx={(key % cols) * 10 + 5}
              cy={Math.floor(key / cols) * 10 + 5}
              r={3.9}
              fill={fill}
              fillOpacity={o < 1 ? o : undefined}
            />
          ))}
        </g>
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pieces of the card                                                 */
/* ------------------------------------------------------------------ */

/** Five or ten slots, filled left to right: the same shape kids use to count on fingers. */
function CountFrame({ count, token }: { count: number; token: TokenKey }) {
  const slots = count <= 5 ? 5 : 10;
  return (
    <span className="grid grid-cols-5 gap-1" aria-hidden="true">
      {Array.from({ length: slots }, (_, i) =>
        i < count ? (
          <PixelToken key={i} token={token} size={20} />
        ) : (
          <span key={i} className="w-5 h-5 flex items-center justify-center">
            <span className="w-2.5 h-2.5 rounded-full bg-line" />
          </span>
        )
      )}
    </span>
  );
}

/** A little dot staircase in the buddy's colour: the game's icon. */
export function StairsGlyph({ width = 22, color = "var(--buddy)" }: { width?: number; color?: string }) {
  const dots: [number, number][] = [
    [0, 4], [1, 4], [2, 4],
    [2, 3], [3, 3], [4, 3],
    [4, 2], [5, 2], [6, 2],
    [6, 1], [7, 1], [8, 1],
  ];
  return (
    <svg width={width} height={Math.round((width * 50) / 90)} viewBox="0 0 90 50" aria-hidden="true">
      {dots.map(([c, r]) => (
        <circle key={`${c}-${r}`} cx={c * 10 + 5} cy={r * 10 + 5} r={4.2} fill={color} />
      ))}
    </svg>
  );
}

const MINT_KEY = { "--face": "var(--color-mint)", "--edge": "var(--color-mint-edge)" } as React.CSSProperties;

/* ------------------------------------------------------------------ */
/* The game                                                           */
/* ------------------------------------------------------------------ */

export type NumberStairsResult = StairsResult;

export interface NumberStairsProps {
  species: SpeciesKey;
  /** The buddy's name, if the child renamed it. */
  buddyName?: string;
  /** What fills the counting frames under the question. */
  token?: TokenKey;
  /** localStorage key for the best climb. Use one per child. */
  storageKey?: string;
  /** Every climb that ends: the place to award stars or tell the buddy. */
  onGameOver?: (result: StairsResult) => void;
  /** Every 10 steps. */
  onMilestone?: (steps: number) => void;
  /** Shows a close button and a "Back to the board" button when given. */
  onExit?: () => void;
  className?: string;
}

/**
 * Number Stairs: answer addition questions by climbing.
 * Each step offers an up-left and an up-right stair with a number on each.
 * The right answer keeps the climb going; the wrong one ends it.
 */
export function NumberStairs({
  species,
  buddyName,
  token = "apple",
  storageKey = "dotbit:number-stairs:best",
  onGameOver,
  onMilestone,
  onExit,
  className = "",
}: NumberStairsProps) {
  const name = buddyName || SPECIES_META[species]?.label || "Your buddy";

  const [phase, setPhase] = useState<Phase>("ready");
  const [path, setPath] = useState<number[]>([0]);
  const [question, setQuestion] = useState<StairsQuestion | null>(null);
  const [questionAt, setQuestionAt] = useState(0);
  const [move, setMove] = useState<StairsMove | null>(null);
  const [cheerAt, setCheerAt] = useState(-1e9);
  const [best, setBest] = useState(() => readBest(storageKey));
  const [result, setResult] = useState<StairsResult | null>(null);
  const [panelArmed, setPanelArmed] = useState(false);

  const timers = useRef<number[]>([]);
  const sectionRef = useRef<HTMLElement | null>(null);
  const againRef = useRef<HTMLButtonElement | null>(null);

  const steps = path.length - 1;
  const level = stairsLevel(steps);

  // Kept current every render, so a climb still counts when the game closes
  // mid-fall (the result is waiting on the fall animation) or mid-climb.
  const onGameOverRef = useRef(onGameOver);
  const pendingRef = useRef<StairsResult | null>(null);
  const liveRef = useRef({ phase, steps, best, storageKey });
  useLayoutEffect(() => {
    onGameOverRef.current = onGameOver;
    liveRef.current = { phase, steps, best, storageKey };
  });

  useEffect(
    () => () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      const live = liveRef.current;
      const pending = pendingRef.current;
      pendingRef.current = null;
      if (pending) {
        report(pending, live.storageKey);
      } else if ((live.phase === "playing" || live.phase === "moving") && live.steps > 0) {
        report(
          {
            steps: live.steps,
            best: Math.max(live.best, live.steps),
            newBest: live.steps > live.best,
            ended: "left",
            missed: null,
          },
          live.storageKey
        );
      }
    },
    []
  );

  function report(outcome: StairsResult, key: string) {
    if (outcome.newBest) writeBest(key, outcome.best);
    onGameOverRef.current?.(outcome);
  }

  // Opening the game from the top of a phone screen: bring the whole card, Start button included, into view.
  useEffect(() => {
    sectionRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, []);

  function later(ms: number, fn: () => void) {
    timers.current.push(window.setTimeout(fn, ms));
  }

  function start() {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    playHatchChime();
    setPath([0]);
    setMove(null);
    setResult(null);
    setPanelArmed(false);
    setCheerAt(-1e9);
    setQuestion(createStairsQuestion(0));
    setQuestionAt(performance.now());
    setPhase("playing");
    sectionRef.current?.focus({ preventScroll: true });
    sectionRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function choose(side: StairSide): boolean {
    if (phase !== "playing" || !question) return phase === "moving" || phase === "falling";
    if (performance.now() - questionAt < SETTLE_MS) return true;
    const correct = side === question.correctSide;
    setMove({ side, correct, at: performance.now() });

    if (correct) {
      setPhase("moving");
      const nextPath = [...path, path[steps] + (side === "left" ? -1 : 1)];
      const nextSteps = steps + 1;
      // Each stair plays the next note up the scale.
      playTapSound(steps);
      later(HOP_MS, () => {
        setPath(nextPath);
        setMove(null);
        setQuestion(createStairsQuestion(nextSteps, question, climbDirections(nextPath)));
        setQuestionAt(performance.now());
        setPhase("playing");
        const levelUp = stairsLevel(nextSteps) > stairsLevel(steps);
        if (nextSteps % 10 === 0 || levelUp) {
          setCheerAt(performance.now());
          playSuccessFanfare();
        }
        if (nextSteps % 10 === 0) onMilestone?.(nextSteps);
      });
      return true;
    }

    setPhase("falling");
    const newBest = steps > best;
    const outcome: StairsResult = {
      steps,
      best: Math.max(best, steps),
      newBest,
      ended: "fell",
      missed: {
        a: question.a,
        b: question.b,
        answer: question.answer,
        picked: side === "left" ? question.left : question.right,
      },
    };
    pendingRef.current = outcome;
    later(HOP_MS, playGentleBoop);
    later(FALL_MS, () => {
      pendingRef.current = null;
      if (newBest) setBest(outcome.best);
      setResult(outcome);
      setPhase("over");
      report(outcome, storageKey);
      later(PANEL_ARM_MS, () => setPanelArmed(true));
    });
    return true;
  }

  // Arrow keys climb too.
  const chooseRef = useRef(choose);
  useLayoutEffect(() => {
    chooseRef.current = choose;
  });
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      // Not while a dialog (the buddy drawer) is open over the game.
      if (document.querySelector('[aria-modal="true"]')) return;
      const side = e.key === "ArrowLeft" ? "left" : e.key === "ArrowRight" ? "right" : null;
      if (!side) return;
      // Only while the game has focus (or nothing does), so the chat box,
      // the buddy drawer and other buttons keep their own arrow keys.
      const el = e.target as Node | null;
      const inGame = !el || el === document.body || sectionRef.current?.contains(el);
      if (!inGame) return;
      if (e.repeat) {
        // Holding a key down must not climb by itself.
        e.preventDefault();
        return;
      }
      if (chooseRef.current(side)) e.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // When the game-over buttons arm, put focus on "Climb again" (unless focus is elsewhere on the page).
  useEffect(() => {
    if (!panelArmed || document.querySelector('[aria-modal="true"]')) return;
    const active = document.activeElement;
    if (!active || active === document.body || sectionRef.current?.contains(active)) {
      againRef.current?.focus({ preventScroll: true });
    }
  }, [panelArmed]);

  const playing = phase === "playing" || phase === "moving" || phase === "falling";
  const showAnswer = (phase === "moving" && move?.correct) || phase === "falling" || phase === "over";

  let stageLabel = `${name} at the bottom of the number stairs`;
  let announcement = "";
  if (question && playing) {
    stageLabel = `${name} on step ${steps}. Left stair ${question.left}, right stair ${question.right}.`;
    announcement =
      phase === "falling"
        ? `Oops! ${question.a} plus ${question.b} is ${question.answer}.`
        : `${question.a} plus ${question.b}. Left ${question.left}, right ${question.right}.`;
  } else if (phase === "over" && result) {
    stageLabel = result.missed ? `${name} fell. The right stair was ${result.missed.answer}.` : `${name} fell.`;
    announcement = `You climbed ${result.steps} ${result.steps === 1 ? "step" : "steps"}.${
      result.newBest ? " New best!" : ""
    }`;
  }

  return (
    <section
      ref={sectionRef}
      tabIndex={-1}
      aria-label="Number Stairs game"
      className={`card p-4 sm:p-6 flex flex-col gap-4 outline-none ${className}`}
    >
      {/* Title row */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        <span className="stage w-9 h-9 sm:w-10 sm:h-10 rounded-[0.8rem] inline-flex items-center justify-center shrink-0">
          <StairsGlyph />
        </span>
        <h2 className="text-[18px] sm:text-[19px] font-black leading-none whitespace-nowrap">Number Stairs</h2>
        {phase !== "ready" && (
          <span
            key={level}
            className="anim-pop h-8 px-3 rounded-full bg-buddy-tint text-[14px] font-extrabold inline-flex items-center whitespace-nowrap max-[400px]:hidden"
          >
            Level {level}
          </span>
        )}
        <div className="ml-auto flex items-center gap-2 shrink-0">
          <span
            title="Your best climb"
            className="h-9 px-2.5 sm:px-3 rounded-full bg-mist text-[15px] font-black inline-flex items-center gap-1.5 tabular-nums whitespace-nowrap"
          >
            <Trophy className="w-[18px] h-[18px] text-sun-edge" aria-hidden="true" />
            <span className="max-sm:sr-only">Best</span> {best}
          </span>
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              aria-label="Close Number Stairs"
              title="Close"
              className="key key-white w-12 h-12 rounded-full"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* The question */}
      <div className="min-h-[100px] sm:min-h-[72px] flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
        {phase === "ready" || !question ? (
          <div className="min-w-0">
            <p className="text-[26px] sm:text-[36px] font-black leading-tight tracking-tight">
              Climb the number stairs!
            </p>
            <p className="mt-1 text-[16px] sm:text-[17px] font-bold text-ink-2">
              Step on the right answer. One wrong step and {name} falls!
            </p>
          </div>
        ) : (
          <>
            <p className="flex items-center gap-x-[0.3em] text-[44px] sm:text-[52px] font-black leading-none tracking-tight tabular-nums">
              <span>{question.a}</span>
              <span className="text-ink-3">+</span>
              <span>{question.b}</span>
              <span className="text-ink-3">=</span>
              <span
                key={showAnswer ? "shown" : "open"}
                className={`inline-flex items-center justify-center min-w-[1.45em] h-[1.45em] px-[0.2em] rounded-[0.32em] ${
                  showAnswer
                    ? phase === "moving"
                      ? "anim-pop bg-buddy text-ink"
                      : "anim-pop bg-mint text-ink"
                    : "text-ink-3 shadow-[inset_0_0_0_3px_var(--color-line)]"
                }`}
              >
                {showAnswer ? question.answer : "?"}
              </span>
            </p>
            <span className="flex items-center gap-2.5">
              <CountFrame count={question.a} token={token} />
              <span className="text-[22px] font-black text-ink-3" aria-hidden="true">
                +
              </span>
              <CountFrame count={question.b} token={token} />
            </span>
          </>
        )}
      </div>

      {/* The stairs */}
      <div className="h-[clamp(250px,40vh,480px)] lg:h-[clamp(320px,50vh,500px)]">
        <StairsStage
          species={species}
          path={path}
          question={question}
          questionAt={questionAt}
          move={move}
          phase={phase}
          cheerAt={cheerAt}
          label={stageLabel}
          onPick={(side) => {
            choose(side);
          }}
        />
      </div>

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      {/* Controls: start, the two stairs, or the result */}
      <div className="min-h-[84px] flex flex-col justify-center">
        {phase === "ready" && (
          <div className="flex flex-col sm:flex-row items-center gap-x-4 gap-y-2">
            <button type="button" onClick={start} className="key key-buddy h-16 w-full sm:w-auto px-8 text-[20px]">
              <Play className="w-6 h-6 fill-current" />
              Start climbing
            </button>
            <p className="text-[15px] font-bold text-ink-2">
              Tap a stair<span className="hidden [@media(hover:hover)_and_(pointer:fine)]:inline">, or use the arrow keys</span>.
            </p>
          </div>
        )}

        {playing && question && (
          <div className="grid grid-cols-2 gap-3">
            {(["left", "right"] as const).map((side) => {
              const value = side === "left" ? question.left : question.right;
              const chosen = move?.side === side;
              const wrong = chosen && move !== null && !move.correct;
              const reveal = phase === "falling" && question.correctSide === side;
              return (
                <button
                  key={side}
                  type="button"
                  aria-disabled={phase !== "playing"}
                  aria-label={`${side === "left" ? "Left" : "Right"} stair: ${value}`}
                  onClick={() => choose(side)}
                  style={reveal ? MINT_KEY : undefined}
                  className={`key h-[4.5rem] sm:h-20 text-[34px] sm:text-[40px] font-black tabular-nums ${
                    wrong ? "key-wrong anim-shake" : side === "left" ? "key-sky-soft" : "key-coral-soft"
                  }`}
                >
                  {side === "left" && <ArrowLeft className="w-7 h-7" strokeWidth={3} aria-hidden="true" />}
                  {value}
                  {side === "right" && <ArrowRight className="w-7 h-7" strokeWidth={3} aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        )}

        {phase === "over" && result && (
          <div className="anim-rise flex flex-wrap items-center gap-x-4 gap-y-3">
            <div className="min-w-0 flex-1 basis-56">
              <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[21px] font-black leading-tight">
                {result.steps === 0
                  ? "Oops! Let's try again."
                  : `You climbed ${result.steps} ${result.steps === 1 ? "step" : "steps"}!`}
                {result.newBest && (
                  <span className="anim-pop h-7 px-2.5 rounded-full bg-sun text-[14px] font-extrabold inline-flex items-center">
                    New best!
                  </span>
                )}
              </p>
              {result.missed && (
                <p className="mt-1 text-[16px] font-bold text-ink-2">
                  {result.missed.picked} was a wobbly stair. {result.missed.a} + {result.missed.b} ={" "}
                  {result.missed.answer}.
                </p>
              )}
            </div>
            <div className="w-full sm:w-auto grid grid-cols-2 sm:flex gap-2.5">
              <button
                ref={againRef}
                type="button"
                aria-disabled={!panelArmed}
                onClick={() => panelArmed && start()}
                className="key key-buddy h-14 px-4 sm:px-5 text-[17px] sm:text-[18px] whitespace-nowrap"
              >
                <RotateCcw className="w-5 h-5" strokeWidth={3} />
                Climb again
              </button>
              {onExit && (
                <button
                  type="button"
                  aria-disabled={!panelArmed}
                  onClick={() => panelArmed && onExit()}
                  className="key key-white h-14 px-3 sm:px-5 text-[15px] sm:text-[16px] whitespace-nowrap"
                >
                  Back to the board
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
