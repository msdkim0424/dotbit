// Pieces the number tasks share: the number keys, a countable thing, a ten frame and the cup.
import React, { useMemo, useRef, useState } from "react";
import type { TokenKey } from "../../lib/supabase";
import { PixelToken } from "../../components/DotBitCreature";
import { canAnswer, type Phase } from "./shared";

export const TOKENS: TokenKey[] = ["apple", "star", "dino", "rocket"];
export const tokenFor = (seed: number): TokenKey => TOKENS[Math.abs(seed) % TOKENS.length];

/** Bigger things to touch on a tall screen (iPad portrait). */
export function useBig(): boolean {
  return useMemo(() => window.matchMedia("(min-width: 700px) and (min-height: 800px)").matches, []);
}

/** Milliseconds since the question was (re)asked. Call reset() when the phase starts a new try. */
export function useClock() {
  const since = useRef(Date.now());
  return { ms: () => Date.now() - since.current, reset: () => (since.current = Date.now()) };
}

/** Number keys 1 to 10, or 1 to 20 in two rows of ten on wide screens. A wrong key shakes. */
export function Keypad({ max, phase, onPick }: { max: number; phase: Phase; onPick: (n: number) => boolean }) {
  const [wrong, setWrong] = useState<number | null>(null);
  return (
    <div className={`grid gap-2 sm:gap-2.5 pb-1 ${max > 10 ? "grid-cols-5 md:grid-cols-10" : "grid-cols-5"}`}>
      {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
        <button key={n} type="button" data-answer={n} disabled={!canAnswer(phase)}
          onClick={() => {
            if (!canAnswer(phase)) return;
            if (!onPick(n)) {
              setWrong(n);
              setTimeout(() => setWrong(null), 700);
            }
          }}
          className={`key ${max > 10 ? "h-[clamp(2.9rem,7dvh,4rem)] text-[24px] sm:text-[28px]" : "session-key text-[30px]"} font-black tabular-nums ${wrong === n ? "key-wrong anim-shake" : "key-white"}`}>
          {n}
        </button>
      ))}
    </div>
  );
}

/** One countable thing. `badge` shows a number on it while the buddy counts. */
export function Counter({
  token, size, on, gone, badge, shake, label, onTap, data,
}: {
  token: TokenKey;
  size: number;
  on: boolean;
  gone?: boolean;
  badge?: number | null;
  shake?: boolean;
  label?: string;
  onTap?: () => void;
  data?: string;
}) {
  return (
    <button type="button" data-thing={data} aria-pressed={on} aria-label={label ?? (on ? "Counted" : "Touch to count")}
      onClick={onTap} tabIndex={onTap ? 0 : -1}
      className={`key counter session-counter ${on ? "counter-on" : ""} ${gone ? "counter-gone" : ""} ${shake ? "anim-shake" : ""}`}>
      <PixelToken token={token} size={size} dimmed={gone} />
      {badge != null && (
        <span className="anim-pop absolute -top-2 -right-2 w-8 h-8 rounded-full bg-ink text-white text-[17px] font-black flex items-center justify-center">
          {badge}
        </span>
      )}
    </button>
  );
}

/**
 * A five or ten frame: one row of five, or two rows of five. `cell(i)` draws what sits in square i.
 * Ten frames are how children learn to see 7 as "5 and 2" and 10 as one full thing.
 */
export function Frame({ size, cell, glow, label }: { size: 5 | 10; cell: (i: number) => React.ReactNode; glow?: boolean; label: string }) {
  return (
    <div role="group" aria-label={label}
      className="grid grid-cols-5 gap-1.5 sm:gap-2 p-2 sm:p-2.5 w-full max-w-[24rem] rounded-[1.25rem] bg-white shadow-[inset_0_0_0_2.5px_var(--color-key-edge)]"
      style={glow ? { boxShadow: "inset 0 0 0 3.5px var(--buddy)" } : undefined}>
      {Array.from({ length: size }, (_, i) => (
        <div key={i} className="aspect-square w-full flex items-center justify-center rounded-[0.9rem] bg-mist">
          {cell(i)}
        </div>
      ))}
    </div>
  );
}

/** The upturned cup with a number on it: the things are under there, out of sight. */
export function Cup({ n, label }: { n: number; label: string }) {
  return (
    <div className="session-cup stage" role="img" aria-label={label}>
      <span className="text-white text-[56px] sm:text-[80px] font-black leading-none">{n}</span>
    </div>
  );
}

/** A plain dot, for counting games without pictures. */
export function Dot({ size, lit = true, badge }: { size: number; lit?: boolean; badge?: number | null }) {
  return (
    <span className="relative inline-block rounded-full" aria-hidden="true"
      style={{ width: size, height: size, background: lit ? "var(--buddy)" : "transparent", boxShadow: lit ? "inset 0 -4px 0 var(--buddy-edge)" : "none" }}>
      {badge != null && (
        <span className="anim-pop absolute -top-2 -right-2 w-7 h-7 rounded-full bg-ink text-white text-[15px] font-black flex items-center justify-center">
          {badge}
        </span>
      )}
    </span>
  );
}
