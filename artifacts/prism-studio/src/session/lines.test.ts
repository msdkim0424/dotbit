import assert from "node:assert/strict";
import { test } from "node:test";
import type { Finding, LogEntry } from "./engine.ts";
import type { Item } from "./engine.ts";
import { ALL_SKILLS, answerOf, makeItem } from "./engine.ts";
import { askLine, hintLine, lambPoint, noteAsText, parentNote, togetherLine } from "./lines.ts";

const e = (over: Partial<LogEntry>): LogEntry => ({ skill: "add-cover", key: "k", ok: true, finding: "count-on", comeback: false, ...over });
const base = { child: "Mina", minutes: 9, gained: [] };
const text = (n: ReturnType<typeof parentNote>) => n.points.map((p) => p.text).join(" ");

test("the note only calls adding on new when they used to count everything", () => {
  assert.match(text(parentNote({ ...base, log: [e({})], addedBefore: "all" })), /Started adding on/);
  assert.match(text(parentNote({ ...base, log: [e({})], addedBefore: null })), /Already adds on/);
  assert.doesNotMatch(text(parentNote({ ...base, log: [e({})], addedBefore: "on" })), /adding on from a number instead/);
});

test("the note picks the slip that happened most, with something to do about it", () => {
  const log = [e({ ok: false, finding: "guess" }), e({ ok: false, finding: "two-chunks" }), e({ ok: false, finding: "two-chunks" })];
  const note = parentNote({ ...base, log, addedBefore: null });
  assert.deepEqual(note.points.map((p) => p.label), ["Going well", "Still tricky", "Try this tomorrow"]);
  assert.match(text(note), /m-ap/);
});

test("what a parent asked Nora to look for comes first, and the note doesn't say it twice", () => {
  const saw = { who: "deb", night: 1, chances: 3, did: 2 } as const;
  const look = { point: { label: "Does Mina mix up b and d?", text: "Twice.", saw }, tip: "Write it big.", shows: ["mirror", "letter-reversal"] as Finding[] };
  const log = [e({ skill: "first-letter", ok: false, finding: "mirror" }), e({ skill: "first-letter", ok: false, finding: "mirror" }), e({})];
  const note = parentNote({ ...base, log, addedBefore: null, look });
  assert.deepEqual(note.points.map((p) => [p.label, p.saw]), [["Does Mina mix up b and d?", saw], ["Going well", undefined], ["Try this tomorrow", undefined]]);
  assert.match(noteAsText(note), /\nDoes Mina mix up b and d\? Twice\.\nGoing well: /);
  // It didn't happen, so the note says what else was tricky.
  const other = parentNote({ ...base, log: [e({ ok: false, finding: "two-chunks" })], addedBefore: null, look: { ...look, tip: null } });
  assert.deepEqual(other.points.map((p) => p.label), ["Does Mina mix up b and d?", "Going well", "Still tricky", "Try this tomorrow"]);
});

test("the note has the lamb on the night a coat is full, and only then", () => {
  assert.deepEqual([1, 24, 26, 49].flatMap((nights) => lambPoint("Mina", nights)), []);
  assert.deepEqual(lambPoint("Mina", 50), [
    { label: "A new lamb", text: "That was bead number 50, and Nora gave her whole coat to a lamb. Ask Mina what it is called." },
  ]);
});

