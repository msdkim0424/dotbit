/*
  Number Stairs: the buddy climbs a staircase one addition question at a time.
  Every step offers two stairs, one up-left and one up-right. One holds the
  answer and the other a near miss. The right stair keeps the climb going;
  the wrong one crumbles and the game is over.
*/

export type StairSide = "left" | "right";

export interface StairsQuestion {
  a: number;
  b: number;
  answer: number;
  /** Number shown on the up-left stair. */
  left: number;
  /** Number shown on the up-right stair. */
  right: number;
  correctSide: StairSide;
}

export interface StairsMiss {
  a: number;
  b: number;
  answer: number;
  picked: number;
}

export interface StairsResult {
  steps: number;
  best: number;
  newBest: boolean;
  /** "fell" on a wrong stair, or "left" the game partway up. */
  ended: "fell" | "left";
  /** The question the child fell on; null when they left. */
  missed: StairsMiss | null;
}

interface Tier {
  /** First climb height (steps already climbed) this tier applies to. */
  from: number;
  minSum: number;
  maxSum: number;
  maxAddend: number;
  /** How far the wrong stair sits from the answer. */
  offMin: number;
  offMax: number;
}

/** Sums grow as the child climbs, and the wrong stair moves closer to the answer. */
const TIERS: Tier[] = [
  { from: 0, minSum: 2, maxSum: 5, maxAddend: 4, offMin: 2, offMax: 3 },
  { from: 5, minSum: 3, maxSum: 10, maxAddend: 9, offMin: 1, offMax: 2 },
  { from: 15, minSum: 6, maxSum: 15, maxAddend: 10, offMin: 1, offMax: 2 },
  { from: 30, minSum: 10, maxSum: 20, maxAddend: 10, offMin: 1, offMax: 2 },
];

function randInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

/** Level 1 to 4 for a climb of this many steps. */
export function stairsLevel(steps: number): number {
  let level = 1;
  TIERS.forEach((tier, i) => {
    if (steps >= tier.from) level = i + 1;
  });
  return level;
}

/** Which way each climbed stair went, oldest first. `path` holds one lane per height. */
export function climbDirections(path: number[]): StairSide[] {
  const sides: StairSide[] = [];
  for (let i = 1; i < path.length; i++) sides.push(path[i] < path[i - 1] ? "left" : "right");
  return sides;
}

export function createStairsQuestion(
  steps: number,
  previous: StairsQuestion | null = null,
  recentSides: StairSide[] = []
): StairsQuestion {
  const tier = TIERS[stairsLevel(steps) - 1];

  // Decide first whether the wrong stair is lower or higher, then find a sum
  // that allows it. Otherwise small sums (where "lower" would drop below 1)
  // make "pick the smaller number" a winning trick.
  const wantLower = Math.random() < 0.5;
  let pick: { a: number; b: number; wrong: number } | null = null;
  for (let tries = 0; tries < 24; tries++) {
    const sum = randInt(tier.minSum, tier.maxSum);
    const off = randInt(tier.offMin, tier.offMax);
    if (wantLower && sum - off < 1) continue;
    const a = randInt(Math.max(1, sum - tier.maxAddend), Math.min(tier.maxAddend, sum - 1));
    const b = sum - a;
    pick = { a, b, wrong: wantLower ? sum - off : sum + off };
    const repeat =
      previous !== null &&
      ((previous.a === a && previous.b === b) || (previous.a === b && previous.b === a));
    if (!repeat) break;
  }
  if (!pick) pick = { a: 1, b: tier.minSum - 1, wrong: tier.minSum + tier.offMin };
  const { a, b, wrong } = pick;
  const answer = a + b;

  // The right stair never sits on one side more than three times running,
  // so tapping the same side over and over can't win.
  let correctSide: StairSide = Math.random() < 0.5 ? "left" : "right";
  const lastThree = recentSides.slice(-3);
  if (lastThree.length === 3 && lastThree.every((s) => s === lastThree[0])) {
    correctSide = lastThree[0] === "left" ? "right" : "left";
  }

  return {
    a,
    b,
    answer,
    correctSide,
    left: correctSide === "left" ? answer : wrong,
    right: correctSide === "right" ? answer : wrong,
  };
}

/** What the child "says" to the buddy when a climb ends, like solvedMessage on the board. */
export function stairsResultMessage(result: StairsResult): string {
  const { steps, missed } = result;
  const climbed =
    steps === 0
      ? "I played Number Stairs!"
      : `I climbed ${steps} number ${steps === 1 ? "stair" : "stairs"}${result.newBest ? ", my best ever" : ""}!`;
  if (!missed) return climbed;
  return `${climbed} I slipped on ${missed.a} + ${missed.b}. I picked ${missed.picked}, but it's ${missed.answer}.`;
}
