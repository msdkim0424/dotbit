import React, { useEffect, useState } from "react";
import type { BuddyMood, SpeciesKey, TokenKey } from "../lib/supabase";

export const SPECIES_META: Record<
  SpeciesKey,
  { label: string; color: string; glow: string; tagline: string; grid: string[] }
> = {
  pip: {
    label: "Pip",
    color: "#2EE59D",
    glow: "#A7F3D0",
    tagline: "Gentle Mint Slime Bot",
    grid: [
      "....1111....",
      "..11111111..",
      ".1111111111.",
      ".1121111211.",
      ".1121111211.",
      ".1111111111.",
      ".1113333111.",
      ".1111111111.",
      "..11111111..",
      "..11....11..",
    ],
  },
  mochi: {
    label: "Mochi",
    color: "#FF6B6B",
    glow: "#FECACA",
    tagline: "Playful Pixel Cat",
    grid: [
      ".11......11.",
      ".1111111111.",
      ".1111111111.",
      ".1121111211.",
      ".1121111211.",
      ".1111331111.",
      ".1111111111.",
      "..11111111..",
      "..11....11..",
      "..11....11..",
    ],
  },
  bibo: {
    label: "Bibo",
    color: "#4D96FF",
    glow: "#BFDBFE",
    tagline: "Curious Sky Dino",
    grid: [
      "...111111...",
      "..11111111..",
      "..11211111..",
      "..11111111..",
      ".111111111..",
      ".11111111...",
      ".11111111...",
      "..111111....",
      "..11..11....",
      ".111..111...",
    ],
  },
  lumi: {
    label: "Lumi",
    color: "#FFD166",
    glow: "#FEF08A",
    tagline: "Cheerful Star Fox",
    grid: [
      ".11......11.",
      ".111....111.",
      ".1111111111.",
      ".1121111211.",
      ".1111331111.",
      "..11111111..",
      "..11111111..",
      "...111111...",
      "..11....11..",
      "..11....11..",
    ],
  },
};

interface DotBitCreatureProps {
  species: SpeciesKey;
  mood?: BuddyMood;
  size?: number;
}

export function DotBitCreature({ species, mood = "idle", size = 128 }: DotBitCreatureProps) {
  const [blink, setBlink] = useState(false);
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    const blinkInterval = setInterval(() => {
      setBlink(true);
      setTimeout(() => setBlink(false), 160);
    }, 3200);
    return () => clearInterval(blinkInterval);
  }, []);

  useEffect(() => {
    if (mood === "idle") return;
    const animInterval = setInterval(() => setFrame((f) => (f + 1) % 4), 220);
    return () => clearInterval(animInterval);
  }, [mood]);

  const meta = SPECIES_META[species] || SPECIES_META.pip;
  const rows = meta.grid.length;
  const cols = meta.grid[0].length;
  const cell = 10;
  const pad = 10;
  const width = cols * cell + pad * 2;
  const height = rows * cell + pad * 2;

  return (
    <svg
      width={size}
      height={Math.round((size * height) / width)}
      viewBox={`0 0 ${width} ${height}`}
      className={mood === "celebrating" ? "animate-dot-bounce" : ""}
      aria-label={`${meta.label} dot matrix buddy`}
    >
      {meta.grid.map((row, r) =>
        row.split("").map((ch, c) => {
          if (ch === ".") return null;
          let fill = meta.color;
          if (ch === "2") {
            fill = blink ? meta.color : "#09110D";
          } else if (ch === "3") {
            if (mood === "speaking" || mood === "celebrating") {
              fill = frame % 2 === 0 ? "#FFFDF7" : "#09110D";
            } else {
              fill = "#09110D";
            }
          }
          const radius = ch === "1" ? 3.8 : 3.2;
          return (
            <circle
              key={`${r}-${c}`}
              cx={pad + c * cell + cell / 2}
              cy={pad + r * cell + cell / 2}
              r={radius}
              fill={fill}
            />
          );
        })
      )}

      {/* Celebratory floating pixel stars */}
      {mood === "celebrating" && (
        <>
          <circle cx={14} cy={18 + (frame % 2) * 4} r={3.5} fill="#FFD166" />
          <circle cx={width - 14} cy={16 + ((frame + 1) % 2) * 4} r={3.5} fill="#FFD166" />
          <circle cx={width / 2} cy={8} r={3} fill={meta.glow} />
        </>
      )}

      {/* Listening radar dots */}
      {mood === "listening" && (
        <>
          <circle cx={12} cy={height / 2} r={frame % 2 === 0 ? 4 : 2.5} fill="#2EE59D" />
          <circle cx={width - 12} cy={height / 2} r={frame % 2 === 1 ? 4 : 2.5} fill="#2EE59D" />
        </>
      )}
    </svg>
  );
}

const TOKEN_GRIDS: Record<TokenKey, { color: string; accent: string; label: string; grid: string[] }> = {
  apple: {
    color: "#FF6B6B",
    accent: "#2EE59D",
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
    color: "#FFD166",
    accent: "#F59E0B",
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
    color: "#2EE59D",
    accent: "#0EA5E9",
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
    color: "#4D96FF",
    accent: "#FF6B6B",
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
    <svg width={size} height={size} viewBox="0 0 80 80" className={dimmed ? "opacity-30" : ""}>
      {def.grid.map((row, r) =>
        row.split("").map((ch, c) => {
          if (ch === ".") return null;
          return (
            <circle
              key={`${r}-${c}`}
              cx={c * 10 + 5}
              cy={r * 10 + 5}
              r={4.1}
              fill={ch === "2" ? def.accent : def.color}
            />
          );
        })
      )}
    </svg>
  );
}
