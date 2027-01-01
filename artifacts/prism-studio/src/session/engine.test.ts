import assert from "node:assert/strict";
import { test } from "node:test";
import * as E from "./engine.ts";
import { FOUR_SOUND_WORDS, LETTERS, READABLE_WORDS, THREE_SOUND_WORDS, TWO_SOUND_WORDS } from "./content.ts";

const taps = (a: number, b: number): E.Tap[] => [
  ...Array.from({ length: a }, (_, index) => ({ group: "a" as const, index })),
  ...Array.from({ length: b }, (_, index) => ({ group: "b" as const, index })),
];
const word = (t: string) => [...TWO_SOUND_WORDS, ...THREE_SOUND_WORDS, ...FOUR_SOUND_WORDS].find((x) => x.text === t)!;
function seeded(seed: number): E.Rng {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

test("the same right answer, four different ways of thinking", () => {
  const item = { a: 5, b: 2, covered: false };
  assert.equal(E.diagnoseAdd(item, taps(5, 2), 7, 9000).finding, "count-all");
  assert.equal(E.diagnoseAdd(item, taps(0, 2), 7, 6000).finding, "count-on");
  assert.equal(E.diagnoseAdd(item, [], 7, 1500).finding, "knew-it");
  assert.equal(E.diagnoseAdd(item, [], 7, 8000).finding, "in-head");
});

test("wrong sums say what went wrong", () => {
  const see = { a: 5, b: 2, covered: false };
  assert.equal(E.diagnoseAdd(see, taps(5, 0), 5, 6000).finding, "one-group");
  assert.equal(E.diagnoseAdd(see, [...taps(5, 2), { group: "a", index: 0 }], 8, 9000).finding, "double-count");
  assert.equal(E.diagnoseAdd(see, taps(4, 2), 6, 9000).finding, "skipped-one");
  assert.equal(E.diagnoseAdd(see, [], 9, 900).finding, "guess");
  const cover = { a: 5, b: 2, covered: true };
  assert.equal(E.diagnoseAdd(cover, taps(0, 2), 6, 6000).finding, "recount-start");
  assert.equal(E.diagnoseAdd(cover, taps(0, 2), 2, 6000).finding, "only-visible");
  assert.equal(E.diagnoseAdd(cover, taps(0, 2), 7, 6000).finding, "count-on");
});

test("counting: a dot counted twice is not the same slip as a dot missed", () => {
  assert.equal(E.diagnoseCount(6, [...taps(6, 0), { group: "a", index: 2 }], 7, 9000).finding, "double-count");
  assert.equal(E.diagnoseCount(6, taps(5, 0), 5, 9000).finding, "skipped-one");
  assert.equal(E.diagnoseCount(6, taps(6, 0), 6, 9000).correct, true);
});

test("sounds are counted by ear, not by letters", () => {
  assert.equal(E.diagnoseSounds(word("fish"), 3).correct, true);
  assert.equal(E.diagnoseSounds(word("fish"), 4).finding, "extra-sound");
  assert.equal(E.diagnoseSounds(word("map"), 1).finding, "whole-word");
  assert.equal(E.diagnoseSounds(word("map"), 2).finding, "two-chunks");
  assert.equal(E.diagnoseSounds(word("frog"), 3).finding, "missed-sound");
});

test("reading and letter slips", () => {
  assert.equal(E.diagnoseRead(word("cat"), word("cup")).finding, "first-letter-only");
  assert.equal(E.diagnoseRead(word("cat"), word("hat")).finding, "end-only");
  assert.equal(E.diagnoseLetter(word("bed"), "d").finding, "mirror");
  assert.equal(E.diagnoseLetter(word("sun"), "n").finding, "hears-end");
  assert.equal(E.diagnoseWriting([{ startedAt: 0, reversed: 0 }, { startedAt: 1, reversed: 0 }]).finding, "starts-low");
  assert.equal(E.diagnoseWriting([{ startedAt: 0.1, reversed: 1 }]).correct, true);
});

test("nothing is remembered until it is right again on a later day", () => {
  let s: E.SkillState | undefined;
  for (let i = 0; i < 6; i++) s = E.applyResult(s, { day: 100, ok: true, finding: "count-all" });
  assert.equal(E.isSolid(s), true);
  assert.equal(E.isRemembered(s), false);
  assert.equal(s!.due, 101);
  s = E.applyResult(s, { day: 101, ok: true, finding: "count-on" });
  assert.equal(E.isRemembered(s), true);
  assert.equal(s.due, 104);
  s = E.applyResult(s, { day: 104, ok: true, finding: "count-on" });
  assert.equal(s.due, 111);
  s = E.applyResult(s, { day: 111, ok: false, finding: "guess" });
  assert.equal(E.isSolid(s), false);
  assert.equal(s.due, 112);
});

test("a miss comes straight back, three in a row steps down, and it returns tomorrow", () => {
  const miss = (skill: E.SkillId): E.LogEntry => ({ skill, key: "x", ok: false, finding: "guess", comeback: false });
  const below = E.LADDERS.math[E.LADDERS.math.indexOf("add-see") - 1];
  let progress: E.Progress = { count: { recent: [], level: 3, step: 0, due: 101 } };
  progress["add-see"] = E.applyResult(undefined, { day: 100, ok: false, finding: "one-group" });
  assert.equal(E.nextSkill("math", progress, [miss("add-see")], 100).skill, "add-see");
  assert.equal(E.nextSkill("math", progress, [miss("add-see"), miss("add-see"), miss("add-see")], 100).skill, below);
  progress = { "add-see": progress["add-see"] };
  assert.deepEqual(E.nextSkill("math", progress, [], 101), { skill: "add-see", comeback: true });
});

/** Plays whole weeks with a pretend child, to see the plan behave over time. */
function play(child: (item: E.Item, night: number) => E.Diagnosis, nights: number) {
  const rng = seeded(7);
  let progress: E.Progress = {};
  const perNight: E.LogEntry[][] = [];
  for (let n = 0; n < nights; n++) {
    const log: E.LogEntry[] = [];
    for (const strand of E.SESSION_PLAN) {
      const { skill, comeback } = E.nextSkill(strand, progress, log, n);
      const item = E.makeItem(skill, progress[skill]?.level ?? 1, log.map((e) => e.key), rng);
      const d = child(item, n);
      progress = { ...progress, [skill]: E.applyResult(progress[skill], { day: n, ok: d.correct, finding: d.finding }) };
      log.push({ skill, key: E.itemKey(item), ok: d.correct, finding: d.finding, comeback });
    }
    perNight.push(log);
  }
  return { progress, perNight };
}

test("a child who knows it all climbs fast; a child who guesses stays on the first rung", () => {
  const strong = play(() => ({ correct: true, finding: "knew-it" }), 14);
  for (const strand of ["math", "read", "write"] as E.Strand[]) {
    const ladder = E.LADDERS[strand];
    assert.ok(E.isRemembered(strong.progress[ladder[ladder.length - 1]]), `${strand} top rung`);
  }
  // Placement: on the first night a strong child is already past the first few rungs.
  const firstNight = strong.perNight[0].filter((e) => E.strandOf(e.skill) === "math").map((e) => E.LADDERS.math.indexOf(e.skill));
  assert.ok(Math.max(...firstNight) >= 3, String(firstNight));
  const guesser = play(() => ({ correct: false, finding: "guess" }), 5);
  assert.ok(guesser.perNight.flat().every((e) => ["count", "sounds-2", "first-sound", "write-letter"].includes(e.skill)));
  assert.ok(guesser.perNight.every((log) => log.some((e) => e.skill === "first-sound")), "stuck on sounds: try another way in");
});

test("one stuck skill doesn't hold up the others", () => {
  const { progress } = play(
    (item) => (item.skill === "sounds-2" ? { correct: false, finding: "whole-word" } : { correct: true, finding: "count-on" }),
    10
  );
  assert.ok(E.isRemembered(progress["make-ten"]));
  assert.ok(E.isSolid(progress["first-letter"]));
  assert.equal(E.isSolid(progress["sounds-2"]), false);
});

test("a letter turned round comes back the next day, and never holds a child back", () => {
  const before: E.SkillState = { recent: [{ day: 99, ok: true, finding: "knew-it" }, { day: 99, ok: true, finding: "knew-it" }], level: 2, step: -1, due: 100 };
  const after = E.applyResult(before, { day: 100, ok: false, finding: "mirror" });
  assert.deepEqual([after.level, after.step, after.due, after.recent.length], [2, -1, 101, 3]);
  assert.equal(E.isSolid(E.applyResult(E.applyResult(after, { day: 101, ok: true, finding: "knew-it" }), { day: 101, ok: true, finding: "knew-it" })), true);
  // Knows everything else, and turns every b and d round, for two weeks.
  const turns = (item: E.Item): E.Diagnosis => {
    if (item.kind === "letter" && /[bd]/.test(item.word.text[0])) return { correct: false, finding: "mirror" };
    if (item.kind === "spell" && /[bd]/.test(item.word.text)) return { correct: false, finding: "letter-reversal" };
    return { correct: true, finding: "knew-it" };
  };
  const { progress } = play(turns, 14);
  for (const strand of ["math", "read"] as E.Strand[]) assert.ok(E.isRemembered(progress[E.LADDERS[strand].at(-1)!]), strand);
});

test("does it start with b or d: both are there, and one letter that is neither", () => {
  const rng = seeded(3);
  const used: string[] = [];
  const letters = new Set<string>();
  for (let i = 0; i < 8; i++) {
    const item = E.turnItem("b", used, rng);
    assert.ok(item.kind === "letter" && /^[bd]/.test(item.word.text), E.itemKey(item));
    assert.ok(item.options.includes("b") && item.options.includes("d") && item.options.length === 3);
    assert.ok(!item.options.some((x) => "pq".includes(x)), item.options.join(" "));
    assert.ok(!used.includes(E.itemKey(item)));
    used.push(E.itemKey(item));
    letters.add(item.word.text[0]);
  }
  assert.equal(letters.size, 2);
});

test("a child who starts higher up is taken to know what is below, until they miss", () => {
  const rung = (id: E.SkillId) => E.LADDERS.read.indexOf(id);
  const miss = (skill: E.SkillId): E.LogEntry => ({ skill, key: "x", ok: false, finding: "first-letter-only", comeback: false });
  const right: E.Progress = { "read-word": { recent: [{ day: 100, ok: true, finding: "knew-it" }], level: 1, step: -1, due: null } };
  assert.equal(E.frontier("read", right), "read-word");
  // Three misses where nothing below was ever tried: not one rung down but halfway.
  const wrong: E.Progress = { "read-word": E.applyResult(undefined, { day: 100, ok: false, finding: "first-letter-only" }) };
  const down = E.nextSkill("read", wrong, [miss("read-word"), miss("read-word"), miss("read-word")], 100).skill;
  assert.equal(rung(down), Math.floor(rung("read-word") / 2));
  // What is far ahead of them waits, also when it is due.
  const ahead: E.Progress = { count: { recent: [{ day: 99, ok: false, finding: "guess" }], level: 1, step: -1, due: 100 }, "add-20": { recent: [{ day: 99, ok: false, finding: "guess" }], level: 1, step: -1, due: 100 } };
  const log: E.LogEntry[] = [{ skill: "count", key: "y", ok: true, finding: "count-all", comeback: true }];
  assert.equal(E.nextSkill("math", ahead, log, 100).skill, "count");
});

test("one more: touching only the one that came is not counting from one", () => {
  const item = { kind: "step", skill: "one-more", n: 6, show: "dots" } as Extract<E.Item, { kind: "step" }>;
  assert.equal(E.diagnoseStep(item, taps(6, 1), 7, 9000).finding, "count-all");
  assert.equal(E.diagnoseStep(item, taps(0, 1), 7, 9000).finding, "in-head");
});

test("writing: losing the path is not reported as writing backwards", () => {
  assert.equal(E.diagnoseWriting([{ startedAt: 0, reversed: 0, lost: true }]).finding, "lost-path");
  assert.equal(E.diagnoseWriting([{ startedAt: 0, reversed: 3, lost: true }]).finding, "backwards");
  assert.equal(E.diagnoseWriting([{ startedAt: 0, reversed: 0, lost: false }]).correct, true);
});
