// Every line the buddy can say that doesn't hold the child's name, so each one can be recorded ahead of time.
//
// Run: node tools/voice/enumerate.ts            (prints counts)
//      node tools/voice/enumerate.ts --list     (prints every line)
//
// Lines come straight from the functions the session calls (askLine, hintLine, togetherLine, PRAISE, line.*),
// fed with every item the engine can make. The few lines built inside the task screens are copied here by hand:
// look for "TASK SCREENS" below, and keep them in step. A dev run of /play reports any line that was spoken
// without a clip (window.__dotbitVoice.misses), which is how a drift shows up.

import { ALL_SKILLS, isMath2, itemKey, makeItem, type Finding, type Item, type Rng, type SkillId } from "../../src/session/engine.ts";
import { AFTER_HELP, askLine, hintLine, line, PRAISE, togetherLine } from "../../src/session/lines.ts";
import { ALL_WORDS, LETTERS, NUMBERS, SIGHT_WORDS } from "../../src/session/content.ts";
// Grade 1-2 reading
import { read2ShowingLines } from "../../src/session/lines.ts";
import { DECODE_WORDS, READ2_ORDER, SIGHT_WORDS_2 } from "../../src/session/contentRead2.ts";
import { listItemsOf, sentencesOf, type Speed } from "../../src/session/voicePieces.ts";

export type { Speed };
export interface Line {
  text: string;
  speed: Speed;
}
/** A single speech sound, like "s" (sss) or "sh". Played by saySound, never spoken by the device voice. */
export interface Sound {
  sound: string;
}

/** Every Finding, so every hint is covered. Kept in step with engine.ts by the test in voice.test.ts. */
export const FINDINGS: Finding[] = [
  "knew-it", "in-head", "count-on", "count-all", "heard-all", "read-it", "wrote-it", "saw-it", "used-ten",
  "double-count", "skipped-one", "one-group", "only-visible", "recount-start", "off-by-one", "guess",
  "no-change", "wrong-way", "counted-gone", "count-back-start",
  "looks-bigger", "more-for-fewer", "gave-part", "gave-whole", "stopped-at-ten",
  "whole-word", "two-chunks", "missed-sound", "extra-sound", "hears-end", "hears-start", "sound-mixup",
  "mirror", "letter-mixup", "half-digraph", "first-letter-only", "end-only", "picture-guess", "word-flip",
  "starts-low", "backwards", "lost-path",
  // Grade 1-2 writing
  "spelled-it", "letter-reversal", "phonetic-but-wrong", "wrong-vowel", "letter-order", "wrong-letter",
  "no-capital", "no-full-stop", "small-i", "word-order", "meaning-miss", "grammar-slip", "sound-alike",
  // Grade 1-2 math
  "bigger-first", "tens-and-ones",
  "double-only", "added-all", "wrong-operation", "smaller-from-bigger", "reversed-digits",
  "counted-tens-as-ones", "off-by-ten", "looked-at-ones", "counted-by-ones", "wrong-step", "changed-ones",
  "no-regroup", "swapped-hands", "between-hours", "half-mixup", "counted-coins", "coin-mixup",
  "turned-shape", "shape-mixup",
  // Grade 1-2 reading
  "ng-nk-mixup", "ignored-silent-e", "first-vowel-only", "vowel-mixup", "ignored-r", "first-part-only", "last-part-only",
  "guessed-word", "missed-s", "read-half", "near-rhyme", "spelling-not-sound", "dropped-ending", "wrong-ending",
  "swapped-roles", "not-a-sentence", "wrong-question", "detail-mixup", "not-in-text",
];

/**
 * Skills whose lines have not been recorded yet: generate.ts has not been run since they were added, so the
 * device voice says them for now. The coverage check leaves them out. Empty this once the clips are made.
 */
export const RECORD_LATER: readonly SkillId[] = READ2_ORDER;