test("the buddy never says the answer", () => {
  const counting: Finding[] = ["double-count", "skipped-one", "off-by-one", "guess"];
  const adding: Finding[] = [...counting, "one-group", "only-visible", "recount-start"];
  const slips: Record<Item["kind"], Finding[]> = {
    count: counting,
    add: adding,
    flash: ["off-by-one", "guess"],
    compare: ["looks-bigger", "more-for-fewer", "guess"],
    step: ["no-change", "wrong-way", "off-by-one", "guess"],
    teen: [...counting, "one-group", "stopped-at-ten"],
    take: [...counting, "no-change", "wrong-way", "counted-gone", "count-back-start"],
    bond: ["gave-part", "gave-whole", "off-by-one", "guess"],
    "make-ten": ["stopped-at-ten", "one-group", "off-by-one", "guess"],
    read: ["first-letter-only", "end-only", "picture-guess", "missed-sound"],
    letter: ["hears-end", "mirror", "letter-mixup", "half-digraph", "sound-mixup"],
    sounds: ["whole-word", "two-chunks", "missed-sound", "extra-sound"],
    match: ["hears-end", "hears-start", "sound-mixup"],
    sight: ["word-flip", "first-letter-only", "guess"],
    write: ["starts-low", "backwards", "lost-path"],
    // Grade 1-2 writing
    capital: ["starts-low", "backwards", "lost-path"],
    "sound-letter": ["letter-reversal", "sound-mixup", "wrong-letter", "starts-low", "backwards", "lost-path"],
    spell: ["letter-reversal", "half-digraph", "phonetic-but-wrong", "wrong-vowel", "missed-sound", "letter-order", "wrong-letter"],
    "pick-spelling": ["phonetic-but-wrong", "wrong-vowel", "letter-order"],
    "build-sentence": ["no-full-stop", "no-capital", "small-i", "word-order"],
    "fix-sentence": ["no-capital", "no-full-stop", "small-i"],
    cloze: ["meaning-miss", "grammar-slip", "sound-alike"],
    // Grade 1-2 math
    double: ["double-only", "one-group", "double-count", "skipped-one", "off-by-one", "guess"],
    "add-20": ["recount-start", "one-group", "double-count", "off-by-one", "guess"],
    "take-20": ["wrong-way", "no-change", "counted-gone", "smaller-from-bigger", "count-back-start", "off-by-one", "guess"],
    missing: ["gave-whole", "gave-part", "added-all", "off-by-one", "guess"],
    story: ["wrong-operation", "no-change", "counted-gone", "one-group", "double-count", "skipped-one", "off-by-one", "guess"],
    place: ["reversed-digits", "counted-tens-as-ones", "off-by-ten", "off-by-one", "guess"],
    "compare-2d": ["looked-at-ones", "more-for-fewer", "guess"],
    skip: ["counted-by-ones", "wrong-step", "guess"],
    "ten-more": ["changed-ones", "wrong-way", "no-change", "off-by-one", "guess"],
    "add-2d": ["no-regroup", "counted-tens-as-ones", "off-by-ten", "off-by-one", "guess"],
    "take-2d": ["smaller-from-bigger", "no-regroup", "wrong-way", "no-change", "off-by-ten", "off-by-one", "guess"],
    clock: ["swapped-hands", "between-hours", "half-mixup", "off-by-one", "guess"],
    coins: ["counted-coins", "coin-mixup", "skipped-one", "off-by-one", "guess"],
    shape: ["turned-shape", "shape-mixup", "double-count", "skipped-one", "off-by-one", "guess"],
    // Grade 1-2 reading
    decode: ["ng-nk-mixup", "ignored-silent-e", "first-vowel-only", "vowel-mixup", "ignored-r", "first-part-only", "last-part-only", "missed-sound", "first-letter-only", "end-only", "guessed-word"],
    phrase: ["missed-s", "read-half", "first-letter-only", "end-only", "guessed-word"],
    question: ["wrong-question", "detail-mixup", "not-in-text"],
    rhyme: ["spelling-not-sound", "hears-start", "near-rhyme", "guessed-word"],
    fit: ["dropped-ending", "wrong-ending"],
    order: ["swapped-roles", "not-a-sentence"],
  };
  for (const skill of ALL_SKILLS) for (let i = 0; i < 150; i++) {
    const item = makeItem(skill, 1 + (i % 3), []);
    const lines = [askLine(item), togetherLine(item), ...slips[item.kind].map((f) => hintLine(f, item))];
    for (const said of lines) assert.ok(said.length > 0 && !said.includes("undefined"), `${skill}: ${said}`);
    const all = lines.join(" ").toLowerCase();
    if (item.kind === "read") assert.ok(!new RegExp(`\\b${item.word.text}\\b`).test(all), item.word.text);
    const answer = answerOf(item);
    // Numbers the question itself gives (5 in "5 were in the cup") may be said, even when they happen to equal the answer.
    const given = item.kind === "take" ? [item.n, item.k] : item.kind === "step" ? [item.n] : item.kind === "bond" ? [item.whole] : math2Given(item);
    if (typeof answer === "number" && item.kind !== "sounds" && !given.includes(answer)) {
      assert.doesNotMatch(all, new RegExp(`\\b${answer}\\b`), `${skill}: ${all}`);
    }
    if (item.kind === "letter") assert.ok(!all.includes(`"${answerOf(item)}"`));
  }
});

test("every slip the engine can find has a hint, and the sticky ones have something to try at home", () => {
  const note = parentNote({
    child: "Rafi",
    minutes: 10,
    log: [e({ ok: false, finding: "looks-bigger" }), e({ ok: false, finding: "looks-bigger" }), e({ ok: true, finding: "used-ten" })],
    gained: ["make-ten"],
    addedBefore: null,
  });
  assert.match(text(note), /spread-out/);
  assert.match(text(note), /making a ten/);
});

// Grade 1-2 math: the numbers each question says out loud.
function math2Given(item: Item): number[] {
  switch (item.kind) {
    case "double": case "add-20": case "story": case "add-2d": case "take-2d": return [item.a, item.b];
    case "take-20": return [item.n, item.k];
    case "missing": return [item.a, item.whole];
    case "place": case "ten-more": return [item.n];
    case "skip": return item.shown;
    default: return [];
  }
}
