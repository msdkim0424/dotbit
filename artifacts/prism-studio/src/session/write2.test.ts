// Grade 1-2 writing: every new skill makes answerable items at every level, every slip has a name and can happen,
// capitals are judged like small letters, and the words and sentences are right.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as E from "./engine.ts";
import * as C from "./content.ts";
import * as W from "./contentWrite2.ts";
import * as X from "./engineWrite2.ts";
import { askLine, hintLine, togetherLine } from "./lines.ts";
import { createPen, dotsAlong, fingerAlong, type Point } from "./trace.ts";
import { allLines, FINDINGS } from "../../tools/voice/enumerate.ts";

function seeded(seed: number): E.Rng {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
type Of<K extends X.WriteItem2["kind"]> = Extract<X.WriteItem2, { kind: K }>;
const many = (skill: X.WriteSkill2, level: number, n = 300, seed = 1): E.Item[] => {
  const rng = seeded(seed * 31 + level * 7 + skill.length);
  return Array.from({ length: n }, () => E.makeItem(skill, level, [], rng));
};
const SOUNDS = new Set([
  "a", "e", "i", "o", "u", "ee", "ie", "oa", "oo", "ow", "ai", "ar", "or", "er", "air", "uh",
  ..."b d f g h j k l m n p r s t v w y z".split(" "), "sh", "ch", "th", "ng",
]);

// ---------------------------------------------------------------------------
// The ladder
// ---------------------------------------------------------------------------

test("the new writing skills come after the old ones, which keep their names and order", () => {
  assert.deepEqual(E.LADDERS.write.slice(0, 3), ["write-letter", "write-letter-2", "write-number"]);
  assert.deepEqual(E.LADDERS.write.slice(3), X.WRITE2_LADDER);
  assert.equal(X.WRITE2_LADDER.length, 10);
  for (const skill of X.WRITE2_LADDER) assert.equal(E.strandOf(skill), "write");
  // Easier ideas first.
  const at = (s: E.SkillId) => E.LADDERS.write.indexOf(s);
  assert.ok(at("write-capital") < at("sentence-build"), "capitals before sentences");
  assert.ok(at("spell-cvc") < at("spell-digraph") && at("spell-digraph") < at("spell-long"));
  assert.ok(at("spell-tricky") < at("look-cover-write"));
});

test("a save that knew all the old writing goes on to capitals; nothing saved before is lost", () => {
  const solid = (): E.SkillState => ({ recent: [{ day: 90, ok: true, finding: "wrote-it" }, { day: 91, ok: false, finding: "starts-low" }], level: 3, step: 2, due: 200 });
  const old: E.Progress = { "write-letter": solid(), "write-letter-2": solid(), "write-number": solid() };
  assert.equal(E.nextSkill("write", old, [], 100).skill, "write-capital");
  assert.equal(E.frontier("write", old), "write-capital");
  // A finished save reads back the same.
  assert.deepEqual(JSON.parse(JSON.stringify(old)), old);
});

// ---------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------

test("every new skill, every level, many seeds: well made, answerable, and right when answered right", () => {
  for (const skill of X.WRITE2_LADDER) for (let level = 1; level <= 3; level++) for (const it of many(skill, level)) {
    const where = `${skill} L${level}: ${JSON.stringify(it).slice(0, 200)}`;
    assert.equal(it.skill, skill);
    const answer = E.answerOf(it);
    switch (it.kind) {
      case "capital": {
        assert.equal(answer, null);
        const allowed = W.CAPITAL_GROUPS.slice(0, level).flat();
        assert.ok(allowed.includes(it.form.letter), where);
        assert.equal(it.level, level);
        break;
      }
      case "sound-letter": {
        assert.equal(answer, it.form.letter);
        assert.equal(it.sound, it.form.letter);
        assert.equal(new Set(it.options).size, it.options.length, where);
        assert.equal(it.options.length, level === 3 ? 4 : 3, where);
        assert.equal(it.options.filter((o) => o === answer).length, 1, where);
        // c and k make the same sound: neither is ever asked, and never offered as a wrong letter beside the other.
        assert.ok(!["c", "k", "q", "x"].includes(it.sound), where);
        assert.equal(X.diagnoseSoundLetter(it, it.form.letter).correct, true);
        for (const o of it.options) if (o !== answer) assert.equal(X.diagnoseSoundLetter(it, o).correct, false, where);
        break;
      }
      case "spell": {
        assert.equal(answer, it.word.text);
        const chunks = it.word.graphemes ?? it.word.text.split("");
        if (it.boxes) {
          assert.ok(it.tiles, where);
          for (const c of chunks) assert.ok(it.tiles!.includes(c), `${where}: no tile for ${c}`);
          assert.equal(chunks.length, it.word.sounds.length, where);
        } else if (it.tiles) {
          for (const c of it.word.text) assert.ok(it.tiles.includes(c), `${where}: no tile for ${c}`);
        }
        if (it.tiles) {
          assert.equal(new Set(it.tiles).size, it.tiles.length, where);
          assert.ok(it.tiles.length > new Set(chunks).size, `${where}: only the right tiles`);
          assert.ok(it.tiles.length <= 9, where);
        }
        assert.equal(it.tiles === null, level === 3, where);
        assert.equal(it.lookMs > 0, skill === "look-cover-write", where);
        if (skill === "spell-cvc" || skill === "spell-digraph") assert.equal(it.boxes, level < 3, where);
        else assert.equal(it.boxes, false);
        assert.ok(it.word.picture || it.word.phrase || it.lookMs > 0, `${where}: nothing to go on with the sound off`);
        assert.deepEqual(X.diagnoseSpelling(it.word, it.word.text), { correct: true, finding: "spelled-it" });
        break;
      }
      case "pick-spelling": {
        assert.equal(answer, it.word.text);
        assert.equal(new Set(it.options).size, it.options.length, where);
        assert.equal(it.options.filter((o) => o === answer).length, 1);
        assert.ok(it.options.length >= 3 && it.options.length <= 4, where);
        for (const o of it.options) assert.equal(X.diagnoseSpelling(it.word, o).correct, o === answer, where);
        assert.ok(it.word.picture);
        break;
      }
      case "build-sentence": {
        assert.equal(answer, X.sentenceText(it.words));
        const left = [...it.tiles];
        for (const w of it.words) {
          const i = left.indexOf(w);
          assert.ok(i >= 0, `${where}: no tile for ${w}`);
          left.splice(i, 1);
        }
        assert.ok(left.length <= 1, where);
        if (left.length) assert.equal(left[0], it.words[0].toLowerCase(), "the only extra tile is the small-letter twin");
        assert.equal(left.length === 0, level === 1 || it.words.includes(it.words[0].toLowerCase()), where);
        assert.deepEqual(X.diagnoseSentence(it, it.words), { correct: true, finding: "wrote-it" });
        break;
      }
      case "fix-sentence": {
        assert.deepEqual(X.diagnoseFix(it, answer as string), { correct: true, finding: "wrote-it" });
        // Fixing the one thing makes a correct sentence.
        const fixed = it.at >= it.words.length ? [...it.words, "."] : it.words.map((w, i) => (i === it.at ? w[0].toUpperCase() + w.slice(1) : w));
        assert.match(fixed[0], /^[A-Z]/, where);
        assert.match(fixed.at(-1)!, /^[.?!]$/, where);
        assert.ok(!fixed.includes("i"), where);
        const allowed = [["capital", "stop"], ["capital", "stop", "i"], ["capital", "stop", "i", "name"]][level - 1];
        assert.ok(allowed.includes(it.slip), where);
        // Exactly one thing is wrong as shown.
        const wrongs = [/^[a-z]/.test(it.words[0]), !/^[.?!]$/.test(it.words.at(-1)!), it.words.includes("i"),
          it.slip === "name" && /^[a-z]/.test(it.words[it.at])].filter(Boolean).length;
        assert.equal(wrongs, 1, where);
        for (let i = 0; i <= it.words.length; i++) {
          const target = X.fixTarget(i, it.words);
          if (target !== answer && !/^[.?!]$/.test(it.words[i] ?? "")) assert.equal(X.diagnoseFix(it, target).correct, false);
        }
        break;
      }
      case "cloze": {
        assert.equal(answer, it.answer);
        assert.equal(new Set(it.options).size, 3, where);
        assert.equal(it.options.filter((o) => o === answer).length, 1);
        assert.equal(it.text.split("___").length, 2, where);
        for (const o of it.options) if (o !== answer) assert.ok(it.why[o], where);
        assert.equal(X.diagnoseCloze(it, it.answer).correct, true);
        break;
      }
      default:
        assert.fail(`unexpected kind ${it.kind}`);
    }
    assert.ok(E.itemKey(it).startsWith(skill === "write-capital" ? "capital:" : skill), where);
  }
});

test("each level is a step up, and a level never runs out in one night", () => {
  const letters = (level: number) => new Set(many("write-capital", level).map((it) => (it as Of<"capital">).form.letter));
  assert.equal(letters(1).size, W.CAPITAL_GROUPS[0].length);
  assert.equal(letters(3).size, 26);
  const words = (skill: X.WriteSkill2, level: number) => new Set(many(skill, level).map((it) => E.itemKey(it))).size;
  for (const skill of X.WRITE2_LADDER) for (let level = 1; level <= 3; level++) assert.ok(words(skill, level) >= 5, `${skill} L${level}`);
});

// ---------------------------------------------------------------------------
// Findings
// ---------------------------------------------------------------------------

const word = (text: string) => [...W.SPELL_CVC, ...W.SPELL_DIGRAPH, ...W.SPELL_BLEND, ...W.SPELL_SILENT_E, ...W.SPELL_VOWEL_TEAM, ...W.SPELL_TRICKY.flat()].find((x) => x.text === text)!;
const spell = (text: string, attempt: string) => X.diagnoseSpelling(word(text), attempt).finding;

test("spelling slips are named by their pattern", () => {
  assert.equal(spell("cat", "cat"), "spelled-it");
  assert.equal(spell("dog", "bog"), "letter-reversal");
  assert.equal(spell("bed", "deb"), "letter-reversal");
  assert.equal(spell("ship", "sip"), "half-digraph");
  assert.equal(spell("bath", "bat"), "half-digraph");
  assert.equal(spell("cat", "kat"), "phonetic-but-wrong");
  assert.equal(spell("duck", "duk"), "phonetic-but-wrong");
  assert.equal(spell("duck", "duc"), "phonetic-but-wrong");
  assert.equal(spell("shell", "shel"), "phonetic-but-wrong");
  assert.equal(spell("said", "sed"), "phonetic-but-wrong");
  assert.equal(spell("kite", "kight"), "phonetic-but-wrong");
  assert.equal(spell("moon", "mune"), "phonetic-but-wrong");
  assert.equal(spell("cat", "cut"), "wrong-vowel");
  assert.equal(spell("kite", "kit"), "wrong-vowel");
  assert.equal(spell("goat", "got"), "wrong-vowel");
  assert.equal(spell("frog", "fog"), "missed-sound");
  assert.equal(spell("cat", "ct"), "missed-sound");
  assert.equal(spell("tent", "tet"), "missed-sound");
  assert.equal(spell("frog", "forg"), "letter-order");
  assert.equal(spell("cat", "tac"), "letter-order");
  assert.equal(spell("was", "saw"), "letter-order");
  assert.equal(spell("cat", "cog"), "wrong-letter");
  assert.equal(spell("sun", "zzz"), "wrong-letter");
});

test("letters can be read as sounds the usual ways", () => {
  assert.ok(X.canSay("kat", ["k", "a", "t"]));
  assert.ok(X.canSay("fox", ["f", "o", "k", "s"]));
  assert.ok(X.canSay("snaik", ["s", "n", "ai", "k"]));
  assert.ok(X.canSay("dise", ["d", "ie", "s"]));
  assert.ok(X.canSay("kween", ["k", "w", "ee", "n"]));
  assert.ok(!X.canSay("kit", ["k", "ie", "t"]), "a short i is not a long one");
  assert.ok(!X.canSay("sip", ["sh", "i", "p"]));
  assert.ok(!X.canSay("", ["k"]));
});

test("the letter for a sound: turned round, a close sound, or another letter", () => {
  const item = (letter: string) => ({ kind: "sound-letter", skill: "write-sound", sound: letter, form: C.LETTERS.find((l) => l.letter === letter)!, options: [], level: 1 }) as Of<"sound-letter">;
  assert.equal(X.diagnoseSoundLetter(item("b"), "b").finding, "heard-all");
  assert.equal(X.diagnoseSoundLetter(item("b"), "d").finding, "letter-reversal");
  assert.equal(X.diagnoseSoundLetter(item("e"), "i").finding, "sound-mixup");
  assert.equal(X.diagnoseSoundLetter(item("m"), "s").finding, "wrong-letter");
});

test("sentences: the full stop, the capital, a small i, and the order", () => {
  const build = (s: string, extra: string[] = []) => ({ kind: "build-sentence", skill: "sentence-build", words: W.tokensOf(s), tiles: [...W.tokensOf(s), ...extra] }) as Of<"build-sentence">;
  const dog = build("The dog can dig.", ["the"]);
  assert.equal(X.diagnoseSentence(dog, ["The", "dog", "can", "dig", "."]).finding, "wrote-it");
  assert.equal(X.diagnoseSentence(dog, ["The", "dog", "can", ".", "dig"]).finding, "no-full-stop");
  assert.equal(X.diagnoseSentence(dog, ["the", "dog", "can", "dig", "."]).finding, "no-capital");
  assert.equal(X.diagnoseSentence(dog, ["The", "can", "dog", "dig", "."]).finding, "word-order");
  const run = build("I can run.", ["i"]);
  assert.equal(X.diagnoseSentence(run, ["i", "can", "run", "."]).finding, "small-i");

  const fix = (words: string[], slip: X.SentenceSlip, at: number) => ({ kind: "fix-sentence", skill: "sentence-fix", words, slip, at }) as Of<"fix-sentence">;
  assert.equal(X.diagnoseFix(fix(["the", "pig", "is", "big", "."], "capital", 0), "word-2").finding, "no-capital");
  assert.equal(X.diagnoseFix(fix(["The", "pig", "is", "big"], "stop", 4), "word-0").finding, "no-full-stop");
  assert.equal(X.diagnoseFix(fix(["Mum", "and", "i", "can", "swim", "."], "i", 2), "end").finding, "small-i");
  assert.equal(X.diagnoseFix(fix(["I", "sat", "next", "to", "ben", "."], "name", 4), "word-0").finding, "no-capital");
  assert.equal(X.diagnoseFix(fix(["I", "sat", "next", "to", "ben", "."], "name", 4), "word-4").correct, true);
});

test("the missing word: makes no sense, the wrong form, or only sounds right", () => {
  const items = [1, 2, 3].flatMap((level) => many("missing-word", level)) as Of<"cloze">[];
  const found = new Set(items.flatMap((it) => it.options.map((o) => X.diagnoseCloze(it, o).finding)));
  assert.deepEqual([...found].sort(), ["grammar-slip", "meaning-miss", "read-it", "sound-alike"]);
  const two = items.find((it) => it.answer === "two")!;
  assert.equal(X.diagnoseCloze(two, "to").finding, "sound-alike");
});

/** Every finding the items can actually lead to, by trying every wrong answer the screen offers. */
function reachable(skill: X.WriteSkill2): Set<E.Finding> {
  const out = new Set<E.Finding>();
  for (let level = 1; level <= 3; level++) for (const it of many(skill, level, 120)) {
    switch (it.kind) {
      case "sound-letter": for (const o of it.options) out.add(X.diagnoseSoundLetter(it, o).finding); break;
      case "pick-spelling": for (const o of it.options) out.add(X.diagnoseSpelling(it.word, o).finding); break;
      case "cloze": for (const o of it.options) out.add(X.diagnoseCloze(it, o).finding); break;
      case "fix-sentence": for (let i = 0; i <= it.words.length; i++) out.add(X.diagnoseFix(it, X.fixTarget(i, it.words)).finding); break;
      case "build-sentence": {
        // The right order, with each pair of tiles swapped and with the twin in front.
        const w = it.words;
        for (let i = 0; i < w.length - 1; i++) {
          const s = [...w];
          [s[i], s[i + 1]] = [s[i + 1], s[i]];
          out.add(X.diagnoseSentence(it, s).finding);
        }
        const twin = it.tiles.find((t) => !w.includes(t));
        if (twin) out.add(X.diagnoseSentence(it, [twin, ...w.slice(1)]).finding);
        break;
      }
      case "spell": {
        const keys = it.tiles ?? "abcdefghijklmnopqrstuvwxyz".split("");
        const n = it.boxes ? (it.word.graphemes ?? []).length : it.word.text.length;
        // Every way of filling the boxes from the tiles (or, for a line, every one-letter change, drop and swap).
        if (it.boxes) {
          const fill = (sofar: string[]): void => {
            if (sofar.length === n) {
              out.add(X.diagnoseSpelling(it.word, sofar.join("")).finding);
              return;
            }
            for (const k of keys) fill([...sofar, k]);
          };
          if (keys.length ** n <= 20000) fill([]);
        } else {
          const t = it.word.text;
          for (let i = 0; i < t.length; i++) {
            out.add(X.diagnoseSpelling(it.word, t.slice(0, i) + t.slice(i + 1)).finding);
            for (const k of keys) out.add(X.diagnoseSpelling(it.word, t.slice(0, i) + k + t.slice(i + 1)).finding);
            if (i < t.length - 1) out.add(X.diagnoseSpelling(it.word, t.slice(0, i) + t[i + 1] + t[i] + t.slice(i + 2)).finding);
          }
          if (it.word.soundsLike) out.add(X.diagnoseSpelling(it.word, it.word.soundsLike).finding);
        }
        break;
      }
    }
  }
  return out;
}

test("every slip each skill names can really happen with what's on screen", () => {
  const expect: Partial<Record<X.WriteSkill2, E.Finding[]>> = {
    "write-sound": ["letter-reversal", "sound-mixup", "wrong-letter"],
    "spell-cvc": ["letter-reversal", "phonetic-but-wrong", "wrong-vowel", "missed-sound", "letter-order", "wrong-letter"],
    "spell-digraph": ["half-digraph", "phonetic-but-wrong", "wrong-vowel", "missed-sound", "letter-order", "wrong-letter"],
    "spell-tricky": ["phonetic-but-wrong", "missed-sound", "letter-order", "wrong-letter"],
    "look-cover-write": ["phonetic-but-wrong", "wrong-vowel", "missed-sound", "letter-order", "wrong-letter"],
    "spell-long": ["phonetic-but-wrong", "wrong-vowel", "letter-order"],
    "sentence-build": ["no-full-stop", "no-capital", "small-i", "word-order"],
    "sentence-fix": ["no-capital", "no-full-stop", "small-i"],
    "missing-word": ["meaning-miss", "grammar-slip", "sound-alike"],
  };
  for (const [skill, findings] of Object.entries(expect) as [X.WriteSkill2, E.Finding[]][]) {
    const got = reachable(skill);
    for (const f of findings) assert.ok(got.has(f), `${skill} never shows ${f}: ${[...got].join(", ")}`);
  }
  // Box levels alone, with only the tiles offered, already show the main patterns.
  const boxesOnly = new Set<E.Finding>();
  for (const it of many("spell-cvc", 2, 60) as Of<"spell">[]) for (const a of it.tiles!) for (const b of it.tiles!) for (const c of it.tiles!) {
    boxesOnly.add(X.diagnoseSpelling(it.word, a + b + c).finding);
  }
  for (const f of ["letter-reversal", "phonetic-but-wrong", "wrong-vowel", "letter-order"] as E.Finding[]) assert.ok(boxesOnly.has(f), f);
});

test("every new finding has a hint, the voice list knows it, and the sticky ones have something for home", () => {
  const fresh: E.Finding[] = ["spelled-it", "letter-reversal", "phonetic-but-wrong", "wrong-vowel", "letter-order", "wrong-letter",
    "no-capital", "no-full-stop", "small-i", "word-order", "meaning-miss", "grammar-slip", "sound-alike"];
  for (const f of fresh) assert.ok(FINDINGS.includes(f), f);
  const spellItem = many("spell-cvc", 1, 1)[0];
  for (const f of fresh.slice(1)) assert.notEqual(hintLine(f, spellItem), "Have another go.", f);
});

// ---------------------------------------------------------------------------
// What the buddy says
// ---------------------------------------------------------------------------

const SLIPS: Record<X.WriteItem2["kind"], E.Finding[]> = {
  capital: ["starts-low", "backwards", "lost-path"],
  "sound-letter": ["letter-reversal", "sound-mixup", "wrong-letter", "starts-low", "backwards", "lost-path"],
  spell: ["letter-reversal", "half-digraph", "phonetic-but-wrong", "wrong-vowel", "missed-sound", "letter-order", "wrong-letter"],
  "pick-spelling": ["phonetic-but-wrong", "wrong-vowel", "letter-order"],
  "build-sentence": ["no-full-stop", "no-capital", "small-i", "word-order"],
  "fix-sentence": ["no-capital", "no-full-stop", "small-i"],
  cloze: ["meaning-miss", "grammar-slip", "sound-alike"],
};

test("the buddy never says or shows the word to spell, and its lines are planned for recording", () => {
  const planned = new Set(allLines().map((l) => `${l.speed}|${l.text}`));
  for (const skill of X.WRITE2_LADDER) for (let level = 1; level <= 3; level++) for (const it of many(skill, level, 80)) {
    const lines = [askLine(it), togetherLine(it), ...FINDINGS.map((f) => hintLine(f, it))];
    for (const said of lines) {
      assert.ok(said.length > 0 && !said.includes("undefined"), `${skill}: ${said}`);
      assert.ok(planned.has(`normal|${said}`), `${skill}: "${said}" is not in the voice list`);
    }
    // What this item can really be told: its question, the showing, and the hints for its own slips.
    const all = [askLine(it), togetherLine(it), ...SLIPS[it.kind as X.WriteItem2["kind"]].map((f) => hintLine(f, it))].join(" ").toLowerCase();
    if (it.kind === "spell" || it.kind === "pick-spelling") {
      // Little words like "the" turn up in any sentence; the picture words never do.
      if (!it.word.phrase) assert.doesNotMatch(all, new RegExp(`\\b${it.word.text}\\b`), `${skill}: ${it.word.text}`);
      // The screen says the word from a recording that already exists.
      assert.ok(planned.has(`normal|${W.spokenWord(it.word)}`), `${it.word.text}: no recording planned`);
    }
    if (it.kind === "cloze") assert.doesNotMatch(all, new RegExp(`\\b${it.answer}\\b`));
  }
});

// ---------------------------------------------------------------------------
// Capital letters: drawn, and judged, like the small ones
// ---------------------------------------------------------------------------

/** Writes every stroke with the pen: from its start, or the first one from its end. Returns the judgement. */
function write(strokes: Point[][], how: "right" | "backwards"): E.Diagnosis | null {
  const pen = createPen(strokes);
  for (let s = 0; s < strokes.length; s++) {
    const path = fingerAlong(strokes[s], 3, how === "backwards" && s === 0);
    let d = pen.down(path[0]);
    for (const p of path.slice(1)) d ??= pen.move(p);
    d ??= pen.up();
    if (d) return d;
  }
  return null;
}

/** Taps scattered over the letter, never sliding. Returns the first judgement. */
function dab(strokes: Point[][], rng: E.Rng, taps = 12): E.Diagnosis | null {
  const pen = createPen(strokes);
  const dots = strokes.flat();
  for (let i = 0; i < taps; i++) {
    const p = dots[Math.floor(rng() * dots.length)];
    const d = pen.down(p) ?? pen.up();
    if (d) return d;
  }
  return null;
}

test("capitals: all 26, each stroke from its top (or left) end, and the first from the top", () => {
  assert.equal(W.CAPITALS.map((l) => l.letter).sort().join(""), "ABCDEFGHIJKLMNOPQRSTUVWXYZ");
  assert.equal(new Set(W.CAPITAL_GROUPS.flat()).size, 26);
  for (const form of W.CAPITALS) {
    assert.equal(form.word[0], form.letter.toLowerCase(), form.letter);
    for (const stroke of form.strokes) {
      assert.match(stroke, /^M[\d.]+ [\d.]+( [LC][\d. ]+)*$/, `${form.letter}: ${stroke}`);
      const dots = dotsAlong(stroke);
      const [first, last] = [dots[0], dots[dots.length - 1]];
      assert.ok(first.y <= last.y + 0.5, `${form.letter}: "${stroke}" is written upwards`);
      if (Math.abs(first.y - last.y) < 1 && Math.hypot(first.x - last.x, first.y - last.y) > 4) assert.ok(first.x < last.x, `${form.letter}: "${stroke}" goes right to left`);
      for (const d of dots) assert.ok(d.x >= 0 && d.x <= 100 && d.y >= 8 && d.y <= 120, `${form.letter}: off the page at ${d.x},${d.y}`);
    }
    const start = dotsAlong(form.strokes[0])[0];
    assert.ok(start.y <= 32, `${form.letter} starts near the top: ${start.y}`);
    // Capitals stand on the line and reach the top.
    const all = form.strokes.flatMap(dotsAlong);
    assert.ok(Math.min(...all.map((d) => d.y)) <= 14, `${form.letter} reaches the top`);
    assert.ok(Math.max(...all.map((d) => d.y)) >= 106, `${form.letter} sits on the line`);
  }
});

test("capitals are judged right when written right, and not when written backwards or dabbed", () => {
  const rng = seeded(5);
  for (const form of W.CAPITALS) {
    const strokes = form.strokes.map(dotsAlong);
    assert.deepEqual(write(strokes, "right"), { correct: true, finding: "wrote-it" }, `${form.letter} written right`);
    const back = write(strokes, "backwards");
    assert.ok(back && !back.correct && ["backwards", "starts-low"].includes(back.finding), `${form.letter} backwards: ${JSON.stringify(back)}`);
    for (let n = 0; n < 20; n++) {
      const d = dab(strokes, rng);
      assert.ok(!d || !d.correct, `${form.letter} dabbed was marked right`);
    }
    // Dabbing doesn't go unnoticed for long: it ends as lost, or as starting in the wrong place.
    const d = dab(strokes, rng, 40);
    assert.ok(d && ["lost-path", "starts-low"].includes(d.finding), `${form.letter} dabbed: ${JSON.stringify(d)}`);
  }
});

test("the pen agrees with the small letters and numbers too", () => {
  for (const form of [...C.LETTERS, ...C.NUMBERS]) {
    const strokes = form.strokes.map(dotsAlong);
    assert.deepEqual(write(strokes, "right"), { correct: true, finding: "wrote-it" }, `${form.letter} written right`);
    if (strokes[0].length > 4) {
      const back = write(strokes, "backwards");
      assert.ok(back && !back.correct, `${form.letter} backwards: ${JSON.stringify(back)}`);
    }
  }
});

// ---------------------------------------------------------------------------
// Words and sentences
// ---------------------------------------------------------------------------

test("spelling words: real sound names, one chunk per sound, and the letters really say those sounds", () => {
  const regular = [...W.SPELL_CVC, ...W.SPELL_DIGRAPH, ...W.SPELL_BLEND];
  for (const x of [...regular, ...W.SPELL_SILENT_E, ...W.SPELL_VOWEL_TEAM, ...W.SPELL_TRICKY.flat()]) {
    assert.ok(x.sounds.every((s) => SOUNDS.has(s)), `${x.text}: ${x.sounds.join(" ")}`);
  }
  for (const x of regular) {
    assert.equal(x.graphemes!.join(""), x.text, x.text);
    assert.equal(x.graphemes!.length, x.sounds.length, x.text);
    x.graphemes!.forEach((g, i) => assert.ok((W.CHUNK_SOUNDS[g] ?? []).some((said) => said.length === 1 && said[0] === x.sounds[i]), `${x.text}: ${g} is not ${x.sounds[i]}`));
  }
  assert.ok(W.SPELL_CVC.every((x) => x.text.length === 3 && x.sounds.length === 3));
  assert.ok(W.SPELL_DIGRAPH.every((x) => x.graphemes!.some((g) => g.length === 2)));
  assert.ok(W.SPELL_BLEND.every((x) => x.sounds.length === 4));
  // Long vowels really are long, and each wrong spelling is one of the two usual slips.
  for (const x of [...W.SPELL_SILENT_E, ...W.SPELL_VOWEL_TEAM]) {
    assert.ok(X.canSay(x.text, x.sounds), `${x.text} doesn't read as ${x.sounds.join(" ")}`);
    assert.ok(x.sounds.some((s) => ["ai", "ee", "ie", "oa", "oo"].includes(s)), x.text);
    assert.deepEqual(x.wrong!.map((w) => X.diagnoseSpelling(x, w).finding).sort(), ["phonetic-but-wrong", "wrong-vowel"], x.text);
  }
  assert.ok(W.SPELL_SILENT_E.every((x) => /[aeiou][^aeiou]e$/.test(x.text)));
  // Tricky words: the way it sounds really does sound like it, and is not the word.
  for (const x of W.SPELL_TRICKY.flat()) {
    assert.ok(X.canSay(x.soundsLike!, x.sounds), `${x.soundsLike} doesn't sound like ${x.text}`);
    assert.notEqual(x.soundsLike, x.text);
    assert.equal(X.diagnoseSpelling(x, x.soundsLike!).finding, "phonetic-but-wrong", x.text);
    const sight = C.SIGHT_WORDS.flat().find((s) => s.text === x.text);
    assert.ok(sight && sight.phrase === x.phrase, `${x.text} uses its sight word phrase`);
    assert.equal(x.phrase!.split(/[^A-Za-z]+/).filter((w) => w === x.text).length, 1, `${x.text} is in its phrase once`);
  }
  // One picture, one word.
  const pictures = [...regular, ...W.SPELL_SILENT_E, ...W.SPELL_VOWEL_TEAM].map((x) => x.picture);
  assert.equal(new Set(pictures).size, pictures.length);
  const texts = [...regular, ...W.SPELL_SILENT_E, ...W.SPELL_VOWEL_TEAM, ...W.SPELL_TRICKY.flat()].map((x) => x.text);
  assert.equal(new Set(texts).size, texts.length);
});

test("sentences: a capital first, a full stop last, and the twins and gaps make sense", () => {
  for (const s of [...W.SENTENCES.flat(), ...W.I_SENTENCES, ...W.NAME_SENTENCES.map((n) => n.text)]) {
    assert.match(s, /^[A-Z][a-z]*( [A-Za-z]+)*[.?]$/, s);
    assert.equal(X.sentenceText(W.tokensOf(s)), s);
  }
  assert.ok(W.SENTENCES[0].every((s) => W.tokensOf(s).length <= 5));
  assert.ok(W.SENTENCES[2].every((s) => W.tokensOf(s).length >= 6));
  for (const s of W.I_SENTENCES) assert.ok(W.tokensOf(s).indexOf("I", 1) > 0, s);
  for (const { text, name } of W.NAME_SENTENCES) {
    const words = W.tokensOf(text);
    assert.equal(words.filter((w) => w === name).length, 1, text);
    assert.ok(words.indexOf(name) > 0 && /^[A-Z][a-z]+$/.test(name), text);
  }
  for (const set of W.GAPS) for (const g of set) {
    assert.equal(g.text.split("___").length, 2, g.text);
    assert.match(g.text, /^[A-Z].*[.?]$/, g.text);
    const words = [g.answer, ...g.wrong.map((w) => w.word)];
    assert.equal(new Set(words).size, 3, g.text);
  }
  assert.ok(W.GAPS[0].every((g) => g.wrong.every((w) => w.why === "sense")));
  assert.ok(W.GAPS[1].every((g) => g.wrong.some((w) => w.why === "grammar")));
  assert.ok(W.GAPS[2].every((g) => g.wrong.some((w) => w.why === "sound")));
});
