// Grade 1-2 reading: every new rung makes answerable items, every slip has a name, and every word a child
// reads uses only letter chunks taught by then.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as E from "./engine.ts";
import * as C from "./content.ts";
import * as R from "./contentRead2.ts";
import { askLine, hintLine, parentNote, togetherLine } from "./lines.ts";

function seeded(seed: number): E.Rng {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const NEW = R.READ2_ORDER as readonly E.SkillId[];
const OLD_READ: E.SkillId[] = [
  "sounds-2", "first-sound", "first-letter", "sounds-3", "last-sound", "read-word", "sight-words", "digraph", "read-digraph", "read-blend",
];
const NEW_FINDINGS: E.Finding[] = [
  "ng-nk-mixup", "ignored-silent-e", "first-vowel-only", "vowel-mixup", "ignored-r", "first-part-only", "last-part-only",
  "guessed-word", "missed-s", "read-half", "near-rhyme", "spelling-not-sound", "dropped-ending", "wrong-ending",
  "swapped-roles", "not-a-sentence", "wrong-question", "detail-mixup", "not-in-text",
];
const SOUNDS = new Set([
  "a", "e", "i", "o", "u", "ee", "ie", "oa", "oo", "ow", "ai", "ar", "or", "er", "air", "uh", "oi", "yoo",
  ..."b d f g h j k l m n p r s t v w y z".split(" "), "sh", "ch", "th", "ng",
]);

/** Every option of an item, with what picking it would show. */
function optionsOf(it: E.Item): { key: string; d: E.Diagnosis }[] {
  switch (it.kind) {
    case "decode": return it.options.map((o) => ({ key: o, d: E.diagnoseDecode(it.word, o) }));
    case "sight": return it.options.map((o) => ({ key: o, d: E.diagnoseSight(it.word, o) }));
    case "phrase": return it.options.map((o) => ({ key: o.map((p) => `${p.n} ${p.thing.text}`).join("+"), d: E.diagnosePhrase(it, o) }));
    case "question": return it.options.map((o) => ({ key: o.text, d: E.diagnoseQuestion(it, o) }));
    case "rhyme": return it.options.map((o) => ({ key: o.text, d: E.diagnoseRhyme(it.word, o) }));
    case "fit": return it.options.map((o) => ({ key: o, d: E.diagnoseFit(it, o) }));
    case "order": return it.options.map((o) => ({ key: o, d: E.diagnoseOrder(it, o) }));
    default: throw new Error(`not a grade 1-2 reading item: ${it.kind}`);
  }
}

/** What a child reads in an item: the words on screen. */
function textOf(it: E.Item): string[] {
  switch (it.kind) {
    case "decode": return it.options;
    case "phrase": return [it.text];
    case "question": return [...it.lines, it.question, ...it.options.map((o) => o.text)];
    case "rhyme": return [it.word.text, ...it.options.map((o) => o.text)];
    case "fit": return [it.before, it.after, ...it.options];
    case "order": return it.options;
    default: return [];
  }
}

function sample(skill: E.SkillId, level: number, n: number, seed = 1): E.Item[] {
  const rng = seeded(seed * 131 + level * 17 + NEW.indexOf(skill) * 7);
  return Array.from({ length: n }, () => E.makeItem(skill, level, [], rng));
}

const LEX = R.lexicon();
const pairsOf = (x: { sounds: string[]; graphemes: string[] }) => x.graphemes.map((g, i) => `${g}=${x.sounds[i]}`);

/** Why a word can't be read at this rung, or null when it can. */
function unreadable(word: string, rung: R.Read2Skill): string | null {
  const sightNow = new Set([...R.SIGHT_1_TO_3, ...(NEW.indexOf(rung) > NEW.indexOf("sight-words-2") ? R.SIGHT_4_TO_6 : [])]);
  if (sightNow.has(word)) return null;
  const x = LEX.get(word);
  if (!x) return `${word}: not in the word list`;
  const known = R.taughtBy(rung);
  const missing = pairsOf(x).filter((p) => !known.has(p));
  return missing.length ? `${word}: ${missing.join(", ")} not taught by ${rung}` : null;
}

// ---------------------------------------------------------------------------
// Ladder
// ---------------------------------------------------------------------------

test("the new rungs come after the old reading rungs, in teaching order, and nothing old moved", () => {
  assert.deepEqual(E.LADDERS.read.slice(0, OLD_READ.length), OLD_READ);
  assert.deepEqual(E.LADDERS.read.slice(OLD_READ.length), [...NEW]);
  for (const id of NEW) assert.equal(E.strandOf(id), "read");
  assert.equal(new Set(E.ALL_SKILLS).size, E.ALL_SKILLS.length);
  // Decoding comes before reading for meaning, and each pattern before the texts that use it.
  const before = (x: E.SkillId, y: E.SkillId) => assert.ok(E.LADDERS.read.indexOf(x) < E.LADDERS.read.indexOf(y), `${x} before ${y}`);
  before("read-blend", "read-ng-nk");
  before("read-magic-e", "read-teams-1");
  before("read-teams-1", "read-teams-2");
  before("read-teams-2", "read-r-vowels");
  before("sight-words-2", "read-sentence");
  before("read-sentence", "read-story");
  before("read-suffix", "read-compound");
});

test("an old save keeps working: progress on the old rungs carries the child on to the new ones", () => {
  const solid = (): E.SkillState => ({ recent: [{ day: 90, ok: true, finding: "read-it" }], level: 3, step: 2, due: 200 });
  const old: E.Progress = { "read-blend": solid(), "read-digraph": solid(), "sight-words": solid() };
  const next = E.nextSkill("read", old, [], 100).skill;
  assert.ok(NEW.includes(next), next);
  assert.equal(E.frontier("read", old), "read-ng-nk");
});

// ---------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------

test("every new skill, every level: one right answer among three, and every wrong one is named", () => {
  for (const skill of NEW) for (let level = 1; level <= 3; level++) {
    for (const it of sample(skill, level, 250)) {
      const where = `${skill} L${level}: ${JSON.stringify(it).slice(0, 200)}`;
      assert.equal(it.skill, skill, where);
      const opts = optionsOf(it);
      assert.equal(opts.length, 3, where);
      assert.equal(new Set(opts.map((o) => o.key)).size, 3, where);
      assert.equal(opts.filter((o) => o.d.correct).length, 1, where);
      const answer = E.answerOf(it);
      assert.ok(answer !== null, where);
      assert.ok(opts.every((o) => o.d.finding.length > 0), where);
      for (const o of opts.filter((x) => !x.d.correct)) assert.notEqual(o.d.finding, "read-it", where);
      if (it.kind === "decode") assert.ok(it.options.includes(it.word.text), where);
      if (it.kind === "question") {
        assert.ok(it.options.some((o) => o.text === it.answer.text), where);
        assert.equal(new Set(it.options.map((o) => o.picture)).size, 3, `${where}: two options share a picture`);
      }
    }
  }
});

test("no repeats within a night: a used item is never dealt again", () => {
  for (const skill of NEW) for (let level = 1; level <= 3; level++) {
    const rng = seeded(level * 31 + NEW.indexOf(skill));
    const used: string[] = [];
    for (let i = 0; i < 6; i++) {
      const it = E.makeItem(skill, level, used, rng);
      assert.ok(!used.includes(E.itemKey(it)), `${skill} L${level} repeats ${E.itemKey(it)}`);
      used.push(E.itemKey(it));
    }
  }
});

test("every new way of getting it wrong can happen with what is on screen", () => {
  const seen = new Set<E.Finding>();
  for (const skill of NEW) for (let level = 1; level <= 3; level++) {
    for (const it of sample(skill, level, 400, 3)) for (const o of optionsOf(it)) seen.add(o.d.finding);
  }
  for (const f of NEW_FINDINGS) assert.ok(seen.has(f), `${f} never comes up`);
});

test("the slips on words, by example", () => {
  const word = (skill: R.DecodeSkill, text: string) => R.DECODE_WORDS[skill].flat().find((x) => x.text === text)!;
  const f = (w: R.ReadWord, picked: string) => E.diagnoseDecode(w, picked).finding;
  assert.equal(f(word("read-magic-e", "kite"), "kit"), "ignored-silent-e");
  assert.equal(f(word("read-magic-e", "snake"), "snack"), "ignored-silent-e");
  assert.equal(f(word("read-magic-e", "slide"), "sled"), "vowel-mixup");
  assert.equal(f(word("read-teams-1", "goat"), "got"), "first-vowel-only");
  assert.equal(f(word("read-teams-1", "seal"), "sell"), "first-vowel-only");
  assert.equal(f(word("read-teams-1", "sheep"), "ship"), "vowel-mixup");
  assert.equal(f(word("read-teams-2", "light"), "lit"), "first-vowel-only");
  assert.equal(f(word("read-teams-2", "owl"), "oil"), "vowel-mixup");
  assert.equal(f(word("read-r-vowels", "cart"), "cat"), "ignored-r");
  assert.equal(f(word("read-r-vowels", "shark"), "shack"), "ignored-r");
  assert.equal(f(word("read-r-vowels", "star"), "stir"), "vowel-mixup");
  assert.equal(f(word("read-ng-nk", "think"), "thing"), "ng-nk-mixup");
  assert.equal(f(word("read-ng-nk", "skunk"), "sunk"), "missed-sound");
  assert.equal(f(word("read-compound", "cupcake"), "cup"), "first-part-only");
  assert.equal(f(word("read-compound", "cupcake"), "cake"), "last-part-only");
  assert.equal(f(word("read-compound", "rocket"), "pocket"), "end-only");
  assert.equal(f(word("read-ng-nk", "bell"), "zip"), "guessed-word");
  const home = { text: "home", sounds: ["h", "oa", "m"] };
  const rhyme = (text: string, sounds: string) => E.diagnoseRhyme(home, { text, sounds: sounds.split(" ") }).finding;
  assert.equal(rhyme("foam", "f oa m"), "read-it");
  assert.equal(rhyme("come", "k u m"), "spelling-not-sound");
  assert.equal(rhyme("hat", "h a t"), "hears-start");
  assert.equal(rhyme("boat", "b oa t"), "near-rhyme");
});

// ---------------------------------------------------------------------------
// Content
// ---------------------------------------------------------------------------

test("every word to decode: chunks spell it, one chunk per sound, real sound names, taught by its rung", () => {
  for (const [skill, groups] of Object.entries(R.DECODE_WORDS) as [R.DecodeSkill, R.ReadWord[][]][]) {
    assert.equal(groups.length, 3, skill);
    const known = R.taughtBy(skill);
    for (const x of groups.flat()) {
      assert.equal(R.spell(x.graphemes), x.text, x.text);
      assert.equal(x.graphemes.length, x.sounds.length, `${x.text}: ${x.graphemes.join(" ")} / ${x.sounds.join(" ")}`);
      assert.ok(x.sounds.every((s) => SOUNDS.has(s)), `${x.text}: ${x.sounds.join(" ")}`);
      const missing = pairsOf(x).filter((p) => !known.has(p));
      assert.deepEqual(missing, [], `${x.text} needs ${missing.join(", ")}, not taught by ${skill}`);
      if (x.parts) assert.equal(x.parts.join(""), x.text, x.text);
      assert.ok(x.picture.length > 0, x.text);
      assert.ok(x.traps.length >= 2, `${x.text}: needs at least two near misses`);
      assert.equal(new Set(x.traps).size, x.traps.length, x.text);
      assert.ok(x.traps.every((t) => /^[a-z]+$/.test(t) && t !== x.text), x.text);
    }
    // Each rung's new pattern really is in its words: a magic e rung full of short vowels teaches nothing.
    const fresh = new Set(R.TAUGHT[skill].map(([g, s]) => `${g}=${s}`));
    if (fresh.size) for (const x of groups.flat()) {
      assert.ok(pairsOf(x).some((p) => fresh.has(p)) || skill === "read-compound" || /(ll|ss)$/.test(x.text), `${x.text} doesn't use what ${skill} teaches`);
    }
    if (skill === "read-compound") assert.ok(groups.flat().every((x) => x.parts && x.parts.length === 2), "long words break in two");
  }
  const all = Object.values(R.DECODE_WORDS).flat(2);
  assert.equal(new Set(all.map((x) => x.text)).size, all.length, "a word is in only one rung");
  assert.ok(all.length >= 120, `${all.length} words`);
  // One picture, one word, across everything a child reads.
  const byPicture = new Map<string, string>();
  for (const x of [...C.READABLE_WORDS, ...C.FOUR_SOUND_WORDS, ...C.DIGRAPH_WORDS, ...all]) {
    const was = byPicture.get(x.picture);
    assert.ok(!was || was === x.text, `${was} and ${x.text} share a picture`);
    byPicture.set(x.picture, x.text);
  }
});

test("near misses use no spelling pattern a later rung teaches", () => {
  // The word list doesn't hold every near miss, so check their spelling for patterns not yet taught.
  const later: [R.Read2Skill, RegExp][] = [
    ["read-magic-e", /[aeiou][^aeiouwy]e$/], ["read-teams-1", /ee|ea|ai|ay|oa/], ["read-teams-2", /igh|oo|ou|oi|oy|ow/],
    ["read-r-vowels", /[aeiou]r/], ["read-compound", /^[^aeiou]*[aeiouy]+[^aeiou]+[aeiouy]+[^aeiou]*$/],
  ];
  const sight = new Set([...R.SIGHT_1_TO_3, ...R.SIGHT_4_TO_6]);
  const problems: string[] = [];
  for (const [skill, groups] of Object.entries(R.DECODE_WORDS)) {
    const at = R.READ2_ORDER.indexOf(skill as R.Read2Skill);
    for (const w of groups.flat()) for (const t of w.traps) {
      if (sight.has(t)) continue;
      for (const [rung, re] of later) {
        // "ow" in snow is taught with the first vowel teams; its cow sound comes later.
        if (rung === "read-teams-2" && /ow/.test(t) && !/igh|oo|ou|oi|oy/.test(t) && at >= R.READ2_ORDER.indexOf("read-teams-1")) continue;
        const shape = rung === "read-compound" ? t.replace(/([^aeiou])e$/, "$1") : t;
        if (R.READ2_ORDER.indexOf(rung) > at && re.test(shape)) problems.push(`${skill} ${w.text}: ${t} needs ${rung}`);
      }
    }
  }
  assert.deepEqual(problems, []);
});

test("the word list itself is right: chunks spell each word, one per sound", () => {
  for (const [text, x] of LEX) {
    assert.equal(R.spell(x.graphemes), text, text);
    assert.equal(x.graphemes.length, x.sounds.length, `${text}: ${x.graphemes.join(" ")} / ${x.sounds.join(" ")}`);
    assert.ok(x.sounds.flatMap((s) => s.split("+")).every((s) => SOUNDS.has(s)), `${text}: ${x.sounds.join(" ")}`);
  }
  // "Plain" words are worked out letter by letter, so nothing with a long vowel or an r after a vowel belongs there.
  for (const text of R.PLAIN) assert.doesNotMatch(text, /[aeiou]{2}|[aeiou]r|[aeiou][wy]|igh|[aeiou][^aeiou]e$|^[^aeiou]+$/, `${text} isn't plain`);
});

test("decodable texts: every word in a phrase, sentence, story, gap or rhyme is taught by that rung or known by sight", () => {
  const problems = new Set<string>();
  for (const skill of NEW) {
    if (["read-ng-nk", "read-magic-e", "read-teams-1", "read-teams-2", "read-r-vowels", "read-compound", "sight-words-2"].includes(skill)) continue;
    for (let level = 1; level <= 3; level++) for (const it of sample(skill, level, 300, 5)) {
      for (const word of textOf(it).flatMap(R.wordsOf)) {
        const why = unreadable(word, skill as R.Read2Skill);
        if (why) problems.add(why);
      }
    }
  }
  // Every story and every sentence part, not just the ones sampled.
  for (const story of R.STORIES.flat()) for (const word of [...story.lines, ...story.questions.map((q) => q.q)].flatMap(R.wordsOf)) {
    const why = unreadable(word, "read-story");
    if (why) problems.add(why);
  }
  assert.deepEqual([...problems], []);
});

test("stories: what a question asks about is in the story, and the first level has one of each kind of thing", () => {
  R.STORIES.forEach((level, L) => {
    assert.ok(level.length >= 5, `level ${L + 1} has ${level.length} stories`);
    for (const story of level) {
      const said = new Set(R.wordsOf(story.lines.join(" ")));
      assert.ok(story.lines.length >= 3 && story.lines.length <= 4, story.lines[0]);
      assert.ok(story.questions.length >= 2, story.lines[0]);
      for (const x of story.cast) assert.ok(said.has(x.text.toLowerCase()), `${x.text} is not in "${story.lines.join(" ")}"`);
      for (const q of story.questions) {
        assert.ok(story.cast.some((x) => x.text === q.answer), `${q.q} → ${q.answer}`);
        const kind = story.cast.find((x) => x.text === q.answer)!.type;
        assert.ok(q.q.toLowerCase().startsWith(kind), `"${q.q}" should start with ${kind}`);
        assert.ok(!R.wordsOf(q.q).includes(q.answer.toLowerCase()), `"${q.q}" gives away ${q.answer}`);
      }
      if (L === 0) {
        const types = story.cast.map((x) => x.type);
        assert.equal(new Set(types).size, types.length, `${story.lines[0]}: two of a kind at level 1`);
      } else {
        // Later levels: some question has a tempting second thing of the same kind.
        assert.ok(story.questions.some((q) => {
          const kind = story.cast.find((x) => x.text === q.answer)!.type;
          return story.cast.filter((x) => x.type === kind).length > 1;
        }), story.lines[0]);
      }
    }
  });
});

test("rhymes go by sound: exactly one option rhymes, and every lookalike looks like a rhyme but isn't one", () => {
  for (let level = 1; level <= 3; level++) for (const it of sample("read-rhyme", level, 300, 7)) {
    if (it.kind !== "rhyme") continue;
    const rime = E.rimeOf(it.word.sounds);
    assert.equal(it.options.filter((o) => E.rimeOf(o.sounds) === rime).length, 1, JSON.stringify(it));
    assert.ok(!it.options.some((o) => o.text === it.word.text));
  }
  const sounds = (text: string) => (LEX.get(text)?.sounds ?? R.SIGHT_SOUNDS[text])!;
  for (const t of R.RHYME_TRICKY) {
    assert.ok(sounds(t.word) && sounds(t.rhyme), t.word);
    assert.equal(E.rimeOf(sounds(t.word)), E.rimeOf(sounds(t.rhyme)), `${t.word} and ${t.rhyme} rhyme`);
    if (t.looks) {
      assert.notEqual(E.rimeOf(sounds(t.looks)), E.rimeOf(sounds(t.word)), `${t.looks} must not rhyme with ${t.word}`);
      assert.equal(E.spelledRime(t.looks), E.spelledRime(t.word), `${t.looks} should look like ${t.word}`);
    }
  }
  for (const family of R.RHYME_FAMILIES.flat()) {
    const rimes = new Set(family.map((x) => E.rimeOf(sounds(x))));
    assert.equal(rimes.size, 1, family.join(" "));
  }
});

test("endings are spelled right, and the sentence leaves only one that fits", () => {
  const v = (base: string) => R.VERBS.find((x) => x.base === base)!;
  const forms = (base: string) => (["s", "ing", "ed"] as R.Form[]).map((f) => R.formOf(v(base), f).text).join(" ");
  assert.equal(forms("jump"), "jumps jumping jumped");
  assert.equal(forms("hop"), "hops hopping hopped");
  assert.equal(forms("bake"), "bakes baking baked");
  assert.equal(forms("splash"), "splashes splashing splashed");
  assert.equal(forms("mend"), "mends mending mended");
  assert.equal(forms("play"), "plays playing played");
  assert.equal(R.formOf(v("jump"), "ed").sounds.at(-1), "t");
  assert.equal(R.formOf(v("play"), "ed").sounds.at(-1), "d");
  for (const verb of R.VERBS) for (const f of ["s", "ing", "ed"] as R.Form[]) {
    const x = R.formOf(verb, f);
    assert.equal(R.spell(x.graphemes), x.text, x.text);
    assert.equal(x.graphemes.length, x.sounds.length, x.text);
  }
  for (let level = 1; level <= 3; level++) for (const it of sample("read-suffix", level, 200, 9)) {
    if (it.kind !== "fit") continue;
    // "Every day, the dog jumped" can be said, so next to -s the other choice is always -ing.
    if (it.form === "s") assert.ok(!it.options.includes(it.forms.ed), JSON.stringify(it));
    assert.match(it.before, it.form === "s" ? /^Every day/ : it.form === "ing" ? /^Now .* is$/ : /^Last week/);
  }
});

test("which one makes sense: the same words three ways, only one of them a sensible sentence", () => {
  for (let level = 1; level <= 3; level++) for (const it of sample("read-order", level, 100, 11)) {
    if (it.kind !== "order") continue;
    const bag = (x: string) => R.wordsOf(x).sort().join(" ");
    assert.equal(bag(it.right), bag(it.swapped));
    assert.equal(bag(it.right), bag(it.scrambled));
    assert.equal(new Set([it.right, it.swapped, it.scrambled]).size, 3);
    for (const x of it.options) assert.match(x, /^[A-Z].*\.$/);
  }
});

test("little words, sets 4 to 6: new words only, real lookalikes, and nothing that sounds the same side by side", () => {
  const all = R.SIGHT_4_TO_6;
  assert.equal(new Set(all).size, 30);
  for (const x of all) assert.ok(!R.SIGHT_1_TO_3.includes(x), `${x} is already in sets 1 to 3`);
  for (const x of R.SIGHT_WORDS_2.flat()) assert.ok(x.phrase.split(/[^a-z']+/i).includes(x.text), `${x.text}: ${x.phrase}`);
  for (const [w, looks] of Object.entries(R.LOOKALIKES_2)) {
    assert.ok(looks.every((x) => x !== w && !(R.SOUNDS_SAME_2[w] ?? []).includes(x)), w);
  }
  for (let level = 1; level <= 3; level++) for (const it of sample("sight-words-2", level, 200, 13)) {
    if (it.kind !== "sight") continue;
    const same = R.SOUNDS_SAME_2[it.word.text] ?? [];
    assert.ok(!it.options.some((o) => same.includes(o)), `${it.word.text}: ${it.options.join(" ")}`);
    assert.ok(R.SIGHT_WORDS_2[level - 1].some((x) => x.text === it.word.text) || level > 1);
  }
});

// ---------------------------------------------------------------------------
// What the buddy says
// ---------------------------------------------------------------------------

test("the buddy never reads out the answer, and every new slip has its own hint", () => {
  for (const skill of NEW) for (let level = 1; level <= 3; level++) for (const it of sample(skill, level, 80, 17)) {
    if (it.kind === "sight") continue;
    const answer = String(E.answerOf(it)).toLowerCase();
    const said = [askLine(it), togetherLine(it)];
    for (const o of optionsOf(it)) if (!o.d.correct) said.push(hintLine(o.d.finding, it));
    for (const line of said) {
      assert.ok(line.length > 0 && !line.includes("undefined"), `${skill}: ${line}`);
      // "first" is the answer to one picture and also a word the hints use ("look at the first letter").
      if (it.kind !== "phrase" && it.kind !== "order" && answer !== "first") assert.ok(!R.wordsOf(line).includes(answer), `${skill} says "${answer}": ${line}`);
    }
    for (const o of optionsOf(it)) if (!o.d.correct && NEW_FINDINGS.includes(o.d.finding)) {
      assert.notEqual(hintLine(o.d.finding, it), "Have another go.", `${o.d.finding} has no hint`);
    }
  }
  // On the old screens the new slips never come up, and if they did the buddy would say nothing odd.
  const old = E.makeItem("count", 1, [], seeded(1));
  for (const f of NEW_FINDINGS) assert.equal(hintLine(f, old), "Have another go.");
});

test("each new slip gives the grown-up a plain line and something to try", () => {
  for (const finding of NEW_FINDINGS) {
    const log: E.LogEntry[] = [{ skill: "read-story", key: "k", ok: false, finding, comeback: false }];
    const note = parentNote({ child: "Mina", minutes: 10, log, gained: [], addedBefore: null });
    assert.deepEqual(note.points.map((p) => p.label), ["Going well", "Still tricky", "Try this tomorrow"], finding);
    assert.ok(note.points.every((p) => !/undefined|-[a-z]+-/.test(p.text)), finding);
  }
  for (const skill of NEW) {
    const log: E.LogEntry[] = [{ skill, key: "k", ok: true, finding: "read-it", comeback: false }];
    const note = parentNote({ child: "Mina", minutes: 10, log, gained: [skill], addedBefore: null });
    assert.ok(note.points[0].text.length > 20 && !note.points[0].text.includes("undefined"), skill);
  }
});
