// Which page to colour (landing/Color.tsx) a child can do alone in the morning: one with math they have behind them.
import type { Level } from "../landing/hidden.ts";
import { LADDERS, type Progress, type SkillId, topSolid } from "../session/engine.ts";

const AFTER: [skill: SkillId, level: Level][] = [["add-20", "past-ten"], ["take-cover", "taking"], ["add-cover", "adding"]];

/** What comes behind the # of the page's address. `word` is what Nora dreams about tonight. */
export function pageFor(progress: Progress, word = ""): string {
  const top = topSolid("math", progress);
  return `${word}/${AFTER.find(([skill]) => top >= LADDERS.math.indexOf(skill))?.[1] ?? "numbers"}`;
}
