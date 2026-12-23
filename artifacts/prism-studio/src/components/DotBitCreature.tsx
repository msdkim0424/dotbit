import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { BuddyMood, SpeciesKey, TokenKey } from "../lib/supabase";

/*
  Buddy sprites are 13 x 11 dot grids.
    1 = body dot (lit in the buddy colour)
    2 = eye (an unlit dot; lights up for a moment when blinking)
    3 = mouth (unlit; flashes white while talking)
    4 = accent (cheeks, antenna, spikes, muzzle) in a lighter tint
    5 = sparkle in the eye (white; closes with the eye when blinking)
*/
export const SPRITE_COLS = 13;
export const SPRITE_ROWS = 11;

export const SPECIES_META: Record<
  SpeciesKey,
  { label: string; color: string; glow: string; tagline: string; grid: string[] }
> = {
  pip: {
    label: "Pip",
    color: "#2AD69B",
    glow: "#B4F7DC",
    tagline: "Gentle slime bot",
    grid: [
      "......4......",
      "......1......",
      "...1111111...",
      "..111111111..",
      ".11521115211.",
      ".11221112211.",
      ".11111111111.",
      ".14131113141.",
      ".11113331111.",
      "..111111111..",
      "..11.....11..",
    ],
  },
  mochi: {
    label: "Mochi",
    color: "#FF7A6B",
    glow: "#FFD0C9",
    tagline: "Playful cat",
    grid: [
      ".1.........1.",
      ".11.......11.",
      ".11111111111.",
      ".11111111111.",
      ".11521115211.",
      ".11221112211.",
      ".11111411111.",
      ".14113131141.",
      "..111111111..",
      "..111111111..",
      "..11.....11..",
    ],
  },
  bibo: {
    label: "Bibo",
    color: "#5AA2FF",
    glow: "#C6DDFF",
    tagline: "Curious dino",
    grid: [
      "....4.4.4....",
      "...1111111...",
      "..111111111..",
      ".11521115211.",
      ".11221112211.",
      ".11111111111.",
      ".11311111311.",
      "..113333311.4",
      "..11111111111",
      "..111111111..",
      "..11.....11..",
    ],
  },
  lumi: {
    label: "Lumi",
    color: "#FFC533",
    glow: "#FFEDB3",
    tagline: "Cheerful star fox",
    grid: [
      ".1.........1.",
      ".11.......11.",
      ".111.....111.",
      ".11111111111.",
      ".11521115211.",
      ".11221112211.",
      "..111444111..",
      "..114434411..",
      "...1144411...",
      "....11111....",
      "...11...11...",
    ],
  },
};

const CONFETTI = ["#FFC533", "#FF7A6B", "#5AA2FF", "#2AD69B", "#FFFFFF"];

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

/** A slow frame counter. Dot-matrix animation moves in whole steps, like a virtual pet. */
function useFrame(ms = 240): number {
  const reduced = usePrefersReducedMotion();
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => setFrame((f) => f + 1), ms);
    return () => clearInterval(id);
  }, [ms, reduced]);
  return frame;
}

interface LitDot {
  c: number;
  r: number;
  fill: string;
}

function spriteDots(species: SpeciesKey, mood: BuddyMood, frame: number): LitDot[] {
  const meta = SPECIES_META[species] || SPECIES_META.pip;
  const blink = frame % 14 === 13;
  const mouthOpen = (mood === "speaking" || mood === "celebrating") && frame % 2 === 0;
  const dots: LitDot[] = [];
  meta.grid.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === "1") dots.push({ c, r, fill: meta.color });
      else if (ch === "2" && blink) dots.push({ c, r, fill: meta.color });
      else if (ch === "3" && mouthOpen) dots.push({ c, r, fill: "#FFFFFF" });
      else if (ch === "4") dots.push({ c, r, fill: meta.glow });
      else if (ch === "5") dots.push({ c, r, fill: blink ? meta.color : "#FFFFFF" });
    }
  });
  return dots;
}

interface DotBitCreatureProps {
  species: SpeciesKey;
  mood?: BuddyMood;
  size?: number;
}

