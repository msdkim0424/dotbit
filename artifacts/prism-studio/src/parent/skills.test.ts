import assert from "node:assert/strict";
import { test } from "node:test";
import { applyResult, type SkillState } from "../session/engine.ts";
import { nextCheck, nightsThisWeek, skillWords, standingOf, summarize } from "./skills.ts";

const play = (oks: boolean[], startDay = 100): SkillState | undefined =>
  oks.reduce<SkillState | undefined>((s, ok, i) => applyResult(s, { day: startDay + i, ok, finding: ok ? "knew-it" : "guess" }), undefined);

test("standing follows the engine", () => {
  assert.equal(standingOf(undefined), "not-started");
  assert.equal(standingOf(play([false])), "learning");
  const solid = play([true, true]);
  assert.equal(standingOf(solid), "solid");
  // Right again on the day it was due: remembered.
  const remembered = applyResult(solid, { day: solid!.due!, ok: true, finding: "knew-it" });
  assert.equal(standingOf(remembered), "remembered");
});

test("next check reads in days", () => {
  const solid = play([true, true], 100)!;
  assert.match(nextCheck(solid, 101)!, /tonight|tomorrow/);
  assert.match(nextCheck(play([true, false, false], 100), 103)!, /of the last 3 right/);
  assert.equal(nextCheck(undefined, 100), null);
});

test("every skill gets words, even ones added later", () => {
  assert.equal(skillWords("count"), "Counting things one by one");
  assert.equal(skillWords("take-away"), "Take away");
});

test("summary covers all three strands and counts what's known", () => {
  const sum = summarize({ count: play([true, true]) }, 102);
  assert.deepEqual(sum.map((s) => s.strand), ["math", "read", "write"]);
  assert.equal(sum[0].known, 1);
  assert.equal(sum[1].known, 0);
});

test("nights this week ignores repeats and old nights", () => {
  assert.equal(nightsThisWeek([90, 95, 96, 96, 100], 100), 3);
});
