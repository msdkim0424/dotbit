import React, { useState } from "react";
import { ArrowRight, Camera, Loader2, Shuffle, Star } from "lucide-react";
import type { MathTopic, TokenKey } from "../lib/supabase";
import { puzzleKey, type MathPuzzle } from "../lib/mathQuestions";
import { PixelToken } from "./DotBitCreature";
import { playGentleBoop, playSuccessFanfare, playTapSound } from "../lib/sfx";

export type { MathPuzzle } from "../lib/mathQuestions";

const TOPIC_NAMES: Record<MathTopic, string> = {
  counting: "Count",
  addition: "Add",
  subtraction: "Take away",
  compare: "More",
};

/** The puzzle as one plain line, e.g. "2 + 1 = ?". Used for saved board titles. */
export function equationText(puzzle: MathPuzzle, solved = false): string {
  const result = solved ? String(puzzle.answer) : "?";
  if (puzzle.operator === "count") return solved ? `${puzzle.answer} counted` : "How many?";
  if (puzzle.operator === "+") return `${puzzle.leftCount} + ${puzzle.rightCount} = ${result}`;
  if (puzzle.operator === "-") return `${puzzle.leftCount} − ${puzzle.rightCount} = ${result}`;
  return `${puzzle.leftCount} or ${puzzle.rightCount}?`;
}

/** What the child "says" to the buddy after solving a puzzle. */
export function solvedMessage(puzzle: MathPuzzle): string {
  if (puzzle.operator === "count") return `I counted them all. There are ${puzzle.answer}!`;
  if (puzzle.operator === "+") return `I solved ${puzzle.leftCount} + ${puzzle.rightCount} = ${puzzle.answer}!`;
  if (puzzle.operator === "-") return `I solved ${puzzle.leftCount} - ${puzzle.rightCount} = ${puzzle.answer}!`;
  if (puzzle.answer === "same") return "I solved it! Both towers are the same.";
  return `I solved it! The ${puzzle.answer} tower has more.`;
}

/** What the child "says" to the buddy after a wrong guess. */
export function hintRequestMessage(puzzle: MathPuzzle, guess: string): string {
  const ask = "Can you give me a gentle hint?";
  if (puzzle.operator === "count") return `I counted ${guess}. ${ask}`;
  if (puzzle.operator === "+") return `I think ${puzzle.leftCount} + ${puzzle.rightCount} = ${guess}. ${ask}`;
  if (puzzle.operator === "-") return `I think ${puzzle.leftCount} - ${puzzle.rightCount} = ${guess}. ${ask}`;
  if (guess === "same") return `I said the towers are the same. ${ask}`;
  return `I picked the ${guess} tower. ${ask}`;
}

function instructionFor(puzzle: MathPuzzle): string {
  if (puzzle.operator === "count") return "Tap each one to count.";
  if (puzzle.operator === "+") return "Count both groups together.";
  if (puzzle.operator === "-") return `Tap ${puzzle.rightCount} to take away. How many are left?`;
  return "Count both towers. Pick Same if they match.";
}