/** The bare buddy sprite. Meant to sit on a dark tile (see BuddyAvatar). */
export function DotBitCreature({ species, mood = "idle", size = 128 }: DotBitCreatureProps) {
  const frame = useFrame();
  const meta = SPECIES_META[species] || SPECIES_META.pip;
  const dots = spriteDots(species, mood, frame);
  return (
    <svg
      width={size}
      height={Math.round((size * SPRITE_ROWS) / SPRITE_COLS)}
      viewBox={`0 0 ${SPRITE_COLS * 10} ${SPRITE_ROWS * 10}`}
      role="img"
      aria-label={meta.label}
    >
      {dots.map((d) => (
        <circle key={`${d.c}-${d.r}`} cx={d.c * 10 + 5} cy={d.r * 10 + 5} r={4} fill={d.fill} />
      ))}
    </svg>
  );
}

/** Small buddy portrait on a dark rounded tile. */
export function BuddyAvatar({
  species,
  mood = "idle",
  size = 44,
  className = "",
}: {
  species: SpeciesKey;
  mood?: BuddyMood;
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={`stage inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: size, height: size, borderRadius: size * 0.3 }}
    >
      <DotBitCreature species={species} mood={mood} size={Math.round(size * 0.74)} />
    </span>
  );
}

function pseudoRandom(seed: number): number {
  const x = Math.sin(seed * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

interface BuddyStageProps {
  cast: { species: SpeciesKey; mood?: BuddyMood }[];
  /** Width of the matrix in dots. Each buddy needs 13. */
  cols?: number;
  rows?: number;
  /**
   * Tallest the stage may get, in px. On a wide container the matrix gains
   * columns of dots instead of scaling the dots (and the buddy) up.
   */
  maxHeight?: number;
  className?: string;
  label?: string;
}

/**
 * The dot-matrix display the buddy lives on. Unlit dots stay faintly visible,
 * and each mood is drawn in dots around the buddy: sound bars while listening,
 * a thought trail while thinking, sound waves while talking, falling confetti
 * when celebrating.
 */
export function BuddyStage({
  cast,
  cols: minCols = 27,
  rows = 13,
  maxHeight,
  className = "",
  label,
}: BuddyStageProps) {
  const frame = useFrame();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!maxHeight || !el) return;
    setWidth(el.getBoundingClientRect().width);
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, [maxHeight]);

  let cols = minCols;
  let cappedHeight: number | undefined;
  if (maxHeight && width > 0 && (width * rows) / minCols > maxHeight) {
    cappedHeight = maxHeight;
    cols = Math.max(minCols, Math.ceil(width / (maxHeight / rows)));
  }
  const lit = new Map<string, LitDot>();
  const put = (c: number, r: number, fill: string) => {
    if (c < 0 || c >= cols || r < 0 || r >= rows) return;
    lit.set(`${c},${r}`, { c, r, fill });
  };

  const solo = cast.length === 1;
  const boxes: { from: number; to: number }[] = [];

  cast.forEach((member, i) => {
    const mood = member.mood || "idle";
    const meta = SPECIES_META[member.species] || SPECIES_META.pip;
    const f = frame + i * 5;
    const ox = Math.round(((i + 0.5) * cols) / cast.length - SPRITE_COLS / 2);
    boxes.push({ from: ox, to: ox + SPRITE_COLS - 1 });

    let hop = 0;
    if (mood === "celebrating") hop = f % 2 === 0 ? -1 : 0;
    else if (mood === "idle") hop = f % 12 >= 10 ? -1 : 0;
    const oy = 1 + hop;

    spriteDots(member.species, mood, f).forEach((d) => put(ox + d.c, oy + d.r, d.fill));

    if (!solo) return;

    if (mood === "listening") {
      [2, 4, 6].forEach((d, k) => {
        const h = 1 + Math.floor(Math.abs(Math.sin(f * 0.9 + k * 1.7)) * 4.99);
        const top = 6 - Math.floor(h / 2);
        for (let j = 0; j < h; j++) {
          put(ox - 1 - d, top + j, meta.glow);
          put(ox + SPRITE_COLS + d, top + j, meta.glow);
        }
      });
    }

    if (mood === "thinking") {
      const step = f % 4;
      if (step >= 1) put(ox + SPRITE_COLS, 4, "#FFFFFF");
      if (step >= 2) put(ox + SPRITE_COLS + 2, 3, "#FFFFFF");
      if (step >= 3) {
        put(ox + SPRITE_COLS + 4, 1, "#FFFFFF");
        put(ox + SPRITE_COLS + 5, 1, "#FFFFFF");
        put(ox + SPRITE_COLS + 4, 2, "#FFFFFF");
        put(ox + SPRITE_COLS + 5, 2, "#FFFFFF");
      }
    }

    if (mood === "speaking") {
      [8, 9].forEach((r) => {
        put(ox - 2, r, meta.glow);
        put(ox + SPRITE_COLS + 1, r, meta.glow);
      });
      if (f % 2 === 1) {
        [7, 8, 9, 10].forEach((r) => {
          put(ox - 4, r, meta.glow);
          put(ox + SPRITE_COLS + 3, r, meta.glow);
        });
      }
    }
  });

  if (cast.some((m) => m.mood === "celebrating")) {
    for (let k = 0; k < 30; k++) {
      const c = Math.floor(pseudoRandom(k + 1) * cols);
      const r = (Math.floor(pseudoRandom(k + 31) * rows) + frame) % rows;
      const insideBuddy = boxes.some((b) => c >= b.from && c <= b.to);
      if (!insideBuddy) put(c, r, CONFETTI[k % CONFETTI.length]);
    }
  }

  const svg = (
    <svg
      viewBox={`0 0 ${cols * 10} ${rows * 10}`}
      className={maxHeight ? "block w-full" : className}
      style={maxHeight ? { height: cappedHeight ?? "auto" } : undefined}
      preserveAspectRatio={cappedHeight ? "xMidYMid slice" : undefined}
      role="img"
      aria-label={label || cast.map((m) => SPECIES_META[m.species]?.label).join(", ")}
    >
      <defs>
        <pattern id={`off-${uid}`} width="10" height="10" patternUnits="userSpaceOnUse">
          <circle cx="5" cy="5" r="3.3" fill="#FFFFFF" fillOpacity="0.07" />
        </pattern>
        <filter id={`glow-${uid}`} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="2.6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <rect width={cols * 10} height={rows * 10} fill={`url(#off-${uid})`} />
      <g filter={`url(#glow-${uid})`}>
        {[...lit.values()].map((d) => (
          <circle key={`${d.c},${d.r}`} cx={d.c * 10 + 5} cy={d.r * 10 + 5} r={3.9} fill={d.fill} />
        ))}
      </g>
    </svg>
  );

  if (!maxHeight) return svg;
  return (
    <div ref={wrapRef} className={className}>
      {svg}
    </div>
  );
}

const TOKEN_GRIDS: Record<TokenKey, { color: string; accent: string; label: string; grid: string[] }> = {
  apple: {
    color: "#FF7A6B",
    accent: "#2AD69B",
    label: "Apples",
    grid: [
      "...22...",
      "....2...",
      ".111111.",
      "11111111",
      "11111111",
      "11111111",
      ".111111.",
      "..1111..",
    ],
  },
  star: {
    color: "#FFC533",
    accent: "#DD9C00",
    label: "Stars",
    grid: [
      "...11...",
      "...11...",
      "11111111",
      ".111111.",
      "..1111..",
      ".11..11.",
      "11....11",
      "........",
    ],
  },
  dino: {
    color: "#2AD69B",
    accent: "#1F1B45",
    label: "Dinos",
    grid: [
      "...1111.",
      "..112111",
      "..111111",
      ".11111..",
      "111111..",
      ".11111..",
      "..1..1..",
      ".11..11.",
    ],
  },
  rocket: {
    color: "#5AA2FF",
    accent: "#FF7A6B",
    label: "Rockets",
    grid: [
      "...11...",
      "..1111..",
      "..1221..",
      "..1111..",
      ".111111.",
      "11111111",
      "..2..2..",
      "...22...",
    ],
  },
};

export function PixelToken({
  token,
  size = 44,
  dimmed = false,
}: {
  token: TokenKey;
  size?: number;
  dimmed?: boolean;
}) {
  const def = TOKEN_GRIDS[token] || TOKEN_GRIDS.apple;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      aria-hidden="true"
      className={`transition-opacity ${dimmed ? "opacity-25" : ""}`}
    >
      {def.grid.map((row, r) =>
        row.split("").map((ch, c) => {
          if (ch === ".") return null;
          return (
            <circle
              key={`${r}-${c}`}
              cx={c * 10 + 5}
              cy={r * 10 + 5}
              r={4.2}
              fill={ch === "2" ? def.accent : def.color}
            />
          );
        })
      )}
    </svg>
  );
}
