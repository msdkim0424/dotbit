// One real puzzle from the nightly session, run by the same tutor code (engine.ts, lines.ts),
// so a parent can see the buddy notice *how* an answer was reached, not only whether it was right.
import React, { useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import type { BuddyMood } from "../lib/supabase";
import { BuddyAvatar } from "../components/DotBitCreature";
import { diagnoseCount, type Finding, type Tap } from "../session/engine";
import { hintLine, PRAISE } from "../session/lines";

/** What a grown-up would read about each way of answering. */
const NOTICED: Partial<Record<Finding, string>> = {
  "count-all": "Touched each dot once and counted them all. Careful, steady counting.",
  "knew-it": "Answered quickly without touching anything. Seeing a small group at a glance is a real skill.",
  "in-head": "Worked it out without touching the dots. Next time the buddy asks how they knew.",
  "double-count": "Counted one dot twice. The buddy will give more scattered groups to practise touching each once.",
  "skipped-one": "Missed a dot in a scattered group. A very common step, and one the buddy practises.",
  guess: "Answered very fast without counting. The buddy asks for touching and counting next time.",
  "off-by-one": "Landed one away. The buddy counts the next one together, then lets them try.",
};

// A loose scatter that never overlaps: one spot per cell of a 4 x 2 grid, nudged a little.
const SPOTS = [
  [14, 28], [38, 24], [62, 30], [86, 26], [16, 74], [40, 70], [63, 76], [86, 72],
];
const nudge = () => (Math.random() - 0.5) * 6;

function newRound(prev?: number) {
  let n = 4 + Math.floor(Math.random() * 4);
  if (n === prev) n = n === 7 ? 4 : n + 1;
  const spots = [...SPOTS].sort(() => Math.random() - 0.5).slice(0, n).map(([x, y]) => [x + nudge(), y + nudge()]);
  const choices = [n - 1, n, n + 1].sort(() => Math.random() - 0.5);
  return { n, spots, choices, startedAt: Date.now() };
}

export function CountDemo() {
  const [round, setRound] = useState(() => newRound());
  const [taps, setTaps] = useState<Tap[]>([]);
  const [wiggle, setWiggle] = useState<number | null>(null);
  const [result, setResult] = useState<{ ok: boolean; finding: Finding; picked: number } | null>(null);
  const wiggleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const lit = new Set(taps.map((t) => t.index));
  let mood: BuddyMood = "idle";
  let bubble = "How many dots can you see? Touch them to count, or just pick a number.";
  if (result) {
    mood = result.ok ? "celebrating" : "thinking";
    bubble = result.ok
      ? `${result.picked}! ${PRAISE[result.finding]?.[0] ?? "That's right."}`
      : hintLine(result.finding, { kind: "count", skill: "count", n: round.n });
  } else if (taps.length) {
    mood = "listening";
    bubble = "Keep going. Then pick the number.";
  }

  function tap(index: number) {
    if (result?.ok) return;
    if (result) {
      // The buddy asked them to touch and count, so touching a dot starts the next try.
      setResult(null);
      setRound((r) => ({ ...r, startedAt: Date.now() }));
      setTaps([{ group: "a", index }]);
      return;
    }
    if (lit.has(index)) {
      setWiggle(index);
      clearTimeout(wiggleTimer.current);
      wiggleTimer.current = setTimeout(() => setWiggle(null), 420);
    }
    setTaps((t) => [...t, { group: "a", index }]);
  }

  function pick(answer: number) {
    if (result) return;
    const d = diagnoseCount(round.n, taps, answer, Date.now() - round.startedAt);
    setResult({ ok: d.correct, finding: d.finding, picked: answer });
  }

  function again(retry: boolean) {
    setTaps([]);
    setResult(null);
    setRound((r) => (retry ? { ...r, startedAt: Date.now() } : newRound(r.n)));
  }

  return (
    <div className="card p-4 sm:p-6 flex flex-col gap-4">
      <div className="flex items-center gap-3 sm:gap-4">
        <BuddyAvatar species="pip" mood={mood} size={72} />
        <p aria-live="polite" className="flex-1 min-h-[72px] rounded-[1.25rem] bg-mist px-4 py-3 flex items-center text-[17px] sm:text-[19px] font-extrabold leading-snug">
          {bubble}
        </p>
      </div>

      <div className="relative w-full aspect-[16/9] rounded-[1.5rem] bg-mist" role="group" aria-label="Dots to count">
        {round.spots.map(([x, y], index) => {
          const on = lit.has(index);
          return (
            <button
              key={`${round.startedAt}-${index}`}
              type="button"
              aria-pressed={on}
              aria-label={on ? "Counted" : "Touch to count"}
              onClick={() => tap(index)}
              style={{ left: `${x}%`, top: `${y}%` }}
              className={`key counter absolute -translate-x-1/2 -translate-y-1/2 w-[clamp(3rem,9vw,4.25rem)] h-[clamp(3rem,9vw,4.25rem)] rounded-full ${on ? "key-buddy" : ""} ${wiggle === index ? "anim-shake" : ""}`}
            />
          );
        })}
      </div>

      {result ? (
        <div className="flex flex-col gap-3 anim-rise">
          <div className="rounded-[1.25rem] bg-sun-tint px-4 py-3">
            <p className="text-[14px] font-extrabold text-ink-2">What the buddy noticed</p>
            <p className="mt-0.5 text-[17px] font-bold leading-snug">{NOTICED[result.finding] ?? "Tried it. The buddy will bring one like it back later."}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {!result.ok && (
              <button type="button" onClick={() => again(true)} className="key key-white h-14 text-[17px]">
                <RotateCcw className="w-5 h-5" /> Try again
              </button>
            )}
            <button type="button" onClick={() => again(false)} className={`key key-buddy h-14 text-[17px] ${result.ok ? "col-span-2" : ""}`}>
              Another one
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-3" role="group" aria-label="How many?">
          {round.choices.map((c) => (
            <button key={c} type="button" onClick={() => pick(c)} className="key key-white h-16 text-[30px] font-black">
              {c}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
