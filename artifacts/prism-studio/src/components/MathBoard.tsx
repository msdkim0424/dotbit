import React, { useMemo, useState } from "react";
import { Camera, RefreshCw, Sparkles, Star, CheckCircle2, Loader2 } from "lucide-react";
import type { MathTopic, TokenKey } from "../lib/supabase";
import { PixelToken } from "./DotBitCreature";
import { playGentleBoop, playSuccessFanfare, playTapSound } from "../lib/sfx";

export interface MathPuzzle {
  topic: MathTopic;
  leftCount: number;
  rightCount: number;
  operator: "+" | "-" | "count" | "compare";
  answer: number | "left" | "right" | "same";
  promptText: string;
}

export function createPuzzle(topic: MathTopic, difficulty = 1): MathPuzzle {
  const maxVal = difficulty > 1 ? 6 : 5;
  if (topic === "counting") {
    const count = Math.floor(Math.random() * 8) + 2; // 2..9
    return {
      topic,
      leftCount: count,
      rightCount: 0,
      operator: "count",
      answer: count,
      promptText: "Tap each dot to count! How many do you see?",
    };
  }
  if (topic === "addition") {
    const a = Math.floor(Math.random() * maxVal) + 1;
    const b = Math.floor(Math.random() * Math.min(maxVal, 10 - a)) + 1;
    return {
      topic,
      leftCount: a,
      rightCount: b,
      operator: "+",
      answer: a + b,
      promptText: `Count both groups together: ${a} + ${b} = ?`,
    };
  }
  if (topic === "subtraction") {
    const total = Math.floor(Math.random() * 5) + 4; // 4..8
    const take = Math.floor(Math.random() * (total - 1)) + 1;
    return {
      topic,
      leftCount: total,
      rightCount: take,
      operator: "-",
      answer: total - take,
      promptText: `Tap ${take} dots to take away: ${total} - ${take} = ?`,
    };
  }
  // compare
  const left = Math.floor(Math.random() * 7) + 2;
  const right = Math.floor(Math.random() * 7) + 2;
  const answer = left > right ? "left" : right > left ? "right" : "same";
  return {
    topic: "compare",
    leftCount: left,
    rightCount: right,
    operator: "compare",
    answer,
    promptText: "Which dot tower has MORE?",
  };
}

interface MathBoardProps {
  puzzle: MathPuzzle;
  token: TokenKey;
  starsEarned: number;
  savingSnapshot: boolean;
  onSolved: (puzzle: MathPuzzle) => void;
  onWrongAttempt: (puzzle: MathPuzzle, guess: string) => void;
  onNewPuzzle: () => void;
  onSaveBoardSvg: (svgMarkup: string, title: string) => Promise<void>;
}