function seeded(seed: number): Rng {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** Every distinct item the engine makes, found by sampling each skill and level many times. */
export function allItems(samples = 4000, except: readonly SkillId[] = []): Item[] {
  const items = new Map<string, Item>();
  for (const skill of ALL_SKILLS.filter((s) => !except.includes(s))) {
    for (const level of [1, 2, 3]) {
      const rng = seeded(ALL_SKILLS.indexOf(skill) * 101 + level * 7 + 1);
      for (let i = 0; i < samples; i++) {
        const item = makeItem(skill, level, [], rng);
        // Two items can share a key but read differently (e.g. "which side has more" vs "fewer"); keep both.
        const key = `${itemKey(item)}|${askLine(item)}`;
        if (!items.has(key)) items.set(key, item);
      }
    }
  }
  return [...items.values()];
}

const upper = (word: string) => word[0].toUpperCase() + word.slice(1);

export function allLines(except: readonly SkillId[] = []): Line[] {
  const out = new Map<string, Line>();
  const add = (text: string, speed: Speed = "normal") => out.set(`${speed}|${text}`, { text, speed });

  for (const item of allItems(4000, except)) {
    if (item.kind === "match") {
      // "Which one starts like dog? dig, sun, or cat?": the options change every time, so this one is played
      // in pieces (see planClips): the question, then each option, then "or cat?".
      for (const sentence of sentencesOf(askLine(item))) {
        const items = listItemsOf(sentence);
        if (items) for (const x of items) add(x);
        else add(sentence);
      }
    } else if (isMath2(item)) {
      // Grade 1-2 math: "Here is 47. Add 25. How many altogether?" has thousands of number pairs, so it is
      // recorded sentence by sentence ("Here is 47.", "Add 25.", "How many altogether?") and played in pieces.
      for (const sentence of sentencesOf(askLine(item))) add(sentence);
    } else {
      add(askLine(item));
    }
    add(togetherLine(item));
    for (const f of FINDINGS) add(hintLine(f, item));
    // "Cat! You read it!": the word is said back when a child reads it right (TenMinutes.succeed). Played as
    // "Cat!" and then the praise, which is recorded on its own; every pairing would be 250 rarely heard clips.
    if (item.kind === "read") add(`${upper(item.word.text)}!`);
    // TASK SCREENS: ListenTasks shows how, ending "dog, dig.": played from the two stretched-out word clips.
    // Grade 1-2 reading: ReadTasks2 reads the words aloud while showing how.
    for (const text of read2ShowingLines(item)) add(text, item.kind === "rhyme" ? "slow" : "normal");
  }

  for (const list of Object.values(PRAISE)) for (const praise of list ?? []) add(praise);
  for (const praise of AFTER_HELP) add(praise);
  add("You got it!");
  for (const text of [line.comeback, line.sameAgain, line.showMe, line.wasSure, line.letGo]) add(text);

  // TASK SCREENS and TenMinutes: fixed lines.
  for (const text of [
    "Your turn!", "Last one for tonight.", "That's all the stairs for tonight.",
    "Look. Some are left over on one side.", "Ten.", "Ten!",
  ]) add(text);
  // Counting out loud (NumberTasks, MathTask): "1", "2", … said as numbers.
  for (let n = 0; n <= 20; n++) add(String(n));
  // Grade 1-2 math (TASK SCREENS, MathTasks2): fixed lines, and numbers up to 100.
  for (const text of MATH2_SCREEN_LINES) add(text);
  for (let n = 21; n <= 100; n++) add(String(n));
  for (let n = 0; n <= 20; n++) {
    add(`One more makes ${n}.`);
    add(`One less makes ${n}.`);
  }
  // Words: said plainly, and stretched for sounding out.
  const words = new Set<string>([...ALL_WORDS.map((x) => x.text), ...LETTERS.map((x) => x.word), ...NUMBERS.map((x) => x.word)]);
  for (const word of words) {
    add(word);
    add(word, "slow");
  }
  // Sight words: "Find the word was. As in: it was fun." is an askLine; the speaker button says the short form.
  for (const set of SIGHT_WORDS) for (const s of set) add(`${s.text}. As in: ${s.phrase}.`);
  // Grade 1-2 reading
  if (!except.includes("sight-words-2")) for (const set of SIGHT_WORDS_2) for (const s of set) add(`${s.text}. As in: ${s.phrase}.`);

  return [...out.values()].sort((a, b) => (a.speed + a.text).localeCompare(b.speed + b.text));
}

// Grade 1-2 math
/** Lines said by the grade 1-2 math screens themselves (MathTasks2.tsx). */
const MATH2_SCREEN_LINES = [
  "Look at the tens first.", "The tens are the same, so look at the ones.", "Ten ones make a ten.",
  "Let's swap a ten for ten ones.", "The short hand points to the hour.",
  "The long hand at the bottom means half past.", "The long hand at the top means o'clock.",
];

/**
 * Grade 1-2 math: every line only those skills say. They were added after the last recording, so the clip check
 * leaves them out until tools/voice/generate.ts is run again; until then they use the device voice.
 */
export function math2Lines(): Set<string> {
  const out = new Set<string>();
  const add = (text: string) => out.add(`normal|${text}`);
  for (const item of allItems(1500).filter(isMath2)) {
    for (const sentence of sentencesOf(askLine(item))) add(sentence);
    add(togetherLine(item));
    for (const f of FINDINGS) add(hintLine(f, item));
  }
  for (const list of [PRAISE["bigger-first"], PRAISE["tens-and-ones"]]) for (const praise of list ?? []) add(praise);
  for (const text of MATH2_SCREEN_LINES) add(text);
  for (let n = 21; n <= 100; n++) add(String(n));
  return out;
}

/** Every single speech sound a word can be split into. */
export function allSounds(except: readonly SkillId[] = []): Sound[] {
  const sounds = new Set<string>();
  for (const word of ALL_WORDS) for (const s of word.sounds) sounds.add(s);
  // Grade 1-2 reading
  for (const [skill, groups] of Object.entries(DECODE_WORDS)) {
    if (!except.includes(skill as SkillId)) for (const word of groups.flat()) for (const s of word.sounds) sounds.add(s);
  }
  return [...sounds].sort().map((sound) => ({ sound }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const lines = allLines();
  if (process.argv.includes("--list")) {
    for (const l of lines) console.log(`${l.speed}\t${l.text}`);
  } else {
    const chars = lines.reduce((n, l) => n + l.text.length, 0);
    console.log(`${lines.length} lines (${lines.filter((l) => l.speed === "slow").length} slow), ${chars} characters`);
    console.log(`${allSounds().length} sounds: ${allSounds().map((s) => s.sound).join(" ")}`);
  }
}