function buildSnapshotSvg(puzzle: MathPuzzle, solved: boolean, starsEarned: number): string {
  const rightCount = puzzle.operator === "-" ? 0 : puzzle.rightCount;
  const total = puzzle.leftCount + rightCount;
  const step = 32;
  const groupGap = rightCount > 0 ? 24 : 0;
  const width = total * step + groupGap;
  let x = 320 - width / 2 + step / 2;
  let circles = "";
  for (let i = 0; i < puzzle.leftCount; i++) {
    const taken = puzzle.operator === "-" && i >= puzzle.leftCount - puzzle.rightCount;
    circles += `<circle cx="${x}" cy="222" r="12" fill="${taken ? "#FFE6E1" : "#2AD69B"}"/>`;
    x += step;
  }
  if (puzzle.operator !== "-") {
    x += groupGap;
    for (let i = 0; i < puzzle.rightCount; i++) {
      circles += `<circle cx="${x}" cy="222" r="12" fill="#5AA2FF"/>`;
      x += step;
    }
  }
  const font = "ui-rounded, 'Arial Rounded MT Bold', 'Helvetica Neue', Arial, sans-serif";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" width="640" height="360">
  <rect width="640" height="360" fill="#EBF7F1"/>
  <rect x="24" y="24" width="592" height="312" rx="32" fill="#FFFFFF"/>
  <circle cx="60" cy="62" r="6" fill="#2AD69B"/><circle cx="76" cy="62" r="6" fill="#FF7A6B"/>
  <circle cx="60" cy="78" r="6" fill="#5AA2FF"/><circle cx="76" cy="78" r="6" fill="#FFC533"/>
  <text x="94" y="78" font-family="${font}" font-size="22" font-weight="900" fill="#1F1B45">dotbit</text>
  <text x="584" y="77" font-family="${font}" font-size="18" font-weight="700" fill="#56527A" text-anchor="end">${TOPIC_NAMES[puzzle.topic]}</text>
  <text x="320" y="168" font-family="${font}" font-size="64" font-weight="900" fill="#1F1B45" text-anchor="middle">${equationText(puzzle, solved)}</text>
  ${circles}
  <text x="320" y="298" font-family="${font}" font-size="18" font-weight="700" fill="#56527A" text-anchor="middle">${solved ? "Solved!" : "Still working on it"} · ${starsEarned} ${starsEarned === 1 ? "star" : "stars"}</text>
</svg>`;
}

interface MathBoardProps {
  puzzle: MathPuzzle;
  token: TokenKey;
  starsEarned: number;
  /** 1 to 3. Shown as three dots next to the board actions. */
  level?: number;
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
  level,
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
  const currentKey = puzzleKey(puzzle);
  const [trackedKey, setTrackedKey] = useState(currentKey);
  if (trackedKey !== currentKey) {
    setTrackedKey(currentKey);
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

  async function handleSaveSnapshot() {
    const solved = status === "correct";
    await onSaveBoardSvg(
      buildSnapshotSvg(puzzle, solved, starsEarned),
      `${TOPIC_NAMES[puzzle.topic]} · ${equationText(puzzle, solved)}`
    );
  }

  const solved = status === "correct";
  const tapped = tappedIndices.length;
  const isTakeAway = puzzle.operator === "-";

  let progress: string | null = null;
  if (tapped > 0) {
    if (isTakeAway) {
      progress =
        tapped === puzzle.rightCount
          ? "Now count what's left!"
          : `${tapped} of ${puzzle.rightCount} taken away`;
    } else {
      progress = `You counted ${tapped}`;
    }
  }

  function renderCounter(idx: number, key: string) {
    const order = tappedIndices.indexOf(idx);
    const on = order !== -1;
    return (
      <button
        key={key}
        type="button"
        onClick={() => handleTokenTap(idx)}
        aria-pressed={on}
        aria-label={on ? `Counted, number ${order + 1}. Tap to undo.` : "Tap to count"}
        className={`key counter ${on ? "counter-on" : ""}`}
      >
        <PixelToken token={token} size={46} />
        {on && (
          <span className="anim-pop absolute -top-2 -right-2 w-7 h-7 rounded-full bg-ink text-white text-[15px] font-extrabold flex items-center justify-center">
            {order + 1}
          </span>
        )}
      </button>
    );
  }

  const slot = (
    <span
      key={solved ? "solved" : "open"}
      className={`inline-flex items-center justify-center min-w-[1.45em] h-[1.45em] px-[0.2em] rounded-[0.32em] ${
        solved
          ? "anim-pop bg-buddy text-ink"
          : "text-ink-3 shadow-[inset_0_0_0_3px_var(--color-line)]"
      }`}
    >
      {solved ? puzzle.answer : "?"}
    </span>
  );

  return (
    <section aria-label="Math board" className="card p-5 sm:p-7 flex flex-col gap-5">
      {/* The puzzle */}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h2 className="flex flex-wrap items-center gap-x-[0.3em] gap-y-2 text-[40px] sm:text-[52px] font-black leading-none tracking-tight tabular-nums">
            {puzzle.operator === "count" && (
              <>
                <span className="text-[0.72em]">How many?</span>
                {slot}
              </>
            )}
            {(puzzle.operator === "+" || puzzle.operator === "-") && (
              <>
                <span>{puzzle.leftCount}</span>
                <span className="text-ink-3">{puzzle.operator === "+" ? "+" : "−"}</span>
                <span>{puzzle.rightCount}</span>
                <span className="text-ink-3">=</span>
                {slot}
              </>
            )}
            {puzzle.operator === "compare" && <span className="text-[0.72em]">Which has more?</span>}
          </h2>
          <p className="mt-3 text-[18px] sm:text-[20px] font-bold text-ink-2">{instructionFor(puzzle)}</p>
        </div>

        <div className="flex items-center gap-2 pb-1">
          {level !== undefined && (
            <span
              className="inline-flex items-center gap-1.5 h-11 px-1 mr-1"
              role="img"
              aria-label={`Level ${level} of 3`}
              title={`Level ${level} of 3`}
            >
              {[1, 2, 3].map((n) => (
                <span
                  key={n}
                  className={`w-3 h-3 rounded-full transition-colors ${n <= level ? "bg-buddy" : "bg-line"}`}
                />
              ))}
            </span>
          )}
          <button
            type="button"
            disabled={savingSnapshot}
            onClick={handleSaveSnapshot}
            title="Save a picture of this board"
            className="key key-white h-11 px-3.5 text-[15px]"
          >
            {savingSnapshot ? <Loader2 className="w-[18px] h-[18px] animate-spin" /> : <Camera className="w-[18px] h-[18px]" />}
            Save
          </button>
          <button type="button" onClick={onNewPuzzle} className="key key-white h-11 px-3.5 text-[15px]">
            <Shuffle className="w-[18px] h-[18px]" />
            New puzzle
          </button>
        </div>
      </div>

      {/* The things to count */}
      <div className="tray px-4 sm:px-6 pt-3 pb-6 min-h-[250px] flex flex-col">
        <div className="h-8 flex justify-center" aria-live="polite">
          {progress && (
            <span className="anim-rise inline-flex items-center h-8 px-3.5 rounded-full bg-white text-[14px] font-extrabold text-ink shadow-sm">
              {progress}
            </span>
          )}
        </div>

        <div className="flex-1 flex items-center justify-center pt-3">
          {puzzle.operator === "count" && (
            <div className="flex flex-wrap justify-center gap-3 sm:gap-4 max-w-xl">
              {Array.from({ length: puzzle.leftCount }, (_, idx) => renderCounter(idx, `c-${idx}`))}
            </div>
          )}

          {puzzle.operator === "+" && (
            <div className="flex flex-col sm:flex-row items-stretch justify-center gap-3 sm:gap-4 w-full">
              <div className="flex-1 rounded-[1.25rem] bg-white/70 p-4 pb-5 flex flex-wrap justify-center content-center gap-3">
                {Array.from({ length: puzzle.leftCount }, (_, idx) => renderCounter(idx, `l-${idx}`))}
              </div>
              <div className="self-center text-[44px] font-black leading-none text-ink" aria-hidden="true">
                +
              </div>
              <div className="flex-1 rounded-[1.25rem] bg-white/70 p-4 pb-5 flex flex-wrap justify-center content-center gap-3">
                {Array.from({ length: puzzle.rightCount }, (_, idx) => renderCounter(100 + idx, `r-${idx}`))}
              </div>
            </div>
          )}

          {isTakeAway && (
            <div className="flex flex-wrap justify-center gap-3 sm:gap-4 max-w-xl">
              {Array.from({ length: puzzle.leftCount }, (_, idx) => {
                const gone = tappedIndices.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleTokenTap(idx)}
                    aria-pressed={gone}
                    aria-label={gone ? "Taken away. Tap to put it back." : "Tap to take away"}
                    className={`key counter ${gone ? "counter-gone" : ""}`}
                  >
                    <PixelToken token={token} size={46} dimmed={gone} />
                  </button>
                );
              })}
            </div>
          )}

          {puzzle.operator === "compare" && (
            <div className="grid grid-cols-3 w-full items-end">
              {[
                { side: "Left", count: puzzle.leftCount, base: "bg-sky" },
                null,
                { side: "Right", count: puzzle.rightCount, base: "bg-coral" },
              ].map((tower, i) =>
                tower ? (
                  <div
                    key={tower.side}
                    className="justify-self-center rounded-[1.25rem] bg-white/70 px-5 sm:px-7 pt-4 pb-3 flex flex-col items-center gap-2.5"
                  >
                    <div
                      className="flex flex-col-reverse items-center gap-1"
                      role="img"
                      aria-label={`${tower.side} tower`}
                    >
                      {Array.from({ length: tower.count }, (_, idx) => (
                        <PixelToken key={idx} token={token} size={34} />
                      ))}
                    </div>
                    <span
                      className={`h-8 min-w-[5rem] px-3 rounded-full ${tower.base} text-ink text-[15px] font-extrabold inline-flex items-center justify-center`}
                    >
                      {tower.side}
                    </span>
                  </div>
                ) : (
                  <span key="or" className="self-center text-center text-[22px] font-black text-ink-3" aria-hidden="true">
                    or
                  </span>
                )
              )}
            </div>
          )}
        </div>
      </div>

      {/* Feedback shares one fixed-height slot with the "tap your answer" cue,
          so the answer keys never jump under a child's finger. */}
      <div className="min-h-[76px] sm:min-h-[66px] flex items-end" aria-live="polite">
        {status === "playing" && (
          <p className="text-[17px] font-extrabold text-ink-2">Tap your answer</p>
        )}
        {status === "try_again" && (
          <p className="anim-rise w-full rounded-2xl bg-sun-tint px-4 py-3 text-[17px] font-bold text-ink">
            Not quite. Count again slowly, or ask your buddy for a hint.
          </p>
        )}
        {solved && (
          <div className="anim-rise w-full rounded-2xl bg-mint-tint pl-4 pr-2.5 pt-2 pb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <p className="flex items-center gap-2.5 text-[18px] font-extrabold text-ink">
              <Star className="w-6 h-6 fill-sun text-sun-edge" />
              You got it! One more star.
            </p>
            <button type="button" onClick={onNewPuzzle} className="key key-buddy h-11 px-4 text-[16px]">
              Next puzzle
              <ArrowRight className="w-[18px] h-[18px]" />
            </button>
          </div>
        )}
      </div>

      {/* Answer keys */}
      {puzzle.operator === "compare" ? (
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 pb-1">
          {[
            { val: "left" as const, label: "Left has more", tone: "key-sky-soft" },
            { val: "same" as const, label: "Same", tone: "key-white" },
            { val: "right" as const, label: "Right has more", tone: "key-coral-soft" },
          ].map((btn) => {
            const isAnswer = solved && puzzle.answer === btn.val;
            const isWrong = status === "try_again" && lastGuess === btn.val;
            return (
              <button
                key={btn.val}
                type="button"
                onClick={() => handleAnswer(btn.val)}
                disabled={solved && !isAnswer}
                className={`key min-h-16 px-2 py-2 text-[16px] sm:text-[18px] leading-tight text-center ${
                  isAnswer ? "key-buddy" : isWrong ? "key-wrong anim-shake" : btn.tone
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-6 xl:grid-cols-11 gap-2 sm:gap-2.5 pb-1">
          {Array.from({ length: 11 }, (_, n) => {
            const isAnswer = solved && puzzle.answer === n;
            const isWrong = status === "try_again" && lastGuess === String(n);
            return (
              <button
                key={n}
                type="button"
                onClick={() => handleAnswer(n)}
                disabled={solved && !isAnswer}
                className={`key h-14 sm:h-16 text-[24px] sm:text-[26px] font-black tabular-nums ${
                  isAnswer ? "key-buddy" : isWrong ? "key-wrong anim-shake" : "key-white"
                }`}
              >
                {n}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