export function MathBoard({
  puzzle,
  token,
  starsEarned,
  savingSnapshot,
  onSolved,
  onWrongAttempt,
  onNewPuzzle,
  onSaveBoardSvg,
}: MathBoardProps) {
  const [tappedIndices, setTappedIndices] = useState<number[]>([]);
  const [status, setStatus] = useState<"playing" | "correct" | "try_again">("playing");
  const [lastGuess, setLastGuess] = useState<string | null>(null);

  // Reset board interactions whenever puzzle changes
  const puzzleKey = `${puzzle.topic}-${puzzle.leftCount}-${puzzle.rightCount}-${puzzle.operator}`;
  const [trackedKey, setTrackedKey] = useState(puzzleKey);
  if (trackedKey !== puzzleKey) {
    setTrackedKey(puzzleKey);
    setTappedIndices([]);
    setStatus("playing");
    setLastGuess(null);
  }

  function handleTokenTap(idx: number) {
    setTappedIndices((prev) => {
      if (prev.includes(idx)) {
        playTapSound(0);
        return prev.filter((i) => i !== idx);
      }
      playTapSound(prev.length);
      return [...prev, idx];
    });
  }

  function handleAnswer(choice: number | "left" | "right" | "same") {
    if (status === "correct") return;
    setLastGuess(String(choice));
    if (choice === puzzle.answer) {
      setStatus("correct");
      playSuccessFanfare();
      onSolved(puzzle);
    } else {
      setStatus("try_again");
      playGentleBoop();
      onWrongAttempt(puzzle, String(choice));
    }
  }

  const equationLabel = useMemo(() => {
    if (puzzle.operator === "count") return `COUNT THE DOTS`;
    if (puzzle.operator === "+") return `${puzzle.leftCount}  +  ${puzzle.rightCount}  =  ${status === "correct" ? puzzle.answer : "?"}`;
    if (puzzle.operator === "-") return `${puzzle.leftCount}  -  ${puzzle.rightCount}  =  ${status === "correct" ? puzzle.answer : "?"}`;
    return `LEFT (${puzzle.leftCount})  vs  RIGHT (${puzzle.rightCount})`;
  }, [puzzle, status]);

  async function handleSaveSnapshot() {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" width="640" height="360">
      <rect width="640" height="360" fill="#F6F1E1"/>
      <rect x="18" y="18" width="604" height="324" rx="22" fill="#FFFDF7" stroke="#18181B" stroke-width="4"/>
      <rect x="40" y="38" width="560" height="58" rx="14" fill="#14221B" stroke="#18181B" stroke-width="3"/>
      <text x="320" y="75" font-family="monospace" font-size="24" font-weight="700" fill="#2EE59D" text-anchor="middle">DOTBIT BOARD · ${equationLabel}</text>
      <text x="320" y="175" font-family="system-ui, sans-serif" font-size="28" font-weight="700" fill="#18181B" text-anchor="middle">${puzzle.promptText}</text>
      <text x="320" y="235" font-family="monospace" font-size="20" font-weight="700" fill="#10B981" text-anchor="middle">STATUS: ${status === "correct" ? "SOLVED!" : "IN PROGRESS"} · STARS: ${starsEarned}</text>
      <text x="320" y="295" font-family="monospace" font-size="14" fill="#64748B" text-anchor="middle">SAVED TO PRIVATE SUPABASE STORAGE WITH RLS</text>
    </svg>`;
    await onSaveBoardSvg(svg, `${puzzle.topic.toUpperCase()} · ${equationLabel}`);
  }

  return (
    <div className="pixel-card rounded-3xl p-5 sm:p-6 space-y-5">
      {/* Retro LCD Equation Banner */}
      <div className="lcd-screen rounded-2xl border-2 border-[#18181B] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-pixel text-[11px] text-[#2EE59D] tracking-wider">
            DOT MATH BOARD · {puzzle.topic.toUpperCase()}
          </div>
          <div className="font-pixel text-xl sm:text-2xl text-white mt-1">
            {equationLabel}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={savingSnapshot}
            onClick={handleSaveSnapshot}
            title="Save this board to private Supabase Storage"
            className="px-3 py-2 rounded-xl bg-[#FFD166] hover:bg-[#FACC15] text-[#18181B] font-pixel text-[11px] pixel-btn inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {savingSnapshot ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
            SAVE
          </button>
          <button
            type="button"
            onClick={onNewPuzzle}
            className="px-3 py-2 rounded-xl bg-[#2EE59D] hover:bg-[#22D68F] text-[#18181B] font-pixel text-[11px] pixel-btn inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            NEW
          </button>
        </div>
      </div>

      {/* Friendly Kid Prompt */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <p className="text-lg sm:text-xl font-bold text-[#18181B]">
          {puzzle.promptText}
        </p>
        {tappedIndices.length > 0 && (
          <span className="px-3 py-1 rounded-full bg-[#2EE59D] border-2 border-[#18181B] font-pixel text-xs">
            {puzzle.operator === "-" ? `POPPED: ${tappedIndices.length}` : `COUNTED: ${tappedIndices.length}`}
          </span>
        )}
      </div>

      {/* Interactive Dot Matrix Canvas */}
      <div className="rounded-2xl dot-paper border-2 border-[#18181B] p-5 sm:p-6 min-h-[210px] flex items-center justify-center">
        {puzzle.operator === "count" && (
          <div className="flex flex-wrap justify-center gap-4 max-w-lg">
            {Array.from({ length: puzzle.leftCount }, (_, idx) => {
              const order = tappedIndices.indexOf(idx);
              const counted = order !== -1;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleTokenTap(idx)}
                  className={`relative p-3 rounded-2xl border-2 border-[#18181B] transition cursor-pointer ${
                    counted
                      ? "bg-[#DCFCE7] shadow-[3px_3px_0_#18181B] -translate-y-1"
                      : "bg-white shadow-[3px_3px_0_#18181B] hover:bg-[#FFF9DB]"
                  }`}
                >
                  <PixelToken token={token} size={52} />
                  {counted && (
                    <span className="absolute -top-2.5 -right-2.5 w-7 h-7 rounded-full bg-[#2EE59D] border-2 border-[#18181B] font-pixel text-xs flex items-center justify-center">
                      {order + 1}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {puzzle.operator === "+" && (
          <div className="flex flex-col sm:flex-row items-center justify-center gap-5 w-full">
            <div className="flex-1 rounded-2xl bg-[#FFFDF7] border-2 border-[#18181B] p-4 shadow-[3px_3px_0_#18181B]">
              <div className="font-pixel text-[11px] text-slate-600 mb-3 text-center">
                GROUP 1 ({puzzle.leftCount})
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                {Array.from({ length: puzzle.leftCount }, (_, idx) => {
                  const order = tappedIndices.indexOf(idx);
                  const counted = order !== -1;
                  return (
                    <button
                      key={`l-${idx}`}
                      type="button"
                      onClick={() => handleTokenTap(idx)}
                      className={`relative p-2.5 rounded-xl border-2 border-[#18181B] cursor-pointer transition ${
                        counted ? "bg-[#DCFCE7] -translate-y-1" : "bg-white hover:bg-[#FFF9DB]"
                      }`}
                    >
                      <PixelToken token={token} size={44} />
                      {counted && (
                        <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#2EE59D] border-2 border-[#18181B] font-pixel text-[10px] flex items-center justify-center">
                          {order + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="w-12 h-12 rounded-2xl bg-[#FFD166] border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] font-pixel text-2xl flex items-center justify-center shrink-0">
              +
            </div>

            <div className="flex-1 rounded-2xl bg-[#FFFDF7] border-2 border-[#18181B] p-4 shadow-[3px_3px_0_#18181B]">
              <div className="font-pixel text-[11px] text-slate-600 mb-3 text-center">
                GROUP 2 ({puzzle.rightCount})
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                {Array.from({ length: puzzle.rightCount }, (_, idx) => {
                  const globalIdx = 100 + idx;
                  const order = tappedIndices.indexOf(globalIdx);
                  const counted = order !== -1;
                  return (
                    <button
                      key={`r-${idx}`}
                      type="button"
                      onClick={() => handleTokenTap(globalIdx)}
                      className={`relative p-2.5 rounded-xl border-2 border-[#18181B] cursor-pointer transition ${
                        counted ? "bg-[#DBEAFE] -translate-y-1" : "bg-white hover:bg-[#FFF9DB]"
                      }`}
                    >
                      <PixelToken token={token} size={44} />
                      {counted && (
                        <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#4D96FF] text-white border-2 border-[#18181B] font-pixel text-[10px] flex items-center justify-center">
                          {order + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {puzzle.operator === "-" && (
          <div className="flex flex-wrap justify-center gap-4 max-w-lg">
            {Array.from({ length: puzzle.leftCount }, (_, idx) => {
              const popped = tappedIndices.includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleTokenTap(idx)}
                  className={`relative p-3 rounded-2xl border-2 transition cursor-pointer ${
                    popped
                      ? "bg-[#FFE4E6]/60 border-dashed border-[#FF6B6B] scale-95"
                      : "bg-white border-[#18181B] shadow-[3px_3px_0_#18181B] hover:bg-[#FFF9DB]"
                  }`}
                >
                  <PixelToken token={token} size={50} dimmed={popped} />
                  {popped && (
                    <span className="absolute inset-0 flex items-center justify-center font-pixel text-xl text-[#FF6B6B]">
                      X
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {puzzle.operator === "compare" && (
          <div className="grid grid-cols-2 gap-6 w-full max-w-lg">
            <div className="rounded-2xl bg-white border-2 border-[#18181B] p-4 shadow-[3px_3px_0_#18181B] flex flex-col items-center">
              <div className="font-pixel text-xs text-[#4D96FF] mb-3">LEFT TOWER</div>
              <div className="flex flex-wrap justify-center gap-2">
                {Array.from({ length: puzzle.leftCount }, (_, idx) => (
                  <PixelToken key={idx} token={token} size={36} />
                ))}
              </div>
            </div>
            <div className="rounded-2xl bg-white border-2 border-[#18181B] p-4 shadow-[3px_3px_0_#18181B] flex flex-col items-center">
              <div className="font-pixel text-xs text-[#FF6B6B] mb-3">RIGHT TOWER</div>
              <div className="flex flex-wrap justify-center gap-2">
                {Array.from({ length: puzzle.rightCount }, (_, idx) => (
                  <PixelToken key={idx} token={token} size={36} />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Feedback Banner */}
      {status === "correct" && (
        <div className="rounded-2xl bg-[#2EE59D] border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-6 h-6 text-[#18181B]" />
            <span className="font-bold text-lg text-[#18181B]">
              Woohoo! You got it right! +1 Star earned!
            </span>
          </div>
          <button
            type="button"
            onClick={onNewPuzzle}
            className="px-4 py-2 rounded-xl bg-[#FFD166] font-pixel text-xs text-[#18181B] pixel-btn inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            NEXT PUZZLE
          </button>
        </div>
      )}

      {status === "try_again" && (
        <div className="rounded-2xl bg-[#FFF3C4] border-2 border-[#18181B] px-4 py-3 text-base font-semibold text-[#18181B]">
          Nice try ({lastGuess})! Tap each dot slowly to count again, or ask your buddy for a hint!
        </div>
      )}

      {/* Chunky Kid-Friendly Answer Controls */}
      {puzzle.operator === "compare" ? (
        <div className="grid grid-cols-3 gap-3">
          {[
            { val: "left" as const, label: "LEFT IS MORE", bg: "bg-[#DBEAFE] hover:bg-[#BFDBFE]" },
            { val: "same" as const, label: "SAME!", bg: "bg-[#FEF3C7] hover:bg-[#FDE68A]" },
            { val: "right" as const, label: "RIGHT IS MORE", bg: "bg-[#FFE4E6] hover:bg-[#FECDD3]" },
          ].map((btn) => (
            <button
              key={btn.val}
              type="button"
              onClick={() => handleAnswer(btn.val)}
              className={`py-4 rounded-2xl font-pixel text-xs sm:text-sm text-[#18181B] pixel-btn cursor-pointer ${btn.bg}`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      ) : (
        <div>
          <div className="flex items-center justify-between mb-2.5">
            <span className="font-pixel text-[11px] text-slate-600">TAP YOUR ANSWER</span>
            <span className="inline-flex items-center gap-1 font-pixel text-xs text-amber-700">
              <Star className="w-3.5 h-3.5 fill-[#FFD166] text-[#18181B]" />
              {starsEarned} STARS
            </span>
          </div>
          <div className="grid grid-cols-6 sm:grid-cols-11 gap-2">
            {Array.from({ length: 11 }, (_, n) => {
              const isCorrectChoice = status === "correct" && puzzle.answer === n;
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => handleAnswer(n)}
                  className={`py-3 rounded-xl font-pixel text-base pixel-btn cursor-pointer ${
                    isCorrectChoice
                      ? "bg-[#2EE59D] text-[#18181B]"
                      : "bg-white hover:bg-[#FFD166] text-[#18181B]"
                  }`}
                >
                  {n}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
