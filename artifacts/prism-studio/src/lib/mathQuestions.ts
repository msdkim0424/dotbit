import type { MathQuestionRow, MathTopic, TokenKey } from "./supabase";

export interface MathPuzzle {
  topic: MathTopic;
  leftCount: number;
  rightCount: number;
  operator: "+" | "-" | "count" | "compare";
  answer: number | "left" | "right" | "same";
  promptText: string;
  /** Set when the puzzle came from public.math_questions; absent for generated puzzles. */
  questionId?: string;
  difficulty?: number;
  /** The token the question was written with. The board shows the child's own pick. */
  token?: TokenKey;
}

const OPERATORS: MathPuzzle["operator"][] = ["+", "-", "count", "compare"];

/** Turn a question bank row into a puzzle, or null if the board could not show it. */
export function puzzleFromQuestion(row: MathQuestionRow): MathPuzzle | null {
  const operator = OPERATORS.find((op) => op === row.operator);
  if (!operator) return null;
  let answer: MathPuzzle["answer"];
  if (operator === "compare") {
    if (row.answer !== "left" && row.answer !== "right" && row.answer !== "same") return null;
    answer = row.answer;
  } else {
    const n = Number(row.answer);
    // The answer keys run from 0 to 10.
    if (!Number.isInteger(n) || n < 0 || n > 10) return null;
    answer = n;
  }
  return {
    topic: row.topic,
    leftCount: row.left_count,
    rightCount: row.right_count,
    operator,
    answer,
    promptText: row.prompt_text,
    questionId: row.id,
    difficulty: row.difficulty,
    token: row.token,
  };
}

export function puzzleKey(puzzle: MathPuzzle): string {
  return `${puzzle.topic}:${puzzle.leftCount}:${puzzle.rightCount}`;
}

function generatedPuzzles(topic: MathTopic, difficulty: number): MathPuzzle[] {
  const level = Math.min(3, Math.max(1, Math.round(difficulty) || 1)) as 1 | 2 | 3;
  const puzzles: MathPuzzle[] = [];

  function add(
    operator: MathPuzzle["operator"],
    leftCount: number,
    rightCount: number,
    answer: MathPuzzle["answer"],
    promptText: string
  ) {
    puzzles.push({ topic, operator, leftCount, rightCount, answer, promptText, difficulty: level });
  }

  switch (topic) {
    case "counting": {
      const [min, max] = { 1: [1, 4], 2: [5, 7], 3: [8, 10] }[level];
      for (let count = min; count <= max; count++) {
        add("count", count, 0, count, "Tap each one to count. How many do you see?");
      }
      break;
    }
    case "addition": {
      const [min, max] = { 1: [1, 4], 2: [1, 6], 3: [3, 6] }[level];
      for (let left = min; left <= max; left++) {
        for (let right = min; right <= Math.min(max, 10 - left); right++) {
          add("+", left, right, left + right, `Count both groups together: ${left} + ${right} = ?`);
        }
      }
      break;
    }
    case "subtraction": {
      const [min, max] = { 1: [4, 5], 2: [6, 7], 3: [8, 10] }[level];
      for (let total = min; total <= max; total++) {
        for (let take = 1; take < total; take++) {
          const objects = take === 1 ? "one" : "ones";
          add("-", total, take, total - take, `Tap ${take} ${objects} to take away: ${total} − ${take} = ?`);
        }
      }
      break;
    }
    case "compare": {
      const [minGap, maxGap] = { 1: [4, 6], 2: [2, 3], 3: [0, 1] }[level];
      for (let left = 2; left <= 8; left++) {
        for (let right = 2; right <= 8; right++) {
          const gap = Math.abs(left - right);
          if (gap < minGap || gap > maxGap) continue;
          const answer = left > right ? "left" : right > left ? "right" : "same";
          add("compare", left, right, answer, "Which tower has more? Pick Same if they match.");
        }
      }
      break;
    }
  }
  return puzzles;
}

function pickRandom(puzzles: MathPuzzle[]): MathPuzzle {
  return puzzles[Math.floor(Math.random() * puzzles.length)];
}

/** Prefer fresh bank questions, then fresh generated questions, then the least recently seen. */
export function choosePuzzle(
  topic: MathTopic,
  difficulty = 1,
  bank: MathPuzzle[] = [],
  recentKeys: string[] = []
): MathPuzzle {
  const freshBank = bank.filter((puzzle) => !recentKeys.includes(puzzleKey(puzzle)));
  if (freshBank.length) return pickRandom(freshBank);

  const generated = generatedPuzzles(topic, difficulty);
  const freshGenerated = generated.filter((puzzle) => !recentKeys.includes(puzzleKey(puzzle)));
  if (freshGenerated.length) return pickRandom(freshGenerated);

  const candidates = new Map(generated.map((puzzle) => [puzzleKey(puzzle), puzzle]));
  for (const puzzle of bank) candidates.set(puzzleKey(puzzle), puzzle);
  for (let index = recentKeys.length - 1; index >= 0; index--) {
    const puzzle = candidates.get(recentKeys[index]);
    if (puzzle) return puzzle;
  }
  return pickRandom(generated);
}
