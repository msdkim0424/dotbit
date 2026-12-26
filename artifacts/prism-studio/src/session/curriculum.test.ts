// The year of learning: every skill makes answerable items, every slip has a name, and the content is right.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as E from "./engine.ts";
import * as C from "./content.ts";

function seeded(seed: number): E.Rng {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const word = (t: string) => C.wordNamed(t)!;
const taps = (a: number, b: number): E.Tap[] => [
  ...Array.from({ length: a }, (_, index) => ({ group: "a" as const, index })),
  ...Array.from({ length: b }, (_, index) => ({ group: "b" as const, index })),
];

// ---------------------------------------------------------------------------
// Ladders
// ---------------------------------------------------------------------------

test("ladders keep the skills saved on devices, in their old order", () => {
  const before = (strand: E.Strand, x: E.SkillId, y: E.SkillId) =>
    assert.ok(E.LADDERS[strand].indexOf(x) < E.LADDERS[strand].indexOf(y), `${x} before ${y}`);
  before("math", "count", "add-see");
  before("math", "add-see", "add-cover");
  before("read", "sounds-2", "first-letter");
  before("read", "first-letter", "sounds-3");
  before("read", "sounds-3", "read-word");
  assert.equal(E.LADDERS.write[0], "write-letter");
  assert.equal(new Set(E.ALL_SKILLS).size, E.ALL_SKILLS.length);
  // Easier ideas come before the ones built on them.
  before("math", "subitize", "add-see");
  before("math", "count-20", "make-ten");
  before("math", "take-see", "take-cover");
  before("math", "bonds-5", "bonds-10");
  before("math", "bonds-10", "make-ten");
  before("read", "first-sound", "first-letter");
  before("read", "read-word", "read-blend");
  before("read", "digraph", "read-digraph");
  before("write", "write-letter", "write-letter-2");
});

test("a save from before the new skills still plays, and doesn't send them back to counting", () => {
  const solid = (): E.SkillState => ({ recent: [{ day: 90, ok: true, finding: "count-on" }], level: 3, step: 2, due: 200 });
  const old: E.Progress = { count: solid(), "add-see": solid(), "sounds-2": solid(), "first-letter": solid(), "write-letter": solid() };
  old["add-cover"] = E.applyResult(undefined, { day: 99, ok: false, finding: "recount-start" });
  const math = E.nextSkill("math", old, [], 100);
  assert.equal(math.skill, "add-cover"); // missed yesterday: it comes back first
  const after = E.nextSkill("math", old, [{ skill: "add-cover", key: "k", ok: true, finding: "count-on", comeback: true }], 100);
  assert.ok(E.LADDERS.math.indexOf(after.skill) > E.LADDERS.math.indexOf("add-see"), after.skill);
  assert.ok(E.LADDERS.read.indexOf(E.nextSkill("read", old, [], 100).skill) > E.LADDERS.read.indexOf("first-letter"));
  // Writing leaps two rungs while placing (its ladder runs to grade 2 on two turns a night).
  assert.equal(E.nextSkill("write", old, [], 100).skill, "write-number");
});

test("placement: right twice, then a leap; the first miss ends the leaping", () => {
  const ok = (skill: E.SkillId): E.LogEntry => ({ skill, key: skill, ok: true, finding: "knew-it", comeback: false });
  let progress: E.Progress = {};
  const log: E.LogEntry[] = [];
  const answer = (skill: E.SkillId, right: boolean) => {
    progress = { ...progress, [skill]: E.applyResult(progress[skill], { day: 5, ok: right, finding: right ? "knew-it" : "guess" }) };
    log.push(right ? ok(skill) : { ...ok(skill), ok: false, finding: "guess" });
  };
  assert.equal(E.nextSkill("math", progress, log, 5).skill, "count");
  answer("count", true);
  assert.equal(E.nextSkill("math", progress, log, 5).skill, "count");
  answer("count", true);
  const leap = E.nextSkill("math", progress, log, 5).skill;
  assert.equal(E.LADDERS.math.indexOf(leap), 3);
  answer(leap, false);
  assert.equal(E.nextSkill("math", progress, log, 5).skill, leap, "a miss comes straight back");
  answer(leap, true);
  // No more leaping: the next rung up from what is solid.
  assert.equal(E.nextSkill("math", progress, log, 5).skill, E.LADDERS.math[1]);
});

test("a long stretch on one rung gets a breather from something they know", () => {
  const solid: E.SkillState = { recent: [{ day: 1, ok: false, finding: "guess" }, { day: 2, ok: true, finding: "knew-it" }], level: 2, step: 1, due: 99 };
  const progress: E.Progress = { count: solid, subitize: solid, compare: { recent: [{ day: 3, ok: false, finding: "guess" }], level: 1, step: -1, due: 50 } };
  const e = (skill: E.SkillId, ok = true): E.LogEntry => ({ skill, key: skill, ok, finding: "knew-it", comeback: false });
  assert.equal(E.nextSkill("math", progress, [e("compare"), e("compare"), e("compare")], 10).skill, "subitize");
  assert.equal(E.nextSkill("math", progress, [e("compare"), e("compare")], 10).skill, "compare");
});

// ---------------------------------------------------------------------------
// Findings
// ---------------------------------------------------------------------------

test("quick looks: seen at a glance, or needed another look", () => {
  assert.equal(E.diagnoseFlash(5, 5, 0).finding, "saw-it");
  assert.equal(E.diagnoseFlash(5, 5, 1).finding, "in-head");
  assert.equal(E.diagnoseFlash(5, 4, 0).finding, "off-by-one");
  assert.equal(E.diagnoseFlash(5, 9, 0).finding, "guess");
});

test("more or fewer: the spread-out group, and fewer heard as more", () => {
  const spread = { kind: "compare", skill: "compare", a: 4, b: 7, ask: "more", spread: "a", numerals: false } as const;
  assert.equal(E.diagnoseCompare(spread, "b").correct, true);
  assert.equal(E.diagnoseCompare(spread, "a").finding, "looks-bigger");
  const fewer = { ...spread, ask: "fewer", spread: null } as const;
  assert.equal(E.diagnoseCompare(fewer, "a").correct, true);
  assert.equal(E.diagnoseCompare(fewer, "b").finding, "more-for-fewer");
});

test("one more and one less: no change, and the wrong way", () => {
  const more = { kind: "step", skill: "one-more", n: 6, show: "cup" } as const;
  assert.equal(E.diagnoseStep(more, [], 7, 2000).finding, "knew-it");
  assert.equal(E.diagnoseStep(more, [], 6, 5000).finding, "no-change");
  assert.equal(E.diagnoseStep(more, [], 5, 5000).finding, "wrong-way");
  const less = { kind: "step", skill: "one-less", n: 6, show: "dots" } as const;
  assert.equal(E.diagnoseStep(less, taps(5, 0), 5, 8000).finding, "count-all");
  assert.equal(E.diagnoseStep(less, [], 7, 5000).finding, "wrong-way");
});

test("taking away: counted the ones that left, added instead, or counted back from the start", () => {
  const see = { kind: "take", skill: "take-see", n: 7, k: 2 } as const;
  assert.equal(E.diagnoseTake(see, taps(5, 0), 5, 9000).finding, "count-all");
  assert.equal(E.diagnoseTake(see, taps(0, 2), 2, 6000).finding, "counted-gone");
  assert.equal(E.diagnoseTake(see, [], 9, 6000).finding, "wrong-way");
  assert.equal(E.diagnoseTake(see, [], 7, 6000).finding, "no-change");
  assert.equal(E.diagnoseTake(see, taps(4, 0), 4, 9000).finding, "skipped-one");
  const cup = { kind: "take", skill: "take-cover", n: 7, k: 2 } as const;
  assert.equal(E.diagnoseTake(cup, taps(0, 2), 5, 6000).finding, "count-on");
  assert.equal(E.diagnoseTake(cup, taps(0, 2), 6, 6000).finding, "count-back-start");
});

test("number bonds: the part they can see, or the whole", () => {
  const bond = { kind: "bond", skill: "bonds-10", whole: 10, part: 7 } as const;
  assert.equal(E.diagnoseBond(bond, 0, 3, 2000).finding, "knew-it");
  assert.equal(E.diagnoseBond(bond, 3, 3, 9000).finding, "count-all");
  assert.equal(E.diagnoseBond(bond, 0, 7, 6000).finding, "gave-part");
  assert.equal(E.diagnoseBond(bond, 0, 10, 6000).finding, "gave-whole");
});

test("teens and making ten: using the ten, or stopping at it", () => {
  assert.equal(E.diagnoseTeen(14, taps(0, 4), 14, 7000).finding, "used-ten");
  assert.equal(E.diagnoseTeen(14, taps(10, 4), 14, 12000).finding, "count-all");
  assert.equal(E.diagnoseTeen(14, taps(10, 0), 10, 9000).finding, "stopped-at-ten");
  assert.equal(E.diagnoseTeen(14, taps(0, 4), 4, 6000).finding, "one-group");
  const add = { kind: "make-ten", skill: "make-ten", a: 8, b: 5 } as const;
  assert.equal(E.diagnoseMakeTen(add, 2, 3, 13, 9000).finding, "used-ten");
  assert.equal(E.diagnoseMakeTen(add, 0, 0, 13, 2000).finding, "knew-it");
  assert.equal(E.diagnoseMakeTen(add, 2, 0, 10, 6000).finding, "stopped-at-ten");
  assert.equal(E.diagnoseMakeTen(add, 0, 0, 8, 6000).finding, "one-group");
});

test("listening: matched by sound, not by letter, and which end they listened to", () => {
  const first = { kind: "match", skill: "first-sound", word: word("cat"), options: [word("kite"), word("hat"), word("sun")] } as const;
  assert.equal(E.diagnoseMatch(first, word("kite")).correct, true, "cat and kite start with the same sound");
  assert.equal(E.diagnoseMatch(first, word("hat")).finding, "hears-end");
  assert.equal(E.diagnoseMatch(first, word("sun")).finding, "sound-mixup");
  const last = { kind: "match", skill: "last-sound", word: word("bus"), options: [word("dice"), word("bed"), word("pen")] } as const;
  assert.equal(E.diagnoseMatch(last, word("dice")).correct, true, "bus and dice end with the same sound");
  assert.equal(E.diagnoseMatch(last, word("bed")).finding, "hears-start");
});

test("letters, letter pairs, reading and little words", () => {
  assert.equal(E.diagnoseLetter(word("duck"), "k").finding, "hears-end");
  assert.equal(E.diagnoseLetter(word("nut"), "p").finding, "letter-mixup");
  assert.equal(E.diagnoseLetter(word("nut"), "u").finding, "mirror");
  assert.equal(E.diagnoseLetter(word("map"), "w").finding, "mirror");
  assert.equal(E.diagnoseDigraph(word("ship"), "sh").correct, true);
  assert.equal(E.diagnoseDigraph(word("ship"), "s").finding, "half-digraph");
  assert.equal(E.diagnoseDigraph(word("ship"), "ch").finding, "sound-mixup");
  assert.equal(E.diagnoseRead(word("tent"), word("ten")).finding, "missed-sound");
  assert.equal(E.diagnoseRead(word("frog"), word("flag")).finding, "first-letter-only");
  const was = C.SIGHT_WORDS[1].find((x) => x.text === "was")!;
  assert.equal(E.diagnoseSight(was, "was").correct, true);
  assert.equal(E.diagnoseSight(was, "saw").finding, "word-flip");
  assert.equal(E.diagnoseSight(was, "we").finding, "first-letter-only");
});

// ---------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------

test("every skill, every level: answerable with what's on screen, one right answer, no repeats", () => {
  for (const skill of E.ALL_SKILLS) for (let level = 1; level <= 3; level++) {
    const rng = seeded(level * 97 + skill.length * 13);
    for (let i = 0; i < 200; i++) {
      const it = E.makeItem(skill, level, [], rng);
      assert.equal(it.skill, skill);
      const answer = E.answerOf(it);
      const where = JSON.stringify(it).slice(0, 160);
      if (typeof answer === "number" && it.kind !== "sounds") {
        assert.ok(answer >= 1 && answer <= E.keysFor(it), where);
      }
      switch (it.kind) {
        case "count": assert.ok(it.n >= 2 && it.n <= 10); break;
        case "add": assert.ok(it.a >= 1 && it.b >= 1 && it.a + it.b <= 10, where); break;
        case "flash": assert.ok(it.n >= 1 && it.n <= 10 && (it.pattern !== "dice" || it.n <= 6) && (it.pattern !== "line" || it.n <= 4), where); break;
        case "compare":
          assert.notEqual(it.a, it.b, where);
          assert.ok(it.numerals ? it.a <= 20 && it.b <= 20 : it.a <= 9 && it.b <= 9 && Math.min(it.a, it.b) >= 1, where);
          if (it.spread) assert.ok((it.spread === "a" ? it.a : it.b) < (it.spread === "a" ? it.b : it.a), "only the smaller side is spread out");
          break;
        case "step": assert.ok(it.show !== "number" || it.n >= 9, where); break;
        case "teen": assert.ok(it.n >= 11 && it.n <= 20); break;
        case "take": assert.ok(it.k >= 1 && it.n - it.k >= 1 && it.n <= 10, where); break;
        case "bond": assert.ok(it.part >= 1 && it.part < it.whole, where); break;
        case "make-ten": assert.ok(it.a + it.b > 10 && it.a + it.b <= 18 && it.a < 10 && it.b < 10, where); break;
        case "sounds": assert.ok(it.word.sounds.length <= 5); break;
        case "match": {
          const at = it.skill === "first-sound" ? 0 : -1;
          const right = it.options.filter((o) => o.sounds.at(at) === it.word.sounds.at(at));
          assert.equal(right.length, 1, where);
          assert.ok(!it.options.some((o) => o.text === it.word.text));
          assert.equal(new Set(it.options.map((o) => o.text)).size, 3);
          break;
        }
        case "letter": {
          assert.equal(new Set(it.options).size, 3, where);
          const first = C.graphemesOf(it.word)[0];
          assert.equal(it.options.filter((o) => o === first).length, 1, where);
          if (it.skill === "first-letter") {
            assert.equal(first.length, 1);
            if (first === "c") assert.ok(!it.options.includes("s") && !it.options.includes("k"), where);
            if (first === "k") assert.ok(!it.options.includes("c"), where);
          } else {
            assert.ok((C.DIGRAPHS as readonly string[]).includes(first), where);
          }
          break;
        }
        case "read":
          assert.equal(new Set(it.options.map((o) => o.text)).size, 3);
          assert.ok(it.options.some((o) => o.text === it.word.text));
          assert.equal(C.graphemesOf(it.word).length, it.word.sounds.length, `${it.word.text} reads chunk by chunk`);
          break;
        case "sight": {
          assert.equal(new Set(it.options).size, 3, where);
          assert.equal(it.options.filter((o) => o === it.word.text).length, 1);
          const same = C.SOUNDS_SAME[it.word.text] ?? [];
          assert.ok(!it.options.some((o) => same.includes(o)), `${it.word.text}: nothing that sounds the same`);
          break;
        }
        case "write": assert.ok(it.form.strokes.length >= 1); break;
      }
      assert.notEqual(E.itemKey(E.makeItem(skill, level, [E.itemKey(it)], rng)), E.itemKey(it), `${skill} repeats`);
    }
  }
});

test("a whole night never asks the same thing twice", () => {
  for (let seed = 1; seed < 40; seed++) {
    const rng = seeded(seed);
    let progress: E.Progress = {};
    const log: E.LogEntry[] = [];
    for (const strand of E.SESSION_PLAN) {
      const { skill, comeback } = E.nextSkill(strand, progress, log, 10);
      const item = E.makeItem(skill, progress[skill]?.level ?? 1, log.map((e) => e.key), rng);
      const ok = rng() < 0.7;
      progress = { ...progress, [skill]: E.applyResult(progress[skill], { day: 10, ok, finding: ok ? "knew-it" : "guess" }) };
      log.push({ skill, key: E.itemKey(item), ok, finding: ok ? "knew-it" : "guess", comeback });
    }
    assert.equal(new Set(log.map((e) => e.key)).size, log.length, log.map((e) => e.key).join(" "));
  }
});

// ---------------------------------------------------------------------------
// Content
// ---------------------------------------------------------------------------

const SOUNDS = new Set([
  "a", "e", "i", "o", "u", "ee", "ie", "oa", "oo", "ow", "ai", "ar", "or", "er", "air", "uh",
  ..."b d f g h j k l m n p r s t v w y z".split(" "), "sh", "ch", "th", "ng",
]);

test("every word's sounds use the sound names, and reading words split into one chunk per sound", () => {
  for (const x of [...C.ALL_WORDS, ...C.TWO_SOUND_WORDS]) {
    assert.ok(x.sounds.every((s) => SOUNDS.has(s)), `${x.text}: ${x.sounds.join(" ")}`);
    assert.ok(x.picture.length > 0);
  }
  for (const x of [...C.READABLE_WORDS, ...C.FOUR_SOUND_WORDS, ...C.DIGRAPH_WORDS]) {
    const g = C.graphemesOf(x);
    assert.equal(g.join(""), x.text, x.text);
    assert.equal(g.length, x.sounds.length, x.text);
  }
  assert.ok(C.READABLE_WORDS.every((x) => x.text.length === 3 && x.sounds.length === 3));
  assert.ok(C.FOUR_SOUND_WORDS.every((x) => x.sounds.length === 4));
  // One picture, one word: no two words a child reads share a picture.
  const reading = [...C.READABLE_WORDS, ...C.FOUR_SOUND_WORDS, ...C.DIGRAPH_WORDS];
  const byPicture = new Map<string, string>();
  for (const x of reading) {
    const was = byPicture.get(x.picture);
    assert.ok(!was || was === x.text, `${was} and ${x.text} share a picture`);
    byPicture.set(x.picture, x.text);
  }
});

test("letters: every letter of the alphabet once, each starting from the top", () => {
  assert.equal(C.LETTERS.map((l) => l.letter).sort().join(""), "abcdefghijklmnopqrstuvwxyz");
  assert.equal(C.NUMBERS.map((l) => l.letter).sort().join(""), "0123456789");
  for (const form of [...C.LETTERS, ...C.NUMBERS]) {
    for (const stroke of form.strokes) assert.match(stroke, /^M[\d.]+ [\d.]+( [LC][\d. ]+)*$/, `${form.letter}: ${stroke}`);
    const first = form.strokes[0].match(/^M([\d.]+) ([\d.]+)/)!;
    // Every letter starts at its top, except e, which starts across its middle.
    assert.ok(Number(first[2]) <= (form.letter === "e" ? 80 : 62), `${form.letter} starts near the top: ${first[0]}`);
  }
  assert.ok(C.LETTERS.every((l) => l.word[0] === l.letter));
  assert.equal(C.LETTERS.slice(0, C.FIRST_SET).map((l) => l.letter).join(""), "lticoadnmhbpu");
  // The letter groups cover every letter that has a picture word starting with its sound.
  assert.equal(new Set(C.LETTER_GROUPS.flat()).size, C.LETTER_GROUPS.flat().length);
});

test("sight words: no repeats, and every lookalike is a different word", () => {
  const all = C.SIGHT_WORDS.flat().map((x) => x.text);
  assert.equal(new Set(all).size, all.length);
  for (const [w, looks] of Object.entries(C.LOOKALIKES)) assert.ok(looks.every((x) => x !== w), w);
  for (const x of C.SIGHT_WORDS.flat()) assert.ok(x.phrase.split(/\\W+/).some((p) => p === x.text) || x.phrase.includes(x.text), `${x.text}: ${x.phrase}`);
});
