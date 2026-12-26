// Grade 1-2 math: every new skill makes answerable items at every level, the answers are right, every wrong
// option stands for a named way of thinking, and every new finding can actually happen.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as E from "./engine.ts";
import { SIDES, STORIES, timeText } from "./contentMath2.ts";
import { askLine, hintLine, togetherLine } from "./lines.ts";
import { SKILL_WORDS } from "../parent/skills.ts";

function seeded(seed: number): E.Rng {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const taps = (a: number, b = 0): E.Tap[] => [
  ...Array.from({ length: a }, (_, index) => ({ group: "a" as const, index })),
  ...Array.from({ length: b }, (_, index) => ({ group: "b" as const, index })),
];
type Of<K extends E.Item["kind"]> = Extract<E.Item, { kind: K }>;

const NEW_SKILLS: E.SkillId[] = [
  "doubles", "add-20", "take-20", "missing-part", "word-problem", "tens-ones", "compare-100",
  "skip-count", "ten-more", "shapes", "clock", "add-2digit", "coins", "take-2digit",
];
const NEW_FINDINGS: E.Finding[] = [
  "bigger-first", "tens-and-ones",
  "double-only", "added-all", "wrong-operation", "smaller-from-bigger", "reversed-digits",
  "counted-tens-as-ones", "off-by-ten", "looked-at-ones", "counted-by-ones", "wrong-step", "changed-ones",
  "no-regroup", "swapped-hands", "between-hours", "half-mixup", "counted-coins", "coin-mixup",
  "turned-shape", "shape-mixup",
];

// ---------------------------------------------------------------------------
// Ladder
// ---------------------------------------------------------------------------

test("grade 1-2 math comes after making ten, in order, and the old rungs keep their places", () => {
  const math = E.LADDERS.math;
  const old = ["count", "subitize", "compare", "one-more", "one-less", "add-see", "count-20", "add-cover",
    "take-see", "bonds-5", "take-cover", "bonds-10", "make-ten"];
  assert.deepEqual(math.slice(0, old.length), old);
  assert.deepEqual(math.slice(old.length), NEW_SKILLS);
  const before = (x: E.SkillId, y: E.SkillId) => assert.ok(math.indexOf(x) < math.indexOf(y), `${x} before ${y}`);
  before("make-ten", "doubles");
  before("doubles", "add-20");
  before("add-20", "missing-part");
  before("take-20", "word-problem");
  before("tens-ones", "compare-100");
  before("tens-ones", "ten-more");
  before("skip-count", "coins");
  before("ten-more", "add-2digit");
  before("add-2digit", "take-2digit");
  for (const id of NEW_SKILLS) {
    assert.equal(E.strandOf(id), "math");
    assert.ok(SKILL_WORDS[id].name.length > 0);
  }
});

test("a save from before grade 1-2 math still plays, and a child at the old top rung moves on to doubles", () => {
  const solid = (): E.SkillState => ({ recent: [{ day: 90, ok: true, finding: "used-ten" }], level: 3, step: 2, due: 200 });
  const old: E.Progress = {};
  for (const id of E.LADDERS.math.slice(0, 13)) old[id] = solid();
  const next = E.nextSkill("math", old, [{ skill: "make-ten", key: "k", ok: false, finding: "guess", comeback: false }], 100);
  assert.equal(next.skill, "make-ten", "a miss still comes straight back");
  const log: E.LogEntry[] = [
    { skill: "make-ten", key: "k", ok: false, finding: "guess", comeback: false },
    { skill: "make-ten", key: "j", ok: true, finding: "used-ten", comeback: false },
  ];
  assert.equal(E.nextSkill("math", old, log, 100).skill, "doubles");
});

// ---------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------

/** The right answer worked out again, from the item's own numbers, without answerOf. */
function expected(it: E.Item): number | string | null {
  switch (it.kind) {
    case "double": case "add-20": case "add-2d": return it.a + it.b;
    case "take-20": return it.n - it.k;
    case "missing": return it.whole - it.a;
    case "story": {
      const k = STORIES[it.story].kind;
      return k === "join" || k === "parts" ? it.a + it.b : it.a - it.b;
    }
    case "place": return it.n;
    case "compare-2d": return (it.ask === "more") === (it.a > it.b) ? "a" : "b";
    case "skip": return it.shown[2] + it.step;
    case "ten-more": return it.n + 10 * it.dir;
    case "take-2d": return it.a - it.b;
    case "clock": return timeText(it.hour, it.half);
    case "coins": return it.coins.reduce((s, c) => s + c, 0);
    case "shape": return it.ask === "find" ? it.target.name : SIDES[it.target.name];
    default: return null;
  }
}

/** What each kind of screen hands the engine when the child picks `x` and touches nothing. */
function judge(it: E.Math2Item, x: number | string, ms = 9000): E.Diagnosis {
  switch (it.kind) {
    case "double": return E.diagnoseDouble(it, [], x as number, ms);
    case "add-20": return E.diagnoseAdd20(it, null, [], x as number, ms);
    case "take-20": return E.diagnoseTake20(it, 0, x as number, ms);
    case "missing": return E.diagnoseMissing(it, 0, x as number, ms);
    case "story": return E.diagnoseStory(it, [], x as number, ms);
    case "place": return E.diagnosePlace(it, it.build ? { tens: E.tensOf(x as number), ones: E.onesOf(x as number) } : (x as number), 0, ms);
    case "compare-2d": return E.diagnoseCompare2d(it, x as "a" | "b");
    case "skip": return E.diagnoseSkip(it, x as number);
    case "ten-more": return E.diagnoseTenMore(it, x as number);
    case "add-2d": return E.diagnoseAdd2d(it, x as number, { combined: false, traded: false }, ms);
    case "take-2d": return E.diagnoseTake2d(it, x as number, { broke: false, crossed: 0 }, ms);
    case "clock": return E.diagnoseClock(it, x as string);
    case "coins": return E.diagnoseCoins(it, x as number, 0, ms);
    case "shape": {
      if (it.ask === "sides") return E.diagnoseShape(it, x as number, [], ms);
      return E.diagnoseShape(it, it.options.find((o) => o.name === x)!, [], ms);
    }
  }
}

test("every new skill, every level, many seeds: in range, one right answer, and it is right", () => {
  for (const skill of NEW_SKILLS) for (let level = 1; level <= 3; level++) for (let seed = 1; seed <= 6; seed++) {
    const rng = seeded(seed * 1009 + level * 31 + skill.length);
    const keys = new Set<string>();
    for (let i = 0; i < 250; i++) {
      const it = E.makeItem(skill, level, [], rng);
      assert.ok(E.isMath2(it), skill);
      if (!E.isMath2(it)) continue;
      const where = `${skill} L${level}: ${JSON.stringify(it)}`;
      keys.add(E.itemKey(it));
      const answer = E.answerOf(it);
      assert.equal(answer, expected(it), where);
      assert.equal(judge(it, answer!).correct, true, `${where}: the right answer is judged right`);
      if (typeof answer === "number") assert.ok(answer >= 1 && answer <= E.keysFor(it), where);
      const lines = [askLine(it), togetherLine(it), ...NEW_FINDINGS.map((f) => hintLine(f, it))];
      assert.ok(lines.every((l) => l.length > 0 && !/undefined|NaN|null/.test(l)), where);
      switch (it.kind) {
        case "double": assert.ok(Math.abs(it.a - it.b) <= 1 && it.a >= 1 && it.a + it.b <= 20, where); break;
        case "add-20": assert.ok(it.a >= 1 && it.b >= 1 && it.a <= 9 && it.b <= 9 && it.a + it.b >= 10, where); break;
        case "take-20": assert.ok(it.n >= 11 && it.n <= 19 && it.k >= 1 && it.n - it.k >= 1, where); break;
        case "missing": assert.ok(it.a >= 1 && it.whole <= 20 && it.whole - it.a >= 1, where); break;
        case "story": {
          const st = STORIES[it.story];
          assert.ok(st.level <= level, where);
          assert.ok(it.a + (st.kind === "join" || st.kind === "parts" ? it.b : 0) <= 20 && it.b >= 1, where);
          break;
        }
        case "place": assert.ok(it.n >= 11 && it.n <= 99, where); break;
        case "compare-2d":
          assert.notEqual(E.tensOf(it.a), E.tensOf(it.b), `${where}: the tens decide`);
          assert.ok(it.a >= 10 && it.a <= 99 && it.b >= 10 && it.b <= 99, where);
          break;
        case "skip": assert.deepEqual(it.shown, [it.shown[0], it.shown[0] + it.step, it.shown[0] + 2 * it.step], where); break;
        case "ten-more": assert.ok(it.n >= 11 && it.n <= 99 && (answer as number) <= 99, where); break;
        case "add-2d": assert.ok(it.a >= 10 && it.a + it.b <= 99, where); break;
        case "take-2d": assert.ok(it.a >= 20 && it.b >= 1 && it.a - it.b >= 1, where); break;
        case "clock": assert.ok(it.hour >= 1 && it.hour <= 12, where); break;
        case "coins": assert.ok(it.coins.every((c) => [1, 5, 10].includes(c)) && (answer as number) >= 11 && (answer as number) <= 99, where); break;
        case "shape":
          if (it.ask === "find") {
            assert.equal(new Set(it.options.map((o) => o.name)).size, 3, where);
            assert.equal(it.options.filter((o) => o.name === it.target.name).length, 1, where);
            if (it.target.name === "circle" || it.target.name === "square") assert.equal(it.target.stretch, 1, "never squashed");
          } else assert.ok(SIDES[it.target.name] >= 3, where);
          break;
      }
      // Chosen from options: three different ones, the right one once, and every wrong one is a named slip.
      const options: (number | string)[] = "options" in it && it.kind !== "shape" ? it.options : [];
      if (options.length) {
        assert.equal(options.length, 3, where);
        assert.equal(new Set(options).size, 3, where);
        assert.equal(options.filter((o) => o === answer).length, 1, where);
        for (const o of options) {
          if (typeof o === "number") assert.ok(o >= 1 && o <= 100, where);
          if (o === answer) continue;
          const d = judge(it, o);
          assert.equal(d.correct, false, where);
          assert.notEqual(d.finding, "guess", `${where}: the wrong option ${o} should stand for a way of thinking`);
        }
      }
      // A night never repeats: a fresh item can always be found.
      assert.notEqual(E.itemKey(E.makeItem(skill, level, [E.itemKey(it)], rng)), E.itemKey(it), `${skill} repeats`);
    }
    assert.ok(keys.size >= (skill === "doubles" && level === 1 ? 5 : 8), `${skill} L${level}: only ${keys.size} different items`);
  }
});

// ---------------------------------------------------------------------------
// Findings
// ---------------------------------------------------------------------------

test("doubles: the double without the extra one", () => {
  const near: Of<"double"> = { kind: "double", skill: "doubles", a: 6, b: 7 };
  assert.equal(E.diagnoseDouble(near, [], 13, 2000).finding, "knew-it");
  assert.equal(E.diagnoseDouble(near, taps(6, 7), 13, 9000).finding, "count-all");
  assert.equal(E.diagnoseDouble(near, [], 12, 6000).finding, "double-only");
  assert.equal(E.diagnoseDouble(near, [], 14, 6000).finding, "double-only");
  assert.equal(E.diagnoseDouble(near, taps(6, 0), 6, 6000).finding, "one-group");
  assert.equal(E.diagnoseDouble(near, [...taps(6, 7), { group: "a", index: 0 }], 15, 9000).finding, "double-count");
  assert.equal(E.diagnoseDouble(near, taps(5, 5), 10, 9000).finding, "skipped-one");
  assert.equal(E.diagnoseDouble(near, [], 18, 1000).finding, "guess");
});

test("adding within 20: starting from the bigger number is noticed", () => {
  const item: Of<"add-20"> = { kind: "add-20", skill: "add-20", a: 3, b: 9 };
  assert.equal(E.diagnoseAdd20(item, "b", taps(3, 0), 12, 6000).finding, "bigger-first");
  assert.equal(E.diagnoseAdd20(item, "a", taps(0, 9), 12, 9000).finding, "count-on");
  assert.equal(E.diagnoseAdd20(item, null, taps(3, 9), 12, 9000).finding, "count-all");
  assert.equal(E.diagnoseAdd20(item, "b", taps(3, 0), 11, 6000).finding, "recount-start");
  assert.equal(E.diagnoseAdd20(item, null, [], 9, 6000).finding, "one-group");
  assert.equal(E.diagnoseAdd20(item, null, [], 17, 1000).finding, "guess");
});

test("taking away within 20: the smaller ones digit taken from the bigger", () => {
  const item: Of<"take-20"> = { kind: "take-20", skill: "take-20", n: 14, k: 6 };
  assert.equal(E.diagnoseTake20(item, 6, 8, 9000).finding, "count-all");
  assert.equal(E.diagnoseTake20(item, 0, 12, 6000).finding, "smaller-from-bigger");
  assert.equal(E.diagnoseTake20(item, 0, 20, 6000).finding, "wrong-way");
  assert.equal(E.diagnoseTake20(item, 0, 14, 6000).finding, "no-change");
  assert.equal(E.diagnoseTake20(item, 0, 6, 6000).finding, "counted-gone");
  assert.equal(E.diagnoseTake20(item, 0, 9, 6000).finding, "count-back-start");
  assert.equal(E.diagnoseTake20(item, 6, 9, 6000).finding, "off-by-one");
  assert.equal(E.diagnoseTake20(item, 0, 3, 1000).finding, "guess");
});

test("the missing part: the whole, the part, or both added", () => {
  const item: Of<"missing"> = { kind: "missing", skill: "missing-part", a: 3, whole: 8, first: true };
  assert.equal(E.diagnoseMissing(item, 5, 5, 9000).finding, "count-all");
  assert.equal(E.diagnoseMissing(item, 0, 8, 6000).finding, "gave-whole");
  assert.equal(E.diagnoseMissing(item, 0, 3, 6000).finding, "gave-part");
  assert.equal(E.diagnoseMissing(item, 0, 11, 6000).finding, "added-all");
  assert.equal(E.diagnoseMissing(item, 5, 4, 9000).finding, "off-by-one");
});

test("story problems: added when the story took away, and the other way round", () => {
  const at = (id: string) => STORIES.findIndex((s) => s.id === id);
  const away: Of<"story"> = { kind: "story", skill: "word-problem", story: at("birds-away"), a: 6, b: 3 };
  assert.equal(askLine(away), "6 birds sit in a tree. 3 fly away. How many birds are still in the tree?");
  assert.equal(E.diagnoseStory(away, taps(3, 0), 3, 9000).finding, "count-all");
  assert.equal(E.diagnoseStory(away, [], 9, 6000).finding, "wrong-operation");
  assert.equal(E.diagnoseStory(away, [], 6, 6000).finding, "no-change");
  const join: Of<"story"> = { kind: "story", skill: "word-problem", story: at("ducks-in"), a: 7, b: 2 };
  assert.equal(E.diagnoseStory(join, [], 5, 6000).finding, "wrong-operation");
  assert.equal(E.diagnoseStory(join, [], 7, 6000).finding, "one-group");
  assert.equal(E.diagnoseStory(join, taps(7, 1), 8, 9000).finding, "skipped-one");
  assert.equal(E.diagnoseStory(join, [...taps(7, 2), { group: "b", index: 0 }], 10, 9000).finding, "double-count");
  const cookies: Of<"story"> = { kind: "story", skill: "word-problem", story: at("cookies"), a: 9, b: 4 };
  assert.equal(E.diagnoseStory(cookies, [], 4, 6000).finding, "counted-gone");
  const shells: Of<"story"> = { kind: "story", skill: "word-problem", story: at("shells"), a: 9, b: 5 };
  assert.equal(E.answerOf(shells), 4);
  assert.equal(E.diagnoseStory(shells, [], 14, 6000).finding, "wrong-operation");
  assert.equal(E.diagnoseStory(shells, [], 3, 9000).finding, "off-by-one");
  assert.equal(E.diagnoseStory(shells, [], 12, 1000).finding, "guess");
  assert.ok(STORIES.every((s) => (s.kind === "parts" || s.kind === "compare") === !!s.other));
  assert.match(askLine({ ...join, b: 1 }), /1 more jumps in\./);
});

test("tens and ones: swapped places, sticks counted as ones, a ten too many", () => {
  const read: Of<"place"> = { kind: "place", skill: "tens-ones", n: 46, build: false, jumbled: true, options: [46, 64, 10] };
  assert.equal(E.diagnosePlace(read, 46, 3, 9000).finding, "tens-and-ones");
  assert.equal(E.diagnosePlace(read, 46, 0, 2000).finding, "knew-it");
  assert.equal(E.diagnosePlace(read, 64, 0, 6000).finding, "reversed-digits");
  assert.equal(E.diagnosePlace(read, 10, 0, 6000).finding, "counted-tens-as-ones");
  assert.equal(E.diagnosePlace(read, 56, 0, 6000).finding, "off-by-ten");
  assert.equal(E.diagnosePlace(read, 47, 0, 6000).finding, "off-by-one");
  assert.equal(E.diagnosePlace(read, 80, 0, 6000).finding, "guess");
  const build = { ...read, build: true, jumbled: false, options: [] };
  assert.equal(E.diagnosePlace(build, { tens: 4, ones: 6 }, 10, 9000).finding, "tens-and-ones");
  assert.equal(E.diagnosePlace(build, { tens: 3, ones: 16 }, 19, 9000).finding, "count-all");
  assert.equal(E.diagnosePlace(build, { tens: 6, ones: 4 }, 10, 9000).finding, "reversed-digits");
  assert.equal(E.diagnosePlace(build, { tens: 0, ones: 10 }, 10, 9000).finding, "counted-tens-as-ones");
  assert.equal(E.diagnosePlace(build, { tens: 5, ones: 6 }, 11, 9000).finding, "off-by-ten");
});

test("comparing: the ones looked bigger, but the tens decide", () => {
  const item: Of<"compare-2d"> = { kind: "compare-2d", skill: "compare-100", a: 38, b: 52, ask: "more", blocks: false };
  assert.equal(E.diagnoseCompare2d(item, "b").finding, "knew-it");
  assert.equal(E.diagnoseCompare2d(item, "a").finding, "looked-at-ones");
  const fewer = { ...item, a: 74, b: 47, ask: "fewer" as const };
  assert.equal(E.diagnoseCompare2d(fewer, "b").correct, true);
  assert.equal(E.diagnoseCompare2d(fewer, "a").finding, "looked-at-ones");
  const plain = { ...item, a: 34, b: 54, ask: "fewer" as const };
  assert.equal(E.diagnoseCompare2d(plain, "b").finding, "more-for-fewer");
  assert.equal(E.diagnoseCompare2d({ ...plain, ask: "more" }, "a").finding, "guess");
});

test("counting by 2s, 5s and 10s: back to ones, or the wrong jump", () => {
  const item: Of<"skip"> = { kind: "skip", skill: "skip-count", step: 10, shown: [13, 23, 33], options: [43, 34, 38] };
  assert.equal(E.diagnoseSkip(item, 43).finding, "knew-it");
  assert.equal(E.diagnoseSkip(item, 34).finding, "counted-by-ones");
  assert.equal(E.diagnoseSkip(item, 38).finding, "wrong-step");
  assert.equal(E.diagnoseSkip(item, 70).finding, "guess");
  assert.match(askLine(item), /^Count by tens\. 13, 23, 33\. What comes next\?$/);
});

test("ten more and ten less: the ones changed instead", () => {
  const more: Of<"ten-more"> = { kind: "ten-more", skill: "ten-more", n: 47, dir: 1, blocks: true, options: [57, 48, 37] };
  assert.equal(E.diagnoseTenMore(more, 57).finding, "knew-it");
  assert.equal(E.diagnoseTenMore(more, 48).finding, "changed-ones");
  assert.equal(E.diagnoseTenMore(more, 37).finding, "wrong-way");
  assert.equal(E.diagnoseTenMore(more, 47).finding, "no-change");
  assert.equal(E.diagnoseTenMore(more, 58).finding, "off-by-one");
  assert.equal(E.diagnoseTenMore(more, 90).finding, "guess");
});

test("adding bigger numbers: the new ten forgotten, or tens counted as ones", () => {
  const item: Of<"add-2d"> = { kind: "add-2d", skill: "add-2digit", a: 38, b: 25, options: [63, 53, 18] };
  assert.equal(E.diagnoseAdd2d(item, 63, { combined: true, traded: true }, 9000).finding, "used-ten");
  assert.equal(E.diagnoseAdd2d(item, 63, { combined: true, traded: false }, 9000).finding, "tens-and-ones");
  assert.equal(E.diagnoseAdd2d(item, 63, { combined: false, traded: false }, 2000).finding, "knew-it");
  assert.equal(E.diagnoseAdd2d(item, 53, { combined: false, traded: false }, 6000).finding, "no-regroup");
  assert.equal(E.diagnoseAdd2d(item, 18, { combined: false, traded: false }, 6000).finding, "counted-tens-as-ones");
  assert.equal(E.diagnoseAdd2d(item, 73, { combined: false, traded: false }, 6000).finding, "off-by-ten");
  assert.equal(E.diagnoseAdd2d(item, 64, { combined: false, traded: false }, 6000).finding, "off-by-one");
  assert.equal(E.diagnoseAdd2d(item, 90, { combined: false, traded: false }, 6000).finding, "guess");
});

test("taking away bigger numbers: smaller from bigger, and the broken ten kept", () => {
  const item: Of<"take-2d"> = { kind: "take-2d", skill: "take-2digit", a: 52, b: 17, options: [35, 45, 69] };
  const none = { broke: false, crossed: 0 };
  assert.equal(E.diagnoseTake2d(item, 35, { broke: true, crossed: 8 }, 9000).finding, "used-ten");
  assert.equal(E.diagnoseTake2d(item, 35, { broke: false, crossed: 3 }, 9000).finding, "tens-and-ones");
  assert.equal(E.diagnoseTake2d(item, 45, none, 6000).finding, "smaller-from-bigger");
  assert.equal(E.diagnoseTake2d(item, 69, none, 6000).finding, "wrong-way");
  assert.equal(E.diagnoseTake2d(item, 52, none, 6000).finding, "no-change");
  assert.equal(E.diagnoseTake2d(item, 34, none, 6000).finding, "off-by-one");
  assert.equal(E.diagnoseTake2d(item, 25, none, 6000).finding, "off-by-ten");
  // 61 − 28: smaller from bigger is 47, the broken ten kept is 43.
  const other: Of<"take-2d"> = { kind: "take-2d", skill: "take-2digit", a: 61, b: 28, options: [33, 47, 43] };
  assert.equal(E.diagnoseTake2d(other, 47, none, 6000).finding, "smaller-from-bigger");
  assert.equal(E.diagnoseTake2d(other, 43, none, 6000).finding, "no-regroup");
  assert.equal(E.diagnoseTake2d(other, 90, none, 6000).finding, "guess");
});

test("clocks: the long hand read as the hour, and half past read as the next hour", () => {
  const three: Of<"clock"> = { kind: "clock", skill: "clock", hour: 3, half: false, set: false, options: ["3:00", "12:00", "3:30"] };
  assert.equal(E.diagnoseClock(three, "3:00").finding, "knew-it");
  assert.equal(E.diagnoseClock(three, "12:00").finding, "swapped-hands");
  assert.equal(E.diagnoseClock(three, "3:30").finding, "half-mixup");
  assert.equal(E.diagnoseClock(three, "4:00").finding, "off-by-one");
  assert.equal(E.diagnoseClock(three, "8:00").finding, "guess");
  const half: Of<"clock"> = { kind: "clock", skill: "clock", hour: 4, half: true, set: false, options: ["4:30", "5:30", "6:00"] };
  assert.equal(E.diagnoseClock(half, "5:30").finding, "between-hours");
  assert.equal(E.diagnoseClock(half, "6:00").finding, "swapped-hands");
  assert.equal(E.diagnoseClock(half, "4:00").finding, "half-mixup");
  const twelve = { ...half, hour: 12, half: true };
  assert.equal(E.diagnoseClock(twelve, "1:30").finding, "between-hours", "after 12 comes 1");
  const set = { ...half, set: true, options: [] };
  assert.equal(E.diagnoseClock(set, "4:30").correct, true);
  assert.equal(E.diagnoseClock(set, "3:30").finding, "between-hours");
  assert.equal(E.diagnoseClock(set, "4:00").finding, "half-mixup");
  assert.equal(E.diagnoseClock({ ...set, half: false }, "5:00").finding, "off-by-one");
  assert.equal(askLine(set), "Turn the clock to half past 4.");
});

test("coins: counting coins instead of money, and nickels taken for dimes", () => {
  const item: Of<"coins"> = { kind: "coins", skill: "coins", coins: [10, 5, 5, 1, 1], options: [22, 5, 32] };
  assert.equal(E.diagnoseCoins(item, 22, 5, 9000).finding, "count-all");
  assert.equal(E.diagnoseCoins(item, 22, 0, 2000).finding, "knew-it");
  assert.equal(E.diagnoseCoins(item, 5, 0, 6000).finding, "counted-coins");
  assert.equal(E.diagnoseCoins(item, 32, 0, 6000).finding, "coin-mixup");
  assert.equal(E.diagnoseCoins(item, 12, 0, 6000).finding, "skipped-one");
  assert.equal(E.diagnoseCoins(item, 23, 0, 6000).finding, "off-by-one");
  assert.equal(E.diagnoseCoins(item, 40, 0, 1000).finding, "guess");
  const dimes: Of<"coins"> = { kind: "coins", skill: "coins", coins: [10, 10, 1, 1, 1], options: [23, 5, 13] };
  assert.equal(E.diagnoseCoins(dimes, 13, 0, 6000).finding, "coin-mixup", "a dime counted as a nickel");
});

test("shapes: passed over a turned shape, or mixed up a square and a rectangle", () => {
  const canon = (name: "square" | "rectangle" | "triangle" | "circle") => ({ name, turn: 0, stretch: 1 });
  const find: Of<"shape"> = { kind: "shape", skill: "shapes", ask: "find", target: canon("square"), options: [canon("square"), canon("rectangle"), canon("circle")] };
  assert.equal(E.diagnoseShape(find, canon("square"), [], 3000).finding, "knew-it");
  assert.equal(E.diagnoseShape(find, canon("rectangle"), [], 3000).finding, "shape-mixup");
  assert.equal(E.diagnoseShape(find, canon("circle"), [], 3000).finding, "guess");
  const tipped = { ...find, target: { name: "triangle" as const, turn: 180, stretch: 1 }, options: [{ name: "triangle" as const, turn: 180, stretch: 1 }, canon("square"), canon("circle")] };
  assert.equal(E.diagnoseShape(tipped, canon("square"), [], 3000).finding, "turned-shape");
  const sides: Of<"shape"> = { kind: "shape", skill: "shapes", ask: "sides", target: { name: "hexagon", turn: 30, stretch: 1 }, options: [] };
  assert.equal(E.answerOf(sides), 6);
  assert.equal(E.diagnoseShape(sides, 6, taps(6), 9000).finding, "count-all");
  assert.equal(E.diagnoseShape(sides, 7, [...taps(6), { group: "a", index: 1 }], 9000).finding, "double-count");
  assert.equal(E.diagnoseShape(sides, 5, taps(5), 9000).finding, "skipped-one");
});

test("every new finding can happen, and every slip has words for the grown-up", async () => {
  const { parentNote } = await import("./lines.ts");
  const seen = new Set<E.Finding>();
  for (const skill of NEW_SKILLS) for (let level = 1; level <= 3; level++) {
    const rng = seeded(level * 7 + skill.length);
    for (let i = 0; i < 300; i++) {
      const it = E.makeItem(skill, level, [], rng);
      if (!E.isMath2(it)) continue;
      const tries: (number | string)[] =
        "options" in it && it.options.length && it.kind !== "shape" ? it.options
        : it.kind === "shape" && it.ask === "find" ? it.options.map((o) => o.name)
        : it.kind === "compare-2d" ? ["a", "b"]
        : it.kind === "clock" ? ["1:00", "1:30", "6:00", "12:00", timeText(it.hour % 12 + 1, true), timeText(it.hour, !it.half)]
        : Array.from({ length: 20 }, (_, n) => n + 1);
      for (const x of tries) seen.add(judge(it, x).finding);
    }
  }
  // Findings that need something touched first, checked one by one above.
  for (const f of ["bigger-first", "tens-and-ones"] as E.Finding[]) seen.add(f);
  for (const f of NEW_FINDINGS) assert.ok(seen.has(f), `${f} never happens`);
  for (const f of NEW_FINDINGS.filter((f) => f !== "bigger-first" && f !== "tens-and-ones")) {
    const note = parentNote({ child: "Ari", minutes: 9, log: [{ skill: "doubles", key: "k", ok: false, finding: f, comeback: false }], gained: [], addedBefore: null });
    assert.equal(note.points[1]?.label, "Still tricky", `${f} has no words for the grown-up`);
  }
});
