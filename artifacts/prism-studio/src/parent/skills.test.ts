import assert from "node:assert/strict";
import { test } from "node:test";
import { ALL_SKILLS, applyResult, type SkillState } from "../session/engine.ts";
import { nextCheck, nightsThisWeek, SKILL_WORDS, skillAbout, skillWords, standingOf, summarize } from "./skills.ts";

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

test("every skill the engine teaches has a parent's name and a one-line description", () => {
  for (const id of ALL_SKILLS) {
    const w = SKILL_WORDS[id];
    assert.ok(w, `${id} has no words`);
    assert.equal(skillWords(id), w.name);
    assert.equal(skillAbout(id), w.about);
    // Reads like words, not code: starts with a capital, no hyphenated ids, no trailing set numbers, not the id.
    for (const text of [w.name, w.about]) {
      assert.match(text, /^[A-Z0-9]/, `${id}: "${text}" should start like a sentence`);
      assert.doesNotMatch(text, /\b[a-z]+-[a-z0-9]+\b/, `${id}: "${text}" has a code-like word`);
      assert.doesNotMatch(text, /[_{}<>=]|undefined|null/, `${id}: "${text}" looks like code`);
    }
    // "set 1" is fine; "Write letter 2" is a code name.
    assert.doesNotMatch(w.name, /(?<!\bset)\s\d+$/, `${id}: "${w.name}" ends in a bare number`);
    assert.notEqual(w.name.toLowerCase(), id.replace(/-/g, " "), `${id}: the name is just the id`);
    assert.ok(w.about.length >= 20 && w.about.length <= 140, `${id}: the description should be one short line`);
    assert.ok(w.name.length <= 50, `${id}: the name is too long for the list`);
  }
  // No two skills read the same.
  assert.equal(new Set(ALL_SKILLS.map((id) => SKILL_WORDS[id].name)).size, ALL_SKILLS.length);
});

test("a skill the dashboard doesn't know still reads like words", () => {
  assert.equal(skillWords("take-away"), "Take away");
  assert.equal(skillWords("write-letter-9"), "Write letter");
  assert.equal(skillAbout("take-away"), null);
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
