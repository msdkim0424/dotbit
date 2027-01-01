// The tutor's brain. No screen, sound or storage in here, so all of it can be tested.
//
// 1. diagnose*: what a child did (which dots, in what order, which wrong picture) to a finding: how they are thinking.
// 2. applyResult: what they know now. Three rules come from FiveStudy: a right answer after help doesn't count as
//    knowing; nothing counts as learned until it is right again on a later day; reviews come after 1, 3, 7, 14, 30 days.
// 3. nextSkill / makeItem: what to do next. A miss comes straight back with new numbers, then again tomorrow.
//    A child who has never missed in a strand skips ahead, so a six-year-old isn't kept counting to three.

import {
  ALL_WORDS,
  DIGRAPH_WORDS,
  DIGRAPHS,
  FIRST_SET,
  FOUR_SOUND_WORDS,
  LETTER_GROUPS,
  LETTERS,
  LISTEN_WORDS,
  LOOKALIKES,
  MIRRORS,
  NUMBERS,
  READABLE_WORDS,
  SIGHT_WORDS,
  SOUNDS_SAME,
  THREE_SOUND_WORDS,
  TWO_SOUND_WORDS,
  graphemesOf,
  type LetterForm,
  type SightWord,
  type Word,
} from "./content.ts";
import { answerOfWrite2, buildWrite2, itemKeyWrite2, WRITE2_LADDER, type WriteItem2 } from "./engineWrite2.ts";
// Grade 1-2 math
import { SHAPE_COUSINS, SIDES, STORIES, ALL_SHAPES, FIRST_SHAPES, SIDED_SHAPES, nextHour, prevHour, timeText, type ShapeLook, type ShapeName } from "./contentMath2.ts";
// Grade 1-2 reading
import {
  DECODE_WORDS, IN_PLACES, LOOKALIKES_2, ON_PLACES, ORDER_SENTENCES, PHRASE_THINGS, RHYME_FAMILIES, RHYME_TRICKY,
  SIGHT_SOUNDS, SIGHT_WORDS_2, SOUNDS_SAME_2, STORIES as READ_STORIES, VERBS, WHAT, WHO, formOf, frameOf, lexicon, taughtBy, wordsOf,
  type Ask, type DecodeSkill, type Form, type ReadWord, type SightWord2, type StoryThing, type Thing,
} from "./contentRead2.ts";

import type { HabitOf } from "../landing/friends.ts";
import type { Dream } from "./dream.ts";
import type { Strand } from "./plan.ts";
import type { Idea } from "./talk.ts";

export { SESSION_PLAN, type Strand } from "./plan.ts";
export { diagnoseWriting, type StrokeTrace } from "./trace.ts";

export type SkillId =
  // Math
  | "count" | "subitize" | "compare" | "one-more" | "one-less" | "add-see" | "count-20" | "add-cover"
  | "take-see" | "bonds-5" | "take-cover" | "bonds-10" | "make-ten"
  // Reading
  | "sounds-2" | "first-sound" | "first-letter" | "sounds-3" | "last-sound" | "read-word" | "sight-words"
  | "digraph" | "read-digraph" | "read-blend"
  // Writing
  | "write-letter" | "write-letter-2" | "write-number"
  // Grade 1-2 writing
  | "write-capital" | "write-sound" | "spell-cvc" | "sentence-build" | "spell-digraph" | "sentence-fix"
  | "spell-tricky" | "look-cover-write" | "spell-long" | "missing-word"
  // Grade 1-2 math
  | "doubles" | "add-20" | "take-20" | "missing-part" | "word-problem" | "tens-ones" | "compare-100"
  | "skip-count" | "ten-more" | "shapes" | "clock" | "add-2digit" | "coins" | "take-2digit"
  // Grade 1-2 reading
  | "read-ng-nk" | "read-phrase" | "read-magic-e" | "sight-words-2" | "read-teams-1" | "read-sentence" | "read-teams-2"
  | "read-r-vowels" | "read-rhyme" | "read-suffix" | "read-compound" | "read-order" | "read-story";

/**
 * Each strand is one ladder, easiest first. Skills already saved on devices keep their names and their order
 * relative to each other; new ones slot in between.
 */
export const LADDERS: Record<Strand, SkillId[]> = {
  math: [
    "count", "subitize", "compare", "one-more", "one-less", "add-see", "count-20", "add-cover",
    "take-see", "bonds-5", "take-cover", "bonds-10", "make-ten",
    // Grade 1-2 math
    "doubles", "add-20", "take-20", "missing-part", "word-problem", "tens-ones", "compare-100",
    "skip-count", "ten-more", "shapes", "clock", "add-2digit", "coins", "take-2digit",
  ],
  read: [
    "sounds-2", "first-sound", "first-letter", "sounds-3", "last-sound", "read-word", "sight-words",
    "digraph", "read-digraph", "read-blend",
    // Grade 1-2 reading
    "read-ng-nk", "read-phrase", "read-magic-e", "sight-words-2", "read-teams-1", "read-sentence", "read-teams-2",
    "read-r-vowels", "read-rhyme", "read-suffix", "read-compound", "read-order", "read-story",
  ],
  write: [
    "write-letter", "write-letter-2", "write-number",
    // Grade 1-2 writing
    ...WRITE2_LADDER,
  ],
};
export const ALL_SKILLS: SkillId[] = [...LADDERS.math, ...LADDERS.read, ...LADDERS.write];

export function strandOf(skill: SkillId): Strand {
  if (LADDERS.math.includes(skill)) return "math";
  return LADDERS.read.includes(skill) ? "read" : "write";
}

export type Finding =
  // Right answers: how they got there
  | "knew-it" | "in-head" | "count-on" | "count-all" | "heard-all" | "read-it" | "wrote-it" | "saw-it" | "used-ten"
  // Counting and adding
  | "double-count" | "skipped-one" | "one-group" | "only-visible" | "recount-start" | "off-by-one" | "guess"
  // One more, one less, taking away
  | "no-change" | "wrong-way" | "counted-gone" | "count-back-start"
  // Comparing, number bonds, teens
  | "looks-bigger" | "more-for-fewer" | "gave-part" | "gave-whole" | "stopped-at-ten"
  // Sounds and reading
  | "whole-word" | "two-chunks" | "missed-sound" | "extra-sound" | "hears-end" | "hears-start" | "sound-mixup"
  | "mirror" | "letter-mixup" | "half-digraph" | "first-letter-only" | "end-only" | "picture-guess" | "word-flip"
  // Writing
  | "starts-low" | "backwards" | "lost-path"
  // Grade 1-2 writing
  | "spelled-it" | "letter-reversal" | "phonetic-but-wrong" | "wrong-vowel" | "letter-order" | "wrong-letter"
  | "no-capital" | "no-full-stop" | "small-i" | "word-order" | "meaning-miss" | "grammar-slip" | "sound-alike"
  // Grade 1-2 math. Right: started from the bigger number, used tens and ones.
  | "bigger-first" | "tens-and-ones"
  // Grade 1-2 math. Slips.
  | "double-only" | "added-all" | "wrong-operation" | "smaller-from-bigger" | "reversed-digits"
  | "counted-tens-as-ones" | "off-by-ten" | "looked-at-ones" | "counted-by-ones" | "wrong-step" | "changed-ones"
  | "no-regroup" | "swapped-hands" | "between-hours" | "half-mixup" | "counted-coins" | "coin-mixup"
  | "turned-shape" | "shape-mixup"
  // Grade 1-2 reading: words
  | "ng-nk-mixup" | "ignored-silent-e" | "first-vowel-only" | "vowel-mixup" | "ignored-r" | "first-part-only"
  | "last-part-only" | "guessed-word"
  // Grade 1-2 reading: phrases, rhymes, endings, sentences and stories
  | "missed-s" | "read-half" | "near-rhyme" | "spelling-not-sound" | "dropped-ending" | "wrong-ending"
  | "swapped-roles" | "not-a-sentence" | "wrong-question" | "detail-mixup" | "not-in-text";

export type Item =
  | { kind: "count"; skill: "count"; n: number }
  /** Dots shown for a moment, then hidden: how many without counting? */
  | { kind: "flash"; skill: "subitize"; n: number; pattern: "dice" | "frame" | "line"; ms: number }
  /** Two groups (or two numbers): which is more, or which is fewer? */
  | { kind: "compare"; skill: "compare"; a: number; b: number; ask: "more" | "fewer"; spread: "a" | "b" | null; numerals: boolean }
  /** One more or one less than n, shown as dots, under a cup, or as a bare number. */
  | { kind: "step"; skill: "one-more" | "one-less"; n: number; show: "dots" | "cup" | "number" }
  | { kind: "add"; skill: "add-see" | "add-cover"; a: number; b: number }
  /** A full ten and some more. */
  | { kind: "teen"; skill: "count-20"; n: number }
  /** n were there and k went away. */
  | { kind: "take"; skill: "take-see" | "take-cover"; n: number; k: number }
  /** A five or ten frame with `part` filled: how many more to fill it? */
  | { kind: "bond"; skill: "bonds-5" | "bonds-10"; whole: 5 | 10; part: number }
  /** a + b across ten, with a ten frame to fill first. */
  | { kind: "make-ten"; skill: "make-ten"; a: number; b: number }
  | { kind: "sounds"; skill: "sounds-2" | "sounds-3"; word: Word }
  /** Which picture starts (or ends) with the same sound as this one? */
  | { kind: "match"; skill: "first-sound" | "last-sound"; word: Word; options: Word[] }
  | { kind: "letter"; skill: "first-letter" | "digraph"; word: Word; options: string[] }
  | { kind: "read"; skill: "read-word" | "read-digraph" | "read-blend"; word: Word; options: Word[] }
  /** Hear a word, find it written. */
  | { kind: "sight"; skill: "sight-words"; word: SightWord; options: string[] }
  | { kind: "write"; skill: "write-letter" | "write-letter-2" | "write-number"; form: LetterForm; level: number }
  // Grade 1-2 writing
  | WriteItem2
  // Grade 1-2 math
  /** A double (6 + 6) or a near double (6 + 7), shown as two rows that line up. */
  | { kind: "double"; skill: "doubles"; a: number; b: number }
  /** Adding within 20: put one number "in your head" (under the cup) and count on the other. */
  | { kind: "add-20"; skill: "add-20"; a: number; b: number }
  /** n in two ten frames, k go away. */
  | { kind: "take-20"; skill: "take-20"; n: number; k: number }
  /** a + ? = whole (or ? + a = whole when `first` is false). */
  | { kind: "missing"; skill: "missing-part"; a: number; whole: number; first: boolean }
  /** A short story the buddy reads: STORIES[story] with the numbers a and b. */
  | { kind: "story"; skill: "word-problem"; story: number; a: number; b: number }
  /** Ten sticks and ones: how many (from the options), or build the number. `jumbled`: ones drawn before the tens. */
  | { kind: "place"; skill: "tens-ones"; n: number; build: boolean; jumbled: boolean; options: number[] }
  | { kind: "compare-2d"; skill: "compare-100"; a: number; b: number; ask: "more" | "fewer"; blocks: boolean }
  /** Counting by step: the numbers shown, then what comes next. */
  | { kind: "skip"; skill: "skip-count"; step: 2 | 5 | 10; shown: number[]; options: number[] }
  | { kind: "ten-more"; skill: "ten-more"; n: number; dir: 1 | -1; blocks: boolean; options: number[] }
  | { kind: "add-2d"; skill: "add-2digit"; a: number; b: number; options: number[] }
  | { kind: "take-2d"; skill: "take-2digit"; a: number; b: number; options: number[] }
  /** Read the clock (choose a time), or `set` it by turning the knob. */
  | { kind: "clock"; skill: "clock"; hour: number; half: boolean; set: boolean; options: string[] }
  /** Coins in cents, in the order they are laid out. */
  | { kind: "coins"; skill: "coins"; coins: number[]; options: number[] }
  /** Find the shape with this name, or count its sides. */
  | { kind: "shape"; skill: "shapes"; ask: "find" | "sides"; target: ShapeLook; options: ShapeLook[] }
  // Grade 1-2 reading
  /** See a picture, find its word among near misses that each stand for one way of misreading it. */
  | { kind: "decode"; skill: DecodeSkill; word: ReadWord; options: string[] }
  | { kind: "sight"; skill: "sight-words-2"; word: SightWord2; options: string[] }
  /** Read a phrase ("2 cats and a hen"), find the picture that shows it. */
  | { kind: "phrase"; skill: "read-phrase"; text: string; parts: PhrasePart[]; options: PhrasePart[][] }
  /** Read a sentence or a little story, answer who, what or where by picking a picture. */
  | { kind: "question"; skill: "read-sentence" | "read-story"; lines: string[]; question: string; ask: Ask; answer: StoryThing; cast: StoryThing[]; options: StoryThing[] }
  /** Which written word rhymes with this one? */
  | { kind: "rhyme"; skill: "read-rhyme"; word: RhymeWord; options: RhymeWord[] }
  /** Which word fits the gap: jump, jumps, jumping or jumped? */
  | { kind: "fit"; skill: "read-suffix"; before: string; after: string; base: string; form: Form; forms: Record<Form, string>; options: string[] }
  /** Three sentences with the same words: which one makes sense? */
  | { kind: "order"; skill: "read-order"; right: string; swapped: string; scrambled: string; options: string[] };

// Grade 1-2 reading
export interface PhrasePart {
  thing: Thing;
  n: number;
}
export interface RhymeWord {
  text: string;
  sounds: string[];
}

export function itemKey(item: Item): string {
  switch (item.kind) {
    case "count": return `count:${item.n}`;
    case "flash": return `subitize:${item.n}:${item.pattern}`;
    case "compare": return `compare:${item.a}-${item.b}:${item.ask}${item.numerals ? ":n" : ""}`;
    case "step": return `${item.skill}:${item.n}`;
    case "add": return `${item.skill}:${item.a}+${item.b}`;
    case "teen": return `count-20:${item.n}`;
    case "take": return `${item.skill}:${item.n}-${item.k}`;
    case "bond": return `${item.skill}:${item.part}`;
    case "make-ten": return `make-ten:${item.a}+${item.b}`;
    case "write": return `${item.skill === "write-number" ? "number" : "write"}:${item.form.letter}`;
    case "sight": return `sight:${item.word.text}`;
    // Grade 1-2 writing
    case "capital":
    case "sound-letter":
    case "spell":
    case "pick-spelling":
    case "build-sentence":
    case "fix-sentence":
    case "cloze": return itemKeyWrite2(item);
    // Grade 1-2 math
    case "double": case "add-20": case "take-20": case "missing": case "story": case "place": case "compare-2d":
    case "skip": case "ten-more": case "add-2d": case "take-2d": case "clock": case "coins": case "shape":
      return math2Key(item);
    default: return `${item.skill}:${item.word.text}`;
    // Grade 1-2 reading
    case "phrase": return `read-phrase:${item.text}`;
    case "question": return `${item.skill}:${item.lines.join(" ")}|${item.question}`;
    case "rhyme": return `read-rhyme:${item.word.text}`;
    case "fit": return `read-suffix:${item.before} ${item.base}`;
    case "order": return `read-order:${item.right}`;
  }
}

/** The right answer: a number, a side, a letter chunk or a word. */
export function answerOf(item: Item): number | string | null {
  switch (item.kind) {
    case "count":
    case "flash":
    case "teen": return item.n;
    case "add":
    case "make-ten": return item.a + item.b;
    case "step": return item.n + (item.skill === "one-more" ? 1 : -1);
    case "take": return item.n - item.k;
    case "bond": return item.whole - item.part;
    case "compare": {
      const bigger = item.a > item.b ? "a" : "b";
      return item.ask === "more" ? bigger : bigger === "a" ? "b" : "a";
    }
    case "sounds": return item.word.sounds.length;
    case "letter": return graphemesOf(item.word)[0];
    case "match": {
      const at = item.skill === "first-sound" ? 0 : -1;
      return item.options.find((o) => o.text !== item.word.text && o.sounds.at(at) === item.word.sounds.at(at))?.text ?? null;
    }
    case "read": return item.word.text;
    case "sight": return item.word.text;
    case "write": return null;
    // Grade 1-2 writing
    case "capital":
    case "sound-letter":
    case "spell":
    case "pick-spelling":
    case "build-sentence":
    case "fix-sentence":
    case "cloze": return answerOfWrite2(item);
    // Grade 1-2 math
    case "double": case "add-20": case "take-20": case "missing": case "story": case "place": case "compare-2d":
    case "skip": case "ten-more": case "add-2d": case "take-2d": case "clock": case "coins": case "shape":
      return math2Answer(item);
    // Grade 1-2 reading
    case "decode": return item.word.text;
    case "phrase": return item.text;
    case "question": return item.answer.text;
    case "rhyme": return item.options.find((o) => rimeOf(o.sounds) === rimeOf(item.word.sounds))?.text ?? null;
    case "fit": return item.forms[item.form];
    case "order": return item.right;
  }
}

/** Number keys an item needs: up to 10, or up to 20 for the teens. */
export function keysFor(item: Item): number {
  // Grade 1-2 math
  if (isMath2(item)) return math2Keys(item);
  if (item.kind === "teen" || item.kind === "make-ten" || (item.kind === "step" && item.show === "number")) return 20;
  const answer = answerOf(item);
  return typeof answer === "number" && answer > 10 ? 20 : 10;
}

// ---------------------------------------------------------------------------
// Findings
// ---------------------------------------------------------------------------

export interface Diagnosis {
  correct: boolean;
  finding: Finding;
}

/** Quicker than this without touching a dot: knew it, or guessed it. */
export const QUICK_MS = 4000;

export interface Tap {
  group: "a" | "b";
  index: number;
}

const tapSummary = (taps: Tap[]) => {
  const seen = new Set(taps.map((t) => `${t.group}${t.index}`));
  return {
    a: [...seen].filter((k) => k[0] === "a").length,
    b: [...seen].filter((k) => k[0] === "b").length,
    unique: seen.size,
    repeats: taps.length - seen.size,
  };
};

const rightNoTouch = (ms: number): Finding => (ms < QUICK_MS ? "knew-it" : "in-head");

export function diagnoseCount(n: number, taps: Tap[], answer: number, ms: number): Diagnosis {
  const t = tapSummary(taps);
  if (answer === n) {
    if (t.unique === 0) return { correct: true, finding: rightNoTouch(ms) };
    return { correct: true, finding: "count-all" };
  }
  if (t.repeats > 0 && answer > n) return { correct: false, finding: "double-count" };
  if (t.unique > 0 && answer < n) return { correct: false, finding: "skipped-one" };
  if (t.unique === 0 && ms < QUICK_MS) return { correct: false, finding: "guess" };
  return { correct: false, finding: "off-by-one" };
}

export function diagnoseAdd(
  item: { a: number; b: number; covered: boolean },
  taps: Tap[],
  answer: number,
  ms: number
): Diagnosis {
  const { a, b, covered } = item;
  const sum = a + b;
  const t = tapSummary(taps);
  if (answer === sum) {
    if (t.unique === 0) return { correct: true, finding: rightNoTouch(ms) };
    if (covered) return { correct: true, finding: "count-on" };
    // Touching only one group means the other one was already a number in their head.
    const oneGroupOnly = (t.a === 0 && t.b === b) || (t.b === 0 && t.a === a);
    if (oneGroupOnly) return { correct: true, finding: "count-on" };
    return { correct: true, finding: t.unique === sum ? "count-all" : "in-head" };
  }
  if (covered) {
    if (answer === b) return { correct: false, finding: "only-visible" };
    // 5 and 2 more: "five, six" lands on 6. The first number was counted again.
    if (answer === sum - 1) return { correct: false, finding: "recount-start" };
    if (answer === a) return { correct: false, finding: "one-group" };
  } else {
    if (t.unique < sum && (answer === a || answer === b)) return { correct: false, finding: "one-group" };
    if (t.repeats > 0 && answer > sum) return { correct: false, finding: "double-count" };
    if (t.unique > 0 && t.unique < sum && answer === t.unique) return { correct: false, finding: "skipped-one" };
  }
  if (t.unique === 0 && ms < QUICK_MS) return { correct: false, finding: "guess" };
  return { correct: false, finding: "off-by-one" };
}

/** Dots seen for a moment. Right with no second look: they saw the amount, they didn't count it. */
export function diagnoseFlash(n: number, answer: number, peeks: number): Diagnosis {
  if (answer === n) return { correct: true, finding: peeks === 0 ? "saw-it" : "in-head" };
  return { correct: false, finding: Math.abs(answer - n) === 1 ? "off-by-one" : "guess" };
}

/** Which side they chose. Picking the group that takes up more room is the classic slip at four and five. */
export function diagnoseCompare(item: Extract<Item, { kind: "compare" }>, picked: "a" | "b"): Diagnosis {
  if (picked === answerOf(item)) return { correct: true, finding: "knew-it" };
  if (item.spread && picked === item.spread) return { correct: false, finding: "looks-bigger" };
  if (item.ask === "fewer") return { correct: false, finding: "more-for-fewer" };
  return { correct: false, finding: "guess" };
}

export function diagnoseStep(item: Extract<Item, { kind: "step" }>, taps: Tap[], answer: number, ms: number): Diagnosis {
  const dir = item.skill === "one-more" ? 1 : -1;
  const t = tapSummary(taps);
  if (answer === item.n + dir) {
    if (t.unique === 0) return { correct: true, finding: rightNoTouch(ms) };
    // Touching only the one that came or went: the number was already in their head.
    return { correct: true, finding: t.a > 0 ? "count-all" : "in-head" };
  }
  if (answer === item.n) return { correct: false, finding: "no-change" };
  if (answer === item.n - dir) return { correct: false, finding: "wrong-way" };
  if (t.unique === 0 && ms < QUICK_MS) return { correct: false, finding: "guess" };
  return { correct: false, finding: "off-by-one" };
}

/** Taps: group "a" are the ones that stay, group "b" the ones that went away. */
export function diagnoseTake(item: Extract<Item, { kind: "take" }>, taps: Tap[], answer: number, ms: number): Diagnosis {
  const { n, k } = item;
  const left = n - k;
  const covered = item.skill === "take-cover";
  const t = tapSummary(taps);
  if (answer === left) {
    if (t.unique === 0) return { correct: true, finding: rightNoTouch(ms) };
    // Counting back on the ones leaving, from the number in the cup, is the same trick as counting on.
    if (covered) return { correct: true, finding: t.b > 0 ? "count-on" : "in-head" };
    return { correct: true, finding: t.a === left && t.b === 0 ? "count-all" : "in-head" };
  }
  if (answer === n) return { correct: false, finding: "no-change" };
  if (answer === k) return { correct: false, finding: "counted-gone" };
  if (answer === n + k) return { correct: false, finding: "wrong-way" };
  // 7 in the cup, 2 hop out: "seven, six" lands on 6. The starting number was counted as one of the leavers.
  if (covered && answer === left + 1) return { correct: false, finding: "count-back-start" };
  if (!covered && t.repeats > 0 && answer > left) return { correct: false, finding: "double-count" };
  if (!covered && t.a > 0 && t.a < left && answer === t.a) return { correct: false, finding: "skipped-one" };
  if (t.unique === 0 && ms < QUICK_MS) return { correct: false, finding: "guess" };
  return { correct: false, finding: "off-by-one" };
}

/** `filled`: empty squares they touched to fill in before answering. */
export function diagnoseBond(item: Extract<Item, { kind: "bond" }>, filled: number, answer: number, ms: number): Diagnosis {
  const missing = item.whole - item.part;
  if (answer === missing) return { correct: true, finding: filled > 0 ? "count-all" : rightNoTouch(ms) };
  if (answer === item.part) return { correct: false, finding: "gave-part" };
  if (answer === item.whole) return { correct: false, finding: "gave-whole" };
  if (filled === 0 && ms < QUICK_MS) return { correct: false, finding: "guess" };
  return { correct: false, finding: Math.abs(answer - missing) === 1 ? "off-by-one" : "guess" };
}

/** Taps: group "a" are the ten in the full frame, group "b" the ones after it. */
export function diagnoseTeen(n: number, taps: Tap[], answer: number, ms: number): Diagnosis {
  const extra = n - 10;
  const t = tapSummary(taps);
  if (answer === n) {
    if (t.unique === 0) return { correct: true, finding: rightNoTouch(ms) };
    // Only the ones after the ten: the full frame was already "ten" in their head.
    if (t.a === 0 && t.b === extra) return { correct: true, finding: "used-ten" };
    return { correct: true, finding: t.unique >= n ? "count-all" : "in-head" };
  }
  if (answer === 10) return { correct: false, finding: "stopped-at-ten" };
  if (answer === extra) return { correct: false, finding: "one-group" };
  if (t.repeats > 0 && answer > n) return { correct: false, finding: "double-count" };
  if (t.unique > 0 && t.unique < n && answer === t.unique) return { correct: false, finding: "skipped-one" };
  if (t.unique === 0 && ms < QUICK_MS) return { correct: false, finding: "guess" };
  return { correct: false, finding: "off-by-one" };
}

/** `moved`: counters slid into the first frame. `counted`: the rest touched one by one. */
export function diagnoseMakeTen(
  item: Extract<Item, { kind: "make-ten" }>,
  moved: number,
  counted: number,
  answer: number,
  ms: number
): Diagnosis {
  const sum = item.a + item.b;
  if (answer === sum) {
    if (moved >= 10 - item.a) return { correct: true, finding: "used-ten" };
    if (moved === 0 && counted === 0) return { correct: true, finding: rightNoTouch(ms) };
    return { correct: true, finding: "count-all" };
  }
  if (answer === 10) return { correct: false, finding: "stopped-at-ten" };
  if (answer === item.a || answer === item.b) return { correct: false, finding: "one-group" };
  if (Math.abs(answer - sum) === 1) return { correct: false, finding: "off-by-one" };
  return { correct: false, finding: "guess" };
}

export function diagnoseSounds(word: Word, lit: number): Diagnosis {
  const n = word.sounds.length;
  if (lit === n) return { correct: true, finding: "heard-all" };
  if (lit <= 1) return { correct: false, finding: "whole-word" };
  if (lit > n) return { correct: false, finding: "extra-sound" };
  return { correct: false, finding: lit === 2 && n === 3 ? "two-chunks" : "missed-sound" };
}

/** Matching by sound, not by letter: cat and kite start the same. */
export function diagnoseMatch(item: Extract<Item, { kind: "match" }>, picked: Word): Diagnosis {
  const first = item.skill === "first-sound";
  const same = (x: Word, at: number) => x.sounds.at(at) === item.word.sounds.at(at);
  if (picked.text !== item.word.text && same(picked, first ? 0 : -1)) return { correct: true, finding: "heard-all" };
  if (first && same(picked, -1)) return { correct: false, finding: "hears-end" };
  if (!first && same(picked, 0)) return { correct: false, finding: "hears-start" };
  return { correct: false, finding: "sound-mixup" };
}

/** The letter that makes a word's last sound, when one plain letter does. */
export function endLetter(word: Word): string | null {
  const g = graphemesOf(word);
  if (g.length === word.sounds.length) {
    const last = g[g.length - 1];
    if (last.length === 1) return last;
    return ({ ck: "k", ll: "l", gg: "g", ss: "s", ff: "f" } as Record<string, string>)[last] ?? null;
  }
  const sound = word.sounds[word.sounds.length - 1];
  return sound.length === 1 && word.text.endsWith(sound) ? sound : null;
}

export function diagnoseLetter(word: Word, picked: string): Diagnosis {
  const first = word.text[0];
  if (picked === first) return { correct: true, finding: "heard-all" };
  if (MIRRORS[first]?.includes(picked)) return { correct: false, finding: "mirror" };
  if (picked === endLetter(word)) return { correct: false, finding: "hears-end" };
  return { correct: false, finding: "letter-mixup" };
}

/** sh, ch, th: two letters, one sound. Choosing just the s of sh is the usual slip. */
export function diagnoseDigraph(word: Word, picked: string): Diagnosis {
  const first = graphemesOf(word)[0];
  if (picked === first) return { correct: true, finding: "heard-all" };
  if (picked === first[0]) return { correct: false, finding: "half-digraph" };
  if ((DIGRAPHS as readonly string[]).includes(picked)) return { correct: false, finding: "sound-mixup" };
  return { correct: false, finding: "letter-mixup" };
}

/** True when `short` is `long` with one letter taken out: fog in frog, ten in tent. */
export function dropsOneLetter(long: string, short: string): boolean {
  if (long.length !== short.length + 1) return false;
  for (let i = 0; i < long.length; i++) if (long.slice(0, i) + long.slice(i + 1) === short) return true;
  return false;
}

export function diagnoseRead(word: Word, picked: Word): Diagnosis {
  if (picked.text === word.text) return { correct: true, finding: "read-it" };
  if (dropsOneLetter(word.text, picked.text)) return { correct: false, finding: "missed-sound" };
  if (picked.text[0] === word.text[0]) return { correct: false, finding: "first-letter-only" };
  if (picked.text.slice(-1) === word.text.slice(-1)) return { correct: false, finding: "end-only" };
  return { correct: false, finding: "picture-guess" };
}

export function diagnoseSight(word: SightWord, picked: string): Diagnosis {
  if (picked === word.text) return { correct: true, finding: "read-it" };
  if (picked.length > 1 && [...picked].reverse().join("") === word.text) return { correct: false, finding: "word-flip" };
  if (picked[0].toLowerCase() === word.text[0].toLowerCase()) return { correct: false, finding: "first-letter-only" };
  return { correct: false, finding: "guess" };
}

// ---------------------------------------------------------------------------
// What the child knows
// ---------------------------------------------------------------------------

export interface Evidence {
  /** Whole days, so "a later day" is easy to check. */
  day: number;
  /** Right the first time, on their own. */
  ok: boolean;
  /** First thing they did on the item. */
  finding: Finding;
}

export interface SkillState {
  recent: Evidence[];
  level: number;
  /** -1: still learning. 0: got it, not yet seen again. 1+: remembered on that many later visits. */
  step: number;
  due: number | null;
}

export type Progress = Partial<Record<SkillId, SkillState>>;

export const REVIEW_DAYS = [1, 3, 7, 14, 30] as const;
const KEEP = 10;

export const newSkill = (): SkillState => ({ recent: [], level: 1, step: -1, due: null });

/**
 * A letter turned round says nothing about whether they know their letters, or can spell. It comes back (nextSkill), but it
 * never holds them back: most children do it for years.
 */
const TURNED: Finding[] = ["mirror", "letter-reversal"];
const turnedRound = (e: { ok: boolean; finding: Finding }): boolean => !e.ok && TURNED.includes(e.finding);
const missed = (e: { ok: boolean; finding: Finding }): boolean => !e.ok && !turnedRound(e);

const looksSolid = (recent: Evidence[]): boolean => {
  const last = recent.slice(-4);
  if (!last.length || !last[last.length - 1].ok) return false;
  // Two clean ones straight away: they arrived knowing this. Don't make them sit through it.
  if (recent.length === 2) return recent.every((e) => e.ok);
  return last.filter((e) => e.ok).length >= 3;
};

export function applyResult(state: SkillState | undefined, ev: Evidence): SkillState {
  const s = state ?? newSkill();
  const recent = [...s.recent, ev].slice(-KEEP);
  if (turnedRound(ev)) return { ...s, recent, due: ev.day + 1 };
  let { level, step, due } = s;

  const counted = recent.filter((e) => !turnedRound(e));
  const lastTwo = counted.slice(-2);
  if (lastTwo.length === 2 && lastTwo.every((e) => e.ok)) level = Math.min(3, level + 1);
  else if (lastTwo.length === 2 && lastTwo.every((e) => !e.ok)) level = Math.max(1, level - 1);

  if (step >= 0) {
    if (!ev.ok) {
      step = -1;
      due = ev.day + 1;
    } else if (due !== null && ev.day >= due) {
      step += 1;
      due = ev.day + REVIEW_DAYS[Math.min(step, REVIEW_DAYS.length - 1)];
    }
  } else if (looksSolid(counted)) {
    step = 0;
    due = ev.day + REVIEW_DAYS[0];
  } else {
    due = ev.ok ? due : ev.day + 1;
  }
  return { recent, level, step, due };
}

export const isSolid = (s: SkillState | undefined): boolean => !!s && s.step >= 0;
export const isRemembered = (s: SkillState | undefined): boolean => !!s && s.step >= 1;

/** The highest rung that is solid, or -1. Rungs below it that were never tried are taken as known. */
export function topSolid(strand: Strand, progress: Progress): number {
  const ladder = LADDERS[strand];
  for (let i = ladder.length - 1; i >= 0; i--) if (isSolid(progress[ladder[i]])) return i;
  return -1;
}

/** The lowest rung they were ever asked. Most start on the first. For those who start higher up (lookout.ts), the ones below are taken as known. */
const lowest = (ladder: SkillId[], progress: Progress): number => Math.max(0, ladder.findIndex((id) => progress[id]));

/** Where a child is on a strand: the rung they are working on now. */
export function frontier(strand: Strand, progress: Progress): SkillId | null {
  const ladder = LADDERS[strand];
  const from = Math.max(topSolid(strand, progress) + 1, lowest(ladder, progress));
  return ladder.find((id, i) => i >= from && !isSolid(progress[id])) ?? null;
}

// ---------------------------------------------------------------------------
// What to do next
// ---------------------------------------------------------------------------

export interface LogEntry {
  skill: SkillId;
  key: string;
  ok: boolean;
  /** What the first try showed. */
  finding: Finding;
  /** A skill they missed on an earlier day, or one due for review. */
  comeback: boolean;
  /** How they said they worked it out, when asked. For the note only: what they know never depends on being heard right. */
  told?: { idea: Idea; sum: string };
  /** What it was about, for Nora to dream of. */
  thing?: Dream;
  /** A puzzle that could show what a parent asked Nora to look for (lookout.ts): did it? */
  saw?: { who: HabitOf; did: boolean };
}

/** How far a child who has never missed jumps once a rung is solid. Writing has two turns a night, so it leaps too. */
const JUMP: Record<Strand, number> = { math: 3, read: 2, write: 2 };

/** The lowest rung where a first try was missed, tonight or before. Below it, they are still finding where they belong. */
function lowestMiss(strand: Strand, progress: Progress, mine: LogEntry[]): number {
  const at = LADDERS[strand].findIndex((id) => progress[id]?.recent.some(missed) || mine.some((e) => e.skill === id && missed(e)));
  return at < 0 ? Infinity : at;
}

export function nextSkill(
  strand: Strand,
  progress: Progress,
  log: LogEntry[],
  day: number
): { skill: SkillId; comeback: boolean } {
  const ladder = LADDERS[strand];
  const mine = log.filter((e) => strandOf(e.skill) === strand);

  // 1. Just missed it: the same idea straight away, with new numbers.
  const last = mine[mine.length - 1];
  if (last && !last.ok) {
    const missesInARow = [...mine].reverse().findIndex((e) => e.skill !== last.skill || e.ok);
    const streak = missesInARow === -1 ? mine.length : missesInARow;
    // Three misses running: step down a rung instead of wearing them out. Or halfway down, if they started here.
    const rung = ladder.indexOf(last.skill);
    if (streak >= 3 && rung > 0) return { skill: ladder[lowest(ladder, progress) < rung ? rung - 1 : Math.floor(rung / 2)], comeback: false };
    // Hearing sounds and knowing letters grow side by side, so a child stuck on the first can try the second.
    if (streak >= 3 && strand === "read") return { skill: ladder[1], comeback: false };
    return { skill: last.skill, comeback: false };
  }

  // 2. Something from an earlier day is due and hasn't come up tonight. What is far ahead of them waits until they get there.
  const now = frontier(strand, progress);
  const reach = now ? ladder.indexOf(now) + JUMP[strand] : ladder.length;
  const due = ladder.find((id, i) => {
    const s = progress[id];
    return i <= reach && !!s && s.due !== null && s.due <= day && !mine.some((e) => e.skill === id);
  });
  if (due) return { skill: due, comeback: true };

  const top = topSolid(strand, progress);

  // 3. Placement: every first try right so far. Finish the rung being tried, then leap ahead.
  const end = lowestMiss(strand, progress, mine);
  const leap = Math.min(top + JUMP[strand], ladder.length - 1);
  if (leap < end) {
    const trying = ladder.find((id, i) => i > top && i < end && (progress[id]?.recent.length ?? 0) > 0 && !isSolid(progress[id]));
    if (trying) return { skill: trying, comeback: false };
    if (top === -1) return { skill: ladder[lowest(ladder, progress)], comeback: false };
    if (top < ladder.length - 1) return { skill: ladder[leap], comeback: false };
  }

  // 4. The rung they're working on. After three in a row of it, one they know, as a breather.
  if (now) {
    const lastThree = mine.slice(-3);
    if (top >= 0 && lastThree.length === 3 && lastThree.every((e) => e.skill === now)) {
      return { skill: ladder[top], comeback: false };
    }
    return { skill: now, comeback: false };
  }

  // 5. All solid: whichever of the top rungs was practised longest ago.
  const lastSeen = (id: SkillId) => {
    const tonight = mine.map((e) => e.skill).lastIndexOf(id);
    return (progress[id]?.recent.at(-1)?.day ?? 0) * 100 + tonight;
  };
  return { skill: [...ladder.slice(-4)].sort((x, y) => lastSeen(x) - lastSeen(y))[0], comeback: false };
}

export type Rng = () => number;
const between = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
const pick = <T,>(rng: Rng, list: T[]): T => list[Math.floor(rng() * list.length)];

export function shuffle<T>(rng: Rng, list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Mostly the newest group, sometimes an older one, so earlier things stay fresh. */
function fromLevels<T>(rng: Rng, groups: T[][], L: number): T {
  const upTo = groups.slice(0, L + 1);
  const newest = upTo[upTo.length - 1];
  return rng() < 0.7 || upTo.length === 1 ? pick(rng, newest) : pick(rng, upTo.slice(0, -1).flat());
}

const VOWEL_SOUNDS = new Set(["a", "e", "i", "o", "u", "ee", "ie", "oa", "oo", "ow", "ai", "ar", "or", "er", "air", "uh"]);
const firstLetterSound = (word: Word) => (word.text[0] === "c" ? "k" : word.text[0]);

/** Words whose first letter plainly makes their first sound (no sh, ch, th, wh, kn). */
const FIRST_LETTER_WORDS = ALL_WORDS.filter(
  (x) => /^[a-z]/.test(x.text) && x.sounds[0] === firstLetterSound(x) && !/^(sh|ch|th|wh|kn|x)/.test(x.text)
);

/** `pair`: two letters that are each other's mirror image. The word starts with one of them, and both are there to choose from. */
function letterItem(rng: Rng, L: number, pair?: string): Item {
  const groups = LETTER_GROUPS.map((g) => FIRST_LETTER_WORDS.filter((x) => g.includes(x.text[0])));
  const word = pair ? pick(rng, FIRST_LETTER_WORDS.filter((x) => pair.includes(x.text[0]))) : fromLevels(rng, groups, L);
  const first = word.text[0];
  const options = new Set(pair ?? first);
  if (!pair && MIRRORS[first] && L >= 1) options.add(pick(rng, MIRRORS[first]));
  const end = endLetter(word);
  // "k" and "c" make the same sound, and "s" can too: never offer one beside the other as a wrong answer.
  const clash: Record<string, string[]> = { c: ["k", "s"], k: ["c"], s: ["c"] };
  // Next to a pair, one that is neither.
  const other = (x: string) => !clash[first]?.includes(x) && !(pair && [...pair].some((y) => MIRRORS[y].includes(x)));
  if (end && end !== first && other(end)) options.add(end);
  const known = LETTER_GROUPS.slice(0, L + 1).flat();
  for (const x of shuffle(rng, known)) {
    if (options.size >= 3) break;
    if (other(x)) options.add(x);
  }
  return { kind: "letter", skill: "first-letter", word, options: shuffle(rng, [...options]) };
}

function digraphItem(rng: Rng): Item {
  const pool = ALL_WORDS.filter((x) => (DIGRAPHS as readonly string[]).includes(x.sounds[0]) && x.text.startsWith(x.sounds[0]));
  const word = pick(rng, pool);
  const first = word.sounds[0];
  const other = pick(rng, DIGRAPHS.filter((d) => d !== first));
  return { kind: "letter", skill: "digraph", word: { ...word, graphemes: [first, ...word.text.slice(2).split("")] }, options: shuffle(rng, [first, first[0], other]) };
}

const rhymes = (x: Word, y: Word) => x.sounds.slice(-2).join() === y.sounds.slice(-2).join();

function matchItem(rng: Rng, skill: "first-sound" | "last-sound", L: number): Item {
  const at = skill === "first-sound" ? 0 : -1;
  const away = skill === "first-sound" ? -1 : 0;
  const pool = LISTEN_WORDS.filter((x, i, all) => all.findIndex((y) => y.text === x.text) === i && x.text !== "yo-yo");
  for (let tries = 0; ; tries++) {
    const word = pick(rng, pool);
    // The end of a word is heard most clearly after a vowel: "x" (k s) and endings like "st" come later.
    if (skill === "last-sound" && (VOWEL_SOUNDS.has(word.sounds.at(-1)!) || !VOWEL_SOUNDS.has(word.sounds.at(-2) ?? "a"))) continue;
    const others = shuffle(rng, pool.filter((x) => x.text !== word.text));
    const clearEnd = (x: Word) => skill === "first-sound" || VOWEL_SOUNDS.has(x.sounds.at(-2) ?? "");
    const right = others.find((x) =>
      clearEnd(x) &&
      x.sounds.at(at) === word.sounds.at(at) &&
      x.sounds.at(away) !== word.sounds.at(away) &&
      (L === 0 || !rhymes(x, word))
    );
    // The wrong picture that shares the other end of the word, so listening to the wrong end shows up.
    const tempting = others.find((x) => x !== right && x.sounds.at(away) === word.sounds.at(away) && x.sounds.at(at) !== word.sounds.at(at));
    const plain = others.find((x) => x !== right && x !== tempting && x.sounds.at(at) !== word.sounds.at(at) && x.sounds.at(away) !== word.sounds.at(away));
    if (!right || !plain || (!tempting && tries < 30)) continue;
    const options = [right, tempting ?? others.find((x) => x !== right && x !== plain && x.sounds.at(at) !== word.sounds.at(at))!, plain];
    return { kind: "match", skill, word, options: shuffle(rng, options) };
  }
}

function readItem(rng: Rng, skill: "read-word" | "read-digraph" | "read-blend"): Item {
  const pool = skill === "read-word" ? READABLE_WORDS : skill === "read-digraph" ? DIGRAPH_WORDS : FOUR_SOUND_WORDS;
  const word = pick(rng, pool);
  const others = shuffle(rng, [...pool, ...READABLE_WORDS].filter((x, i, all) => x.text !== word.text && all.findIndex((y) => y.text === x.text) === i));
  // Each wrong picture stands for one way of misreading the word.
  const dropped = others.find((x) => dropsOneLetter(word.text, x.text));
  const sameStart = others.find((x) => x !== dropped && x.text[0] === word.text[0]);
  const sameEnd =
    others.find((x) => x !== dropped && x !== sameStart && x.text.slice(-2) === word.text.slice(-2)) ??
    others.find((x) => x !== dropped && x !== sameStart && x.text.slice(-1) === word.text.slice(-1));
  const options = [word];
  for (const x of [dropped, sameStart, sameEnd, ...others]) {
    if (options.length >= 3) break;
    if (x && !options.includes(x)) options.push(x);
  }
  return { kind: "read", skill, word, options: shuffle(rng, options) };
}

function sightItem(rng: Rng, L: number): Item {
  const word = fromLevels(rng, SIGHT_WORDS, L);
  const never = new Set([word.text, ...(SOUNDS_SAME[word.text] ?? [])]);
  const options = [word.text];
  const look = (LOOKALIKES[word.text] ?? []).filter((x) => !never.has(x));
  if (look.length) options.push(pick(rng, look));
  for (const x of shuffle(rng, SIGHT_WORDS.flat().map((y) => y.text))) {
    if (options.length >= 3) break;
    if (!options.includes(x) && !never.has(x) && !(SOUNDS_SAME[x] ?? []).includes(word.text)) options.push(x);
  }
  return { kind: "sight", skill: "sight-words", word, options: shuffle(rng, options) };
}

function buildItem(skill: SkillId, level: number, rng: Rng): Item {
  const L = Math.min(3, Math.max(1, level)) - 1;
  switch (skill) {
    case "count": {
      const [lo, hi] = [[2, 5], [4, 8], [7, 10]][L];
      return { kind: "count", skill, n: between(rng, lo, hi) };
    }
    case "subitize": {
      const [lo, hi] = [[1, 4], [3, 6], [5, 10]][L];
      const n = between(rng, lo, hi);
      const pattern = n > 6 ? "frame" : L === 0 ? pick(rng, ["dice", "line"] as const) : pick(rng, ["dice", "frame"] as const);
      return { kind: "flash", skill, n, pattern, ms: [2000, 1500, 1200][L] };
    }
    case "compare": {
      const numerals = L === 2 && rng() < 0.5;
      const ask = L === 2 && rng() < 0.5 ? "fewer" : "more";
      const [lo, hi, gapLo, gapHi] = numerals ? [1, 20, 1, 5] : [[1, 7, 3, 5], [3, 9, 1, 2], [2, 9, 1, 3]][L];
      const small = between(rng, lo, hi - gapLo);
      const big = Math.min(hi, small + between(rng, gapLo, gapHi));
      const smallSide = rng() < 0.5 ? "a" : "b";
      const [a, b] = smallSide === "a" ? [small, big] : [big, small];
      // From the second level, the smaller group is often spread out to take up more room.
      const spread = !numerals && ask === "more" && L >= 1 && rng() < 0.6 ? smallSide : null;
      return { kind: "compare", skill, a, b, ask, spread, numerals };
    }
    case "one-more":
    case "one-less": {
      const show = (["dots", "cup", "number"] as const)[L];
      const [lo, hi] = [[2, 5], [3, 9], [9, 19]][L];
      return { kind: "step", skill, n: between(rng, skill === "one-less" ? Math.max(lo, 2) : lo, hi), show };
    }
    case "add-see": {
      const max = [5, 8, 10][L];
      const sum = between(rng, [3, 5, 7][L], max);
      const a = between(rng, 1, sum - 1);
      return { kind: "add", skill, a, b: sum - a };
    }
    case "add-cover": {
      const b = between(rng, [1, 2, 2][L], [2, 3, 4][L]);
      const a = between(rng, [3, 4, 5][L], Math.min([5, 7, 8][L], 10 - b));
      return { kind: "add", skill, a, b };
    }
    case "count-20":
      return { kind: "teen", skill, n: between(rng, 11, [13, 16, 20][L]) };
    case "take-see":
    case "take-cover": {
      const see = skill === "take-see";
      const [nLo, nHi, kLo, kHi] = see ? [[3, 5, 1, 2], [5, 8, 1, 3], [6, 10, 2, 5]][L] : [[4, 6, 1, 1], [5, 8, 1, 2], [7, 10, 2, 3]][L];
      const n = between(rng, nLo, nHi);
      return { kind: "take", skill, n, k: Math.min(n - 1, between(rng, kLo, kHi)) };
    }
    case "bonds-5":
      return { kind: "bond", skill, whole: 5, part: between(rng, [3, 1, 1][L], 4) };
    case "bonds-10":
      return { kind: "bond", skill, whole: 10, part: between(rng, [6, 3, 1][L], 9) };
    case "make-ten": {
      const a = between(rng, [9, 8, 6][L], 9);
      const b = between(rng, 11 - a, Math.min([14, 16, 18][L] - a, 9));
      return { kind: "make-ten", skill, a, b };
    }
    case "sounds-2":
      // Mixed with three-sound words, so "always two" can't pass.
      return { kind: "sounds", skill, word: pick(rng, rng() < 0.7 ? TWO_SOUND_WORDS : THREE_SOUND_WORDS) };
    case "sounds-3":
      return { kind: "sounds", skill, word: pick(rng, L === 2 && rng() < 0.4 ? FOUR_SOUND_WORDS : THREE_SOUND_WORDS) };
    case "first-sound":
    case "last-sound":
      return matchItem(rng, skill, L);
    case "first-letter":
      return letterItem(rng, L);
    case "digraph":
      return digraphItem(rng);
    case "read-word":
    case "read-digraph":
    case "read-blend":
      return readItem(rng, skill);
    case "sight-words":
      return sightItem(rng, L);
    case "write-letter":
      return { kind: "write", skill, form: pick(rng, LETTERS.slice(0, [5, 9, FIRST_SET][L])), level: L + 1 };
    case "write-letter-2": {
      const second = LETTERS.slice(FIRST_SET);
      return { kind: "write", skill, form: pick(rng, second.slice(0, [5, 9, second.length][L])), level: L + 1 };
    }
    case "write-number":
      return { kind: "write", skill, form: pick(rng, NUMBERS.slice(0, [4, 7, NUMBERS.length][L])), level: L + 1 };
    // Grade 1-2 writing
    case "write-capital":
    case "write-sound":
    case "spell-cvc":
    case "sentence-build":
    case "spell-digraph":
    case "sentence-fix":
    case "spell-tricky":
    case "look-cover-write":
    case "spell-long":
    case "missing-word":
      return buildWrite2(skill, level, rng);
    // Grade 1-2 reading
    case "read-ng-nk":
    case "read-magic-e":
    case "read-teams-1":
    case "read-teams-2":
    case "read-r-vowels":
    case "read-compound":
      return decodeItem(rng, skill, L);
    case "sight-words-2":
      return sight2Item(rng, L);
    case "read-phrase":
      return phraseItem(rng, L);
    case "read-sentence":
      return sentenceItem(rng, L);
    case "read-story":
      return storyItem(rng, L);
    case "read-rhyme":
      return rhymeItem(rng, L);
    case "read-suffix":
      return fitItem(rng, L);
    case "read-order":
      return orderItem(rng, L);
    // Grade 1-2 math
    default:
      return buildMath2(skill, L, rng);
  }
}

/** A fresh item for a skill, avoiding anything already seen tonight. */
export function makeItem(skill: SkillId, level: number, usedKeys: string[], rng: Rng = Math.random): Item {
  let item = buildItem(skill, level, rng);
  // A small level can run out of new items in one night; then borrow from the levels either side.
  for (const at of [level, level - 1, level + 1, level - 2, level + 2]) {
    if (at < 1 || at > 3) continue;
    for (let i = 0; i < 40 && usedKeys.includes(itemKey(item)); i++) item = buildItem(skill, at, rng);
    if (!usedKeys.includes(itemKey(item))) break;
  }
  return item;
}

/** Does it start with b or d? For someone who turned a letter round (`letter`), or to see if they do. */
export function turnItem(letter: string, usedKeys: string[], rng: Rng = Math.random): Item {
  const pair = letter + MIRRORS[letter][0];
  let item = letterItem(rng, 1, pair);
  for (let i = 0; i < 40 && usedKeys.includes(itemKey(item)); i++) item = letterItem(rng, 1, pair);
  return item;
}

/** Quick and right without touching a dot, on something not yet solid: ask to see it before believing it. */
export function shouldAskToShow(d: Diagnosis, item: Item, state: SkillState | undefined, askedTonight: number): boolean {
  const canShow = item.skill === "add-see" || item.skill === "take-see";
  return d.correct && d.finding === "knew-it" && canShow && !isSolid(state) && askedTonight < 1;
}

export function dayNumber(date = new Date()): number {
  return Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / 86400000);
}

// ---------------------------------------------------------------------------
// Grade 1-2 math
// ---------------------------------------------------------------------------

export const MATH2_KINDS = [
  "double", "add-20", "take-20", "missing", "story", "place", "compare-2d", "skip", "ten-more", "add-2d", "take-2d",
  "clock", "coins", "shape",
] as const;
export type Math2Item = Extract<Item, { kind: (typeof MATH2_KINDS)[number] }>;
type Math2Skill = Math2Item["skill"];
export const isMath2 = (item: Item): item is Math2Item => (MATH2_KINDS as readonly string[]).includes(item.kind);

export const tensOf = (n: number) => Math.floor(n / 10);
export const onesOf = (n: number) => n % 10;
const sumOf = (xs: number[]) => xs.reduce((s, x) => s + x, 0);

export function storyAnswer(item: Extract<Item, { kind: "story" }>): number {
  const kind = STORIES[item.story].kind;
  return kind === "join" || kind === "parts" ? item.a + item.b : item.a - item.b;
}

function math2Key(item: Math2Item): string {
  switch (item.kind) {
    case "double": return `doubles:${item.a}+${item.b}`;
    case "add-20": return `add-20:${item.a}+${item.b}`;
    case "take-20": return `take-20:${item.n}-${item.k}`;
    case "missing": return `missing:${item.first ? `${item.a}+?` : `?+${item.a}`}=${item.whole}`;
    case "story": return `story:${STORIES[item.story].id}:${item.a},${item.b}`;
    case "place": return `tens-ones:${item.n}${item.build ? ":build" : ""}`;
    case "compare-2d": return `compare-100:${item.a}-${item.b}:${item.ask}`;
    case "skip": return `skip:${item.step}:${item.shown[0]}`;
    case "ten-more": return `ten-more:${item.n}${item.dir > 0 ? "+" : "-"}`;
    case "add-2d": return `add-2digit:${item.a}+${item.b}`;
    case "take-2d": return `take-2digit:${item.a}-${item.b}`;
    case "clock": return `clock:${timeText(item.hour, item.half)}${item.set ? ":set" : ""}`;
    case "coins": return `coins:${[...item.coins].sort((x, y) => y - x).join(",")}`;
    case "shape": {
      const t = item.target;
      return `shapes:${item.ask}:${t.name}:${t.turn}:${t.stretch}:${item.options.map((o) => o.name).sort().join(",")}`;
    }
  }
}

function math2Answer(item: Math2Item): number | string {
  switch (item.kind) {
    case "double":
    case "add-20":
    case "add-2d": return item.a + item.b;
    case "take-20": return item.n - item.k;
    case "missing": return item.whole - item.a;
    case "story": return storyAnswer(item);
    case "place": return item.n;
    case "compare-2d": {
      const bigger = item.a > item.b ? "a" : "b";
      return item.ask === "more" ? bigger : bigger === "a" ? "b" : "a";
    }
    case "skip": return item.shown[item.shown.length - 1] + item.step;
    case "ten-more": return item.n + 10 * item.dir;
    case "take-2d": return item.a - item.b;
    case "clock": return timeText(item.hour, item.half);
    case "coins": return sumOf(item.coins);
    case "shape": return item.ask === "find" ? item.target.name : SIDES[item.target.name];
  }
}

/** Keypad tasks go up to 20; counting sides up to 10; the rest are chosen from options up to 100. */
function math2Keys(item: Math2Item): number {
  switch (item.kind) {
    case "double": case "add-20": case "take-20": case "missing": case "story": return 20;
    case "shape": return 10;
    default: return 100;
  }
}

/** A right answer and up to two wrong ones, each wrong one standing for one way of thinking. */
function optionsOf(rng: Rng, right: number, wrong: (number | null)[], lo = 1, hi = 99): number[] {
  const out = [right];
  for (const x of [...wrong, right + 10, right - 10, right + 1, right - 1, right + 2]) {
    if (out.length >= 3) break;
    if (x !== null && x >= lo && x <= hi && !out.includes(x)) out.push(x);
  }
  return shuffle(rng, out);
}

const CANON = (name: ShapeName): ShapeLook => ({ name, turn: 0, stretch: 1 });
/** Shapes drawn the way picture books don't: turned over, tipped, long and thin. */
const ODD_LOOKS: Record<Exclude<ShapeName, "circle">, { turn: number; stretch: number }[]> = {
  triangle: [{ turn: 180, stretch: 1 }, { turn: 0, stretch: 0.55 }, { turn: 25, stretch: 0.7 }],
  square: [{ turn: 45, stretch: 1 }, { turn: 20, stretch: 1 }],
  rectangle: [{ turn: 90, stretch: 0.55 }, { turn: 30, stretch: 0.5 }],
  pentagon: [{ turn: 36, stretch: 1 }, { turn: 15, stretch: 1 }],
  hexagon: [{ turn: 30, stretch: 1 }, { turn: 15, stretch: 1 }],
};
const isOdd = (look: ShapeLook) => look.turn % 360 !== 0 || look.stretch !== 1;

function buildMath2(skill: Math2Skill, L: number, rng: Rng): Item {
  switch (skill) {
    case "doubles": {
      const same = (a: number): Item => ({ kind: "double", skill, a, b: a });
      const near = (a: number): Item => (rng() < 0.5 ? { kind: "double", skill, a, b: a + 1 } : { kind: "double", skill, a: a + 1, b: a });
      if (L === 0) return same(between(rng, 1, 5));
      if (L === 1) return rng() < 0.5 ? same(between(rng, 6, 10)) : near(between(rng, 2, 5));
      return rng() < 0.25 ? same(between(rng, 6, 10)) : near(between(rng, 4, 9));
    }
    case "add-20": {
      let small: number, big: number;
      if (L === 2) {
        do {
          small = between(rng, 3, 7);
          big = between(rng, small + 2, 9);
        } while (small + big < 11);
      } else {
        small = between(rng, 2, L === 0 ? 4 : 5);
        big = between(rng, Math.max(6, 11 - small), 9);
      }
      // Bigger first at the start; then the smaller one comes first, so starting from the bigger is a choice.
      const smallFirst = L === 1 || (L === 0 ? rng() < 0.3 : rng() < 0.5);
      return smallFirst ? { kind: "add-20", skill, a: small, b: big } : { kind: "add-20", skill, a: big, b: small };
    }
    case "take-20": {
      if (L === 0) {
        const n = between(rng, 11, 15);
        return { kind: "take-20", skill, n, k: between(rng, 1, 3) };
      }
      if (L === 1 || rng() < 0.5) {
        // Taking more than the loose ones: the ten has to be broken into.
        const n = between(rng, 11, 18);
        return { kind: "take-20", skill, n, k: between(rng, n - 10 + 1, 9) };
      }
      // Close together, like 15 take away 12: easier to count up than back.
      const n = between(rng, 13, 19);
      return { kind: "take-20", skill, n, k: n - between(rng, 1, 4) };
    }
    case "missing-part": {
      const whole = between(rng, [4, 8, 11][L], [10, 15, 20][L]);
      const a = L === 2 ? between(rng, 2, whole - 2) : between(rng, 1, whole - 1);
      return { kind: "missing", skill, a, whole, first: L < 2 ? rng() < (L === 0 ? 1 : 0.7) : rng() < 0.5 };
    }
    case "word-problem": {
      const pool = STORIES.map((x, i) => ({ x, i })).filter(({ x }) => x.level <= L + 1);
      const newest = pool.filter(({ x }) => x.level === L + 1);
      const { x: st, i: story } = rng() < 0.5 ? pick(rng, newest) : pick(rng, pool);
      const max = [10, 15, 20][L];
      let a: number, b: number;
      if (st.kind === "join" || st.kind === "parts") {
        a = between(rng, 2, max - 2);
        b = between(rng, 1, Math.min(9, max - a));
      } else if (st.kind === "separate") {
        a = between(rng, 3, max);
        b = between(rng, 1, Math.min(9, a - 1));
      } else {
        a = between(rng, 4, max);
        b = between(rng, 2, a - 1);
      }
      return { kind: "story", skill, story, a, b };
    }
    case "tens-ones": {
      const build = L === 2 && rng() < 0.65;
      const n = build ? between(rng, 21, 99) : L === 0 ? between(rng, 11, 49) : between(rng, 20, 99);
      const T = tensOf(n), O = onesOf(n);
      const options = build ? [] : optionsOf(rng, n, [O !== 0 && O !== T ? O * 10 + T : null, T + O, n + 10 <= 99 ? n + 10 : n - 10]);
      return { kind: "place", skill, n, build, jumbled: !build && L >= 1 && rng() < 0.5, options };
    }
    case "compare-100": {
      let x: number, y: number;
      const trap = () => {
        const t1 = between(rng, 1, 8), t2 = between(rng, t1 + 1, 9);
        const o2 = between(rng, 0, 8), o1 = between(rng, o2 + 1, 9);
        // x is smaller but has the bigger ones digit.
        return [t1 * 10 + o1, t2 * 10 + o2];
      };
      if (L === 0) {
        const t1 = between(rng, 1, 8), t2 = between(rng, t1 + 1, 9);
        const o1 = between(rng, 0, 9), o2 = rng() < 0.5 ? o1 : between(rng, 0, 9);
        [x, y] = [t1 * 10 + o1, t2 * 10 + o2];
      } else if (L === 1 || rng() < 0.5) {
        [x, y] = trap();
      } else {
        const t = between(rng, 1, 8), o = between(rng, t + 1, 9);
        [x, y] = [t * 10 + o, o * 10 + t];
      }
      const [a, b] = rng() < 0.5 ? [x, y] : [y, x];
      return { kind: "compare-2d", skill, a, b, ask: L === 2 && rng() < 0.5 ? "fewer" : "more", blocks: L === 0 };
    }
    case "skip-count": {
      let step: 2 | 5 | 10, start: number;
      const r = rng();
      if (L === 0) {
        [step, start] = r < 0.5 ? [10, 10 * between(rng, 1, 6)] : [2, 2 * between(rng, 1, 6)];
      } else if (L === 1) {
        [step, start] = r < 0.45 ? [5, 5 * between(rng, 1, 16)] : r < 0.7 ? [10, 10 * between(rng, 0, 6)] : [2, 2 * between(rng, 5, 15)];
      } else {
        // Off the tens (13, 23, 33) and by twos from an odd number.
        [step, start] = r < 0.45 ? [10, 10 * between(rng, 0, 6) + between(rng, 1, 9)] : r < 0.7 ? [5, 5 * between(rng, 2, 16)] : [2, 2 * between(rng, 0, 14) + 1];
      }
      const shown = [start, start + step, start + 2 * step];
      const last = shown[2];
      const other = step === 10 ? 5 : 10;
      return { kind: "skip", skill, step, shown, options: optionsOf(rng, last + step, [last + 1, last + other], 1, 100) };
    }
    case "ten-more": {
      const dir: 1 | -1 = L === 0 ? 1 : L === 1 ? -1 : rng() < 0.5 ? 1 : -1;
      const n = dir > 0 ? between(rng, 11, 89) : between(rng, 20, 99);
      const right = n + 10 * dir;
      const away = n - 10 * dir;
      return { kind: "ten-more", skill, n, dir, blocks: L < 2, options: optionsOf(rng, right, [n + dir, away >= 1 && away <= 99 ? away : n]) };
    }
    case "add-2digit": {
      let a: number, b: number;
      if (L === 0) {
        a = between(rng, 21, 79);
        if (onesOf(a) < 9 && rng() < 0.5) b = between(rng, 1, 9 - onesOf(a));
        else b = 10 * between(rng, 1, Math.min(3, 9 - tensOf(a)));
      } else if (L === 1) {
        const ta = between(rng, 1, 7), tb = between(rng, 1, 8 - ta);
        const oa = between(rng, 0, 8), ob = between(rng, 1, 9 - oa);
        [a, b] = [ta * 10 + oa, tb * 10 + ob];
      } else {
        const ta = between(rng, 1, 7), tb = between(rng, 1, 8 - ta);
        const oa = between(rng, 1, 9), ob = between(rng, Math.max(1, 10 - oa), 9);
        [a, b] = [ta * 10 + oa, tb * 10 + ob];
      }
      const s = a + b;
      const regroup = onesOf(a) + onesOf(b) >= 10;
      const counted = tensOf(a) + onesOf(a) + tensOf(b) + onesOf(b);
      return { kind: "add-2d", skill, a, b, options: optionsOf(rng, s, [regroup ? s - 10 : null, counted, s + 10 <= 99 ? s + 10 : s - 10]) };
    }
    case "take-2digit": {
      let a: number, b: number;
      if (L === 0) {
        a = between(rng, 21, 99);
        if (onesOf(a) >= 1 && rng() < 0.5) b = between(rng, 1, onesOf(a));
        else b = 10 * between(rng, 1, tensOf(a) - 1);
      } else if (L === 1) {
        const ta = between(rng, 2, 9), oa = between(rng, 1, 9);
        [a, b] = [ta * 10 + oa, between(rng, 1, ta - 1) * 10 + between(rng, 0, oa)];
      } else {
        const ta = between(rng, 2, 7), oa = between(rng, 0, 8);
        [a, b] = [ta * 10 + oa, between(rng, 1, ta - 1) * 10 + between(rng, oa + 1, 9)];
      }
      const d = a - b;
      const regroup = onesOf(b) > onesOf(a);
      const flipped = (tensOf(a) - tensOf(b)) * 10 + Math.abs(onesOf(a) - onesOf(b));
      return {
        kind: "take-2d", skill, a, b,
        options: optionsOf(rng, d, [regroup ? flipped : null, regroup ? d + 10 : null, a + b <= 99 ? a + b : null]),
      };
    }
    case "clock": {
      const hour = between(rng, 1, 12);
      const set = L === 2 && rng() < 0.6;
      const half = L === 0 ? false : L === 1 ? rng() < 0.6 : set ? rng() < 0.5 : true;
      const right = timeText(hour, half);
      const wrong = half
        ? [timeText(nextHour(hour), true), hour !== 6 ? "6:00" : timeText(hour, false)]
        : [hour !== 12 ? "12:00" : timeText(prevHour(hour), false), timeText(hour, true), timeText(nextHour(hour), false)];
      const options = set ? [] : shuffle(rng, [right, ...wrong.filter((x, i, all) => x !== right && all.indexOf(x) === i).slice(0, 2)]);
      return { kind: "clock", skill, hour, half, set, options };
    }
    case "coins": {
      let coins: number[];
      do {
        const [d, n, p] =
          L === 0 ? [between(rng, 1, 3), 0, between(rng, 1, 5)]
          : L === 1 ? [between(rng, 0, 2), between(rng, 1, 3), between(rng, 0, 4)]
          : [between(rng, 1, 4), between(rng, 1, 2), between(rng, 1, 4)];
        coins = [...Array(d).fill(10), ...Array(n).fill(5), ...Array(p).fill(1)];
      } while (sumOf(coins) < 11);
      // At the top level the coins are left mixed up, so the biggest ones have to be found first.
      if (L === 2) coins = shuffle(rng, coins);
      const total = sumOf(coins);
      const nickels = coins.filter((c) => c === 5).length;
      const dimes = coins.filter((c) => c === 10).length;
      return {
        kind: "coins", skill, coins,
        options: optionsOf(rng, total, [coins.length, nickels ? total + 5 * nickels : total - 5 * dimes, total - 1]),
      };
    }
    case "shapes": {
      if (L === 0) {
        const [target, ...others] = shuffle(rng, FIRST_SHAPES);
        return { kind: "shape", skill, ask: "find", target: CANON(target), options: shuffle(rng, [target, ...others.slice(0, 2)].map(CANON)) };
      }
      if (L === 1 || rng() < 0.4) {
        const name = pick(rng, L === 1 ? SIDED_SHAPES.slice(0, 4) : SIDED_SHAPES) as Exclude<ShapeName, "circle">;
        const look = L === 1 ? { name, turn: pick(rng, [0, 0, 15]), stretch: 1 } : { name, ...pick(rng, ODD_LOOKS[name]) };
        return { kind: "shape", skill, ask: "sides", target: look, options: [] };
      }
      const name = pick(rng, ALL_SHAPES.filter((x) => x !== "circle")) as Exclude<ShapeName, "circle">;
      const target: ShapeLook = { name, ...pick(rng, ODD_LOOKS[name]) };
      const cousin = SHAPE_COUSINS[name];
      const rest = shuffle(rng, ALL_SHAPES.filter((x) => x !== name && x !== cousin));
      const others = cousin ? [cousin, rest[0]] : rest.slice(0, 2);
      return { kind: "shape", skill, ask: "find", target, options: shuffle(rng, [target, ...others.map(CANON)]) };
    }
  }
}

// Findings. Each one names a way of thinking, so the buddy and the grown-up's note can say something useful.

export function diagnoseDouble(item: Extract<Item, { kind: "double" }>, taps: Tap[], answer: number, ms: number): Diagnosis {
  const { a, b } = item;
  const sum = a + b;
  const t = tapSummary(taps);
  if (answer === sum) {
    if (t.unique === 0) return { correct: true, finding: rightNoTouch(ms) };
    return { correct: true, finding: t.unique >= sum ? "count-all" : "in-head" };
  }
  // 6 and 7 is 12 or 14: they knew a double and didn't fix it up for the extra one.
  if (a !== b && (answer === 2 * Math.min(a, b) || answer === 2 * Math.max(a, b))) return { correct: false, finding: "double-only" };
  if (t.unique < sum && (answer === a || answer === b)) return { correct: false, finding: "one-group" };
  if (t.repeats > 0 && answer > sum) return { correct: false, finding: "double-count" };
  if (t.unique > 0 && t.unique < sum && answer === t.unique) return { correct: false, finding: "skipped-one" };
  if (t.unique === 0 && ms < QUICK_MS) return { correct: false, finding: "guess" };
  return { correct: false, finding: "off-by-one" };
}

/** `held`: the number they put under the cup to count on from, if they did. Taps: the other group's counters. */
export function diagnoseAdd20(item: Extract<Item, { kind: "add-20" }>, held: "a" | "b" | null, taps: Tap[], answer: number, ms: number): Diagnosis {
  const { a, b } = item;
  const sum = a + b;
  const t = tapSummary(taps);
  const bigger = a >= b ? "a" : "b";
  if (answer === sum) {
    // Putting the bigger number in their head when it came second: the shortcut this rung is about.
    if (held) return { correct: true, finding: held === bigger && bigger === "b" ? "bigger-first" : "count-on" };
    if (t.unique === 0) return { correct: true, finding: rightNoTouch(ms) };
    return { correct: true, finding: t.unique >= sum ? "count-all" : "in-head" };
  }
  if (held && answer === sum - 1) return { correct: false, finding: "recount-start" };
  if (answer === a || answer === b) return { correct: false, finding: "one-group" };
  if (t.repeats > 0 && answer > sum) return { correct: false, finding: "double-count" };
  if (t.unique === 0 && !held && ms < QUICK_MS) return { correct: false, finding: "guess" };
  return { correct: false, finding: "off-by-one" };
}

/** `crossed`: how many they touched to take away before answering. */
export function diagnoseTake20(item: Extract<Item, { kind: "take-20" }>, crossed: number, answer: number, ms: number): Diagnosis {
  const { n, k } = item;
  const left = n - k;
  const ones = n - 10;
  if (answer === left) return { correct: true, finding: crossed > 0 ? "count-all" : rightNoTouch(ms) };
  if (answer === n + k) return { correct: false, finding: "wrong-way" };
  if (answer === n) return { correct: false, finding: "no-change" };
  if (answer === k) return { correct: false, finding: "counted-gone" };
  // 14 take away 6: "6 take away 4 is 2", so 12. The smaller ones digit was taken from the bigger.
  if (k > ones && answer === 10 + (k - ones)) return { correct: false, finding: "smaller-from-bigger" };
  if (crossed === 0 && answer === left + 1) return { correct: false, finding: "count-back-start" };
  if (crossed === 0 && ms < QUICK_MS) return { correct: false, finding: "guess" };
  return { correct: false, finding: Math.abs(answer - left) === 1 ? "off-by-one" : "guess" };
}

/** `filled`: empty spaces they touched to fill before answering. */
export function diagnoseMissing(item: Extract<Item, { kind: "missing" }>, filled: number, answer: number, ms: number): Diagnosis {
  const { a, whole } = item;
  const missing = whole - a;
  if (answer === missing) return { correct: true, finding: filled > 0 ? "count-all" : rightNoTouch(ms) };
  if (answer === whole) return { correct: false, finding: "gave-whole" };
  if (answer === a) return { correct: false, finding: "gave-part" };
  // 3 + ? = 8 answered 11: both numbers they could see, added.
  if (answer === a + whole) return { correct: false, finding: "added-all" };
  if (filled === 0 && ms < QUICK_MS) return { correct: false, finding: "guess" };
  return { correct: false, finding: Math.abs(answer - missing) === 1 ? "off-by-one" : "guess" };
}

/** Taps: group "a" the first things in the story, group "b" the second. */
export function diagnoseStory(item: Extract<Item, { kind: "story" }>, taps: Tap[], answer: number, ms: number): Diagnosis {
  const { a, b } = item;
  const kind = STORIES[item.story].kind;
  const right = storyAnswer(item);
  const t = tapSummary(taps);
  if (answer === right) return { correct: true, finding: t.unique > 0 ? "count-all" : rightNoTouch(ms) };
  // Added when the story took away (or compared), or took away when it put together.
  const other = kind === "join" || kind === "parts" ? a - b : a + b;
  if (answer === other && other > 0) return { correct: false, finding: "wrong-operation" };
  if (kind === "separate" && answer === a) return { correct: false, finding: "no-change" };
  if (kind === "separate" && answer === b) return { correct: false, finding: "counted-gone" };
  if (answer === a || answer === b) return { correct: false, finding: "one-group" };
  if (t.repeats > 0 && answer > right) return { correct: false, finding: "double-count" };
  if (t.unique > 0 && answer < right && answer === t.unique) return { correct: false, finding: "skipped-one" };
  if (t.unique === 0 && ms < QUICK_MS) return { correct: false, finding: "guess" };
  return { correct: false, finding: Math.abs(answer - right) === 1 ? "off-by-one" : "guess" };
}

/** A number chosen, or the tens and ones they built. `touched`: blocks touched to count them. */
export function diagnosePlace(
  item: Extract<Item, { kind: "place" }>,
  answer: number | { tens: number; ones: number },
  touched: number,
  ms: number
): Diagnosis {
  const { n } = item;
  const T = tensOf(n), O = onesOf(n);
  const built = typeof answer === "number" ? null : answer;
  const value = built ? built.tens * 10 + built.ones : (answer as number);
  if (value === n) {
    if (built) return { correct: true, finding: built.tens === T ? "tens-and-ones" : "count-all" };
    return { correct: true, finding: touched > 0 ? "tens-and-ones" : rightNoTouch(ms) };
  }
  // 46 as 64: the right digits, the wrong places.
  if (built ? built.tens === O && built.ones === T : O !== 0 && value === O * 10 + T) return { correct: false, finding: "reversed-digits" };
  // 4 tens and 6 ones as 10: every stick counted as one.
  if (built ? built.tens === 0 && built.ones === T + O : value === T + O) return { correct: false, finding: "counted-tens-as-ones" };
  if (Math.abs(value - n) === 10) return { correct: false, finding: "off-by-ten" };
  if (Math.abs(value - n) === 1) return { correct: false, finding: "off-by-one" };
  return { correct: false, finding: "guess" };
}

export function diagnoseCompare2d(item: Extract<Item, { kind: "compare-2d" }>, picked: "a" | "b"): Diagnosis {
  if (picked === math2Answer(item)) return { correct: true, finding: "knew-it" };
  const mine = item[picked], theirs = item[picked === "a" ? "b" : "a"];
  // 38 and 52: 8 is more than 2, but the tens decide.
  const onesWin = item.ask === "more" ? onesOf(mine) > onesOf(theirs) : onesOf(mine) < onesOf(theirs);
  if (onesWin) return { correct: false, finding: "looked-at-ones" };
  if (item.ask === "fewer") return { correct: false, finding: "more-for-fewer" };
  return { correct: false, finding: "guess" };
}

export function diagnoseSkip(item: Extract<Item, { kind: "skip" }>, picked: number): Diagnosis {
  const last = item.shown[item.shown.length - 1];
  if (picked === last + item.step) return { correct: true, finding: "knew-it" };
  if (picked === last + 1) return { correct: false, finding: "counted-by-ones" };
  if ([2, 5, 10].includes(picked - last)) return { correct: false, finding: "wrong-step" };
  return { correct: false, finding: "guess" };
}

export function diagnoseTenMore(item: Extract<Item, { kind: "ten-more" }>, picked: number): Diagnosis {
  const { n, dir } = item;
  const right = n + 10 * dir;
  if (picked === right) return { correct: true, finding: "knew-it" };
  // 47 and ten more as 48: the ones changed instead of the tens.
  if (picked === n + dir) return { correct: false, finding: "changed-ones" };
  if (picked === n - 10 * dir) return { correct: false, finding: "wrong-way" };
  if (picked === n) return { correct: false, finding: "no-change" };
  return { correct: false, finding: Math.abs(picked - right) === 1 ? "off-by-one" : "guess" };
}

/** `combined`: pushed the two piles together. `traded`: swapped ten ones for a ten. */
export function diagnoseAdd2d(
  item: Extract<Item, { kind: "add-2d" }>,
  picked: number,
  did: { combined: boolean; traded: boolean },
  ms: number
): Diagnosis {
  const { a, b } = item;
  const s = a + b;
  const regroup = onesOf(a) + onesOf(b) >= 10;
  if (picked === s) {
    if (did.traded) return { correct: true, finding: "used-ten" };
    return { correct: true, finding: did.combined ? "tens-and-ones" : rightNoTouch(ms) };
  }
  // 38 + 25 as 53: 8 and 5 make 13, and the ten in 13 was dropped.
  if (regroup && picked === s - 10) return { correct: false, finding: "no-regroup" };
  if (picked === tensOf(a) + onesOf(a) + tensOf(b) + onesOf(b)) return { correct: false, finding: "counted-tens-as-ones" };
  if (Math.abs(picked - s) === 10) return { correct: false, finding: "off-by-ten" };
  if (Math.abs(picked - s) === 1) return { correct: false, finding: "off-by-one" };
  return { correct: false, finding: "guess" };
}

/** `broke`: swapped a ten for ten ones. `crossed`: blocks taken away by touching them. */
export function diagnoseTake2d(
  item: Extract<Item, { kind: "take-2d" }>,
  picked: number,
  did: { broke: boolean; crossed: number },
  ms: number
): Diagnosis {
  const { a, b } = item;
  const d = a - b;
  const regroup = onesOf(b) > onesOf(a);
  if (picked === d) {
    if (did.broke) return { correct: true, finding: "used-ten" };
    return { correct: true, finding: did.crossed > 0 ? "tens-and-ones" : rightNoTouch(ms) };
  }
  // 52 − 17 as 45: "2 take away 7 is 5", the smaller ones digit taken from the bigger.
  if (regroup && picked === (tensOf(a) - tensOf(b)) * 10 + Math.abs(onesOf(a) - onesOf(b))) return { correct: false, finding: "smaller-from-bigger" };
  // A ten was broken into ones but still counted with the tens.
  if (regroup && picked === d + 10) return { correct: false, finding: "no-regroup" };
  if (picked === a + b) return { correct: false, finding: "wrong-way" };
  if (picked === a) return { correct: false, finding: "no-change" };
  if (Math.abs(picked - d) === 10) return { correct: false, finding: "off-by-ten" };
  if (Math.abs(picked - d) === 1) return { correct: false, finding: "off-by-one" };
  return { correct: false, finding: "guess" };
}

/** A time chosen ("4:30"), or the time they turned the clock to. */
export function diagnoseClock(item: Extract<Item, { kind: "clock" }>, picked: string): Diagnosis {
  const { hour, half } = item;
  if (picked === timeText(hour, half)) return { correct: true, finding: "knew-it" };
  const [h, m] = picked.split(":").map(Number);
  const pHalf = m === 30;
  const near = h === nextHour(hour) || h === prevHour(hour);
  // Reading the long hand as the hour: 3 o'clock as 12, half past 4 as 6.
  if (!item.set && !half && !pHalf && h === 12 && hour !== 12) return { correct: false, finding: "swapped-hands" };
  if (!item.set && half && !pHalf && h === 6 && hour !== 6) return { correct: false, finding: "swapped-hands" };
  // At half past 4 the short hand is between 4 and 5. Reading (or setting) the other number is the usual slip.
  if (half && pHalf && (item.set ? near : h === nextHour(hour))) return { correct: false, finding: "between-hours" };
  if (pHalf !== half && h === hour) return { correct: false, finding: "half-mixup" };
  if (pHalf === half && near) return { correct: false, finding: "off-by-one" };
  return { correct: false, finding: "guess" };
}

/** `touched`: coins touched while counting. */
export function diagnoseCoins(item: Extract<Item, { kind: "coins" }>, picked: number, touched: number, ms: number): Diagnosis {
  const total = sumOf(item.coins);
  if (picked === total) return { correct: true, finding: touched > 0 ? "count-all" : rightNoTouch(ms) };
  // One cent for every coin: counting coins, not money.
  if (picked === item.coins.length) return { correct: false, finding: "counted-coins" };
  const nickels = item.coins.filter((c) => c === 5).length;
  const dimes = item.coins.filter((c) => c === 10).length;
  if ((nickels && picked === total + 5 * nickels) || (dimes && picked === total - 5 * dimes)) return { correct: false, finding: "coin-mixup" };
  if (item.coins.some((c) => picked === total - c)) return { correct: false, finding: "skipped-one" };
  if (touched === 0 && ms < QUICK_MS) return { correct: false, finding: "guess" };
  return { correct: false, finding: Math.abs(picked - total) === 1 ? "off-by-one" : "guess" };
}

/** A shape chosen, or the number of sides with the sides they touched (group "a", index = side). */
export function diagnoseShape(item: Extract<Item, { kind: "shape" }>, picked: ShapeLook | number, taps: Tap[], ms: number): Diagnosis {
  if (typeof picked === "number") return diagnoseCount(SIDES[item.target.name], taps, picked, ms);
  if (picked.name === item.target.name) return { correct: true, finding: "knew-it" };
  // Passed over a triangle because it was upside down, or a square because it was tipped.
  if (isOdd(item.target)) return { correct: false, finding: "turned-shape" };
  if (SHAPE_COUSINS[item.target.name] === picked.name) return { correct: false, finding: "shape-mixup" };
  return { correct: false, finding: "guess" };
}

// ---------------------------------------------------------------------------
// Grade 1-2 reading
// ---------------------------------------------------------------------------

const VOWEL_TEAM = /^(ee|ea|ai|ay|oa|ow|igh|oo|ou|oi|oy)$/;
const R_VOWEL = /^(ar|or|er|ir|ur)$/;
/** Spelling with the letter pairs that don't change a sound folded away: snack → snak, sell → sel. */
const fold = (x: string) => x.replace(/tch/g, "ch").replace(/ck/g, "k").replace(/([a-z])\1/g, "$1");
/** The consonants of a word as written, ignoring vowels and a final silent e: sheep and ship are both sh-p. */
export function skeletonOf(x: string): string {
  let s = x.toLowerCase();
  if (s.length > 2 && /[^aeiou]e$/.test(s)) s = s.slice(0, -1);
  s = fold(s.replace(/igh/g, "i").replace(/([aeiou])[wy]/g, "$1"));
  return s.replace(/[aeiou]/g, "");
}

/** Saw the picture, picked a written word. Each wrong word shows what the child did with the letters. */
export function diagnoseDecode(word: ReadWord, picked: string): Diagnosis {
  const t = word.text;
  const no = (finding: Finding): Diagnosis => ({ correct: false, finding });
  if (picked === t) return { correct: true, finding: "read-it" };
  if (word.parts) {
    // cupcake read as cup: they stopped at the first part, or (cake) started at the second.
    if (picked.length >= 2 && t.startsWith(picked)) return no("first-part-only");
    if (picked.length >= 2 && t.endsWith(picked)) return no("last-part-only");
  }
  const g = word.graphemes;
  if (!word.parts && g.some((x) => x.includes("_")) && fold(picked) === fold(t.replace(/e$/, ""))) return no("ignored-silent-e");
  if (t.replace(/nk$/, "ng") === picked || t.replace(/ng$/, "nk") === picked) return no("ng-nk-mixup");
  // goat read as got: only the first letter of the team was read.
  for (const team of g.filter((x) => VOWEL_TEAM.test(x))) if (fold(t.replace(team, team[0])) === fold(picked)) return no("first-vowel-only");
  for (const r of g.filter((x) => R_VOWEL.test(x))) if (fold(t.replace(r, r[0])) === fold(picked)) return no("ignored-r");
  if (dropsOneLetter(t, picked)) return no("missed-sound");
  if (skeletonOf(picked) === skeletonOf(t)) return no("vowel-mixup");
  if (picked[0] === t[0]) return no("first-letter-only");
  if (picked.slice(-2) === t.slice(-2)) return no("end-only");
  return no("guessed-word");
}

/** The near misses each word skill most wants to catch. */
const SIGNATURE: Record<DecodeSkill, Finding[]> = {
  "read-ng-nk": ["ng-nk-mixup", "missed-sound"],
  "read-magic-e": ["ignored-silent-e", "vowel-mixup"],
  "read-teams-1": ["first-vowel-only", "vowel-mixup"],
  "read-teams-2": ["first-vowel-only", "vowel-mixup"],
  "read-r-vowels": ["ignored-r", "vowel-mixup"],
  "read-compound": ["first-part-only", "last-part-only"],
};

function decodeItem(rng: Rng, skill: DecodeSkill, L: number): Item {
  const word = fromLevels(rng, DECODE_WORDS[skill], L);
  const traps = shuffle(rng, word.traps.filter((x) => x !== word.text));
  const telling = traps.find((x) => SIGNATURE[skill].includes(diagnoseDecode(word, x).finding));
  const options = [word.text];
  for (const x of [telling, ...traps]) {
    if (options.length >= 3) break;
    if (x && !options.includes(x)) options.push(x);
  }
  return { kind: "decode", skill, word, options: shuffle(rng, options) };
}

function sight2Item(rng: Rng, L: number): Item {
  const word = fromLevels(rng, SIGHT_WORDS_2, L);
  const sameAs = (x: string) => [...(SOUNDS_SAME_2[x] ?? []), ...Object.keys(SOUNDS_SAME_2).filter((k) => SOUNDS_SAME_2[k].includes(x))];
  const never = new Set([word.text, ...sameAs(word.text)]);
  const options = [word.text];
  const look = (LOOKALIKES_2[word.text] ?? []).filter((x) => !never.has(x));
  if (look.length) options.push(pick(rng, look));
  for (const x of shuffle(rng, SIGHT_WORDS_2.flat().map((y) => y.text))) {
    if (options.length >= 3) break;
    if (!options.includes(x) && !never.has(x) && !sameAs(x).some((y) => options.includes(y))) options.push(x);
  }
  return { kind: "sight", skill: "sight-words-2", word, options: shuffle(rng, options) };
}

// Phrases ------------------------------------------------------------------

const article = (x: string) => (/^[aeiou]/.test(x) ? "an" : "a");
const sayPart = (p: PhrasePart) => (p.n === 1 ? `${article(p.thing.text)} ${p.thing.text}` : `${p.n} ${p.thing.text}s`);
const sameParts = (x: PhrasePart[], y: PhrasePart[]) =>
  x.length === y.length && x.every((p, i) => p.thing.text === y[i].thing.text && p.n === y[i].n);

/** What the picked picture shows next to what the phrase says. */
export function diagnosePhrase(item: Extract<Item, { kind: "phrase" }>, picked: PhrasePart[]): Diagnosis {
  if (sameParts(item.parts, picked)) return { correct: true, finding: "read-it" };
  const no = (finding: Finding): Diagnosis => ({ correct: false, finding });
  if (item.parts.length === picked.length && item.parts.every((p, i) => p.thing.text === picked[i].thing.text)) return no("missed-s");
  const differ = item.parts.map((p, i) => i).filter((i) => item.parts[i].thing.text !== picked[i]?.thing.text);
  if (differ.length !== 1) return no("guessed-word");
  const [w, p] = [item.parts[differ[0]].thing.text, picked[differ[0]].thing.text];
  if (p[0] === w[0]) return no("first-letter-only");
  if (p.slice(-1) === w.slice(-1)) return no("end-only");
  return no("read-half");
}

function phraseItem(rng: Rng, L: number): Item {
  const pool = PHRASE_THINGS;
  for (;;) {
    const [a, b] = shuffle(rng, L === 2 ? pool.filter((x) => x.plural) : pool);
    const other = shuffle(rng, pool.filter((x) => x !== a && x !== b));
    if (a.text[0] === b.text[0]) continue;
    const startsLike = (x: Thing) => other.find((y) => y.text[0] === x.text[0] && y.text !== a.text && y.text !== b.text);
    const endsLike = (x: Thing) => other.find((y) => y.text.slice(-1) === x.text.slice(-1) && y.text[0] !== x.text[0]);
    const unlike = (x: Thing) => other.find((y) => y.text[0] !== x.text[0] && y.text.slice(-1) !== x.text.slice(-1) && y.text[0] !== b.text[0]);
    const n = L === 2 ? 2 + Math.floor(rng() * 2) : 1;
    const parts: PhrasePart[] = [{ thing: a, n }, { thing: b, n: 1 }];
    let wrong: (Thing | undefined)[][];
    if (L === 0) wrong = [[a, startsLike(b)], [unlike(a), b]];
    else if (L === 1) wrong = [[a, rng() < 0.5 ? endsLike(b) : startsLike(b)], [startsLike(a), b]];
    else wrong = [[a, b], [a, startsLike(b) ?? endsLike(b)]];
    if (wrong.some((o) => o.some((x) => !x))) continue;
    const options = wrong.map((o, k): PhrasePart[] => [
      { thing: o[0]!, n: L === 2 && k === 0 ? 1 : n },
      { thing: o[1]!, n: 1 },
    ]);
    const all = [parts, ...options];
    if (new Set(all.map((o) => o.map((p) => `${p.n}${p.thing.text}`).join())).size < 3) continue;
    const joiner = L === 1 && rng() < 0.5 ? "with" : "and";
    return { kind: "phrase", skill: "read-phrase", text: `${sayPart(parts[0])} ${joiner} ${sayPart(parts[1])}`, parts, options: shuffle(rng, all) };
  }
}

// Sentences and stories ------------------------------------------------------

/** Answered with a picture. Something from the text that answers a different question is not the same as a guess. */
export function diagnoseQuestion(item: Extract<Item, { kind: "question" }>, picked: StoryThing): Diagnosis {
  if (picked.text === item.answer.text) return { correct: true, finding: "read-it" };
  const inText = item.cast.find((x) => x.text === picked.text);
  if (!inText) return { correct: false, finding: "not-in-text" };
  return { correct: false, finding: inText.type === item.ask ? "detail-mixup" : "wrong-question" };
}

const POOLS: Record<Ask, StoryThing[]> = { who: WHO, what: WHAT, where: [...IN_PLACES, ...ON_PLACES] };

/** Three pictures: the answer, one tempting slip, one from outside the text. */
function questionOptions(rng: Rng, lines: string[], cast: StoryThing[], answer: StoryThing, L: number): StoryThing[] {
  const said = new Set(wordsOf(lines.join(" ")));
  const others = cast.filter((x) => x.text !== answer.text);
  const same = shuffle(rng, others.filter((x) => x.type === answer.type));
  const differ = shuffle(rng, others.filter((x) => x.type !== answer.type));
  const outside = shuffle(rng, POOLS[answer.type].filter((x) => !said.has(x.text) && !cast.some((c) => c.picture === x.picture)));
  const options = [answer];
  const add = (x: StoryThing | undefined) => {
    if (x && options.length < 3 && !options.some((o) => o.text === x.text || o.picture === x.picture)) options.push(x);
  };
  add(L > 0 ? same[0] ?? differ[0] : differ[0]);
  add(rng() < 0.5 ? differ[0] : outside[0]);
  for (const x of [...outside, ...differ, ...same]) add(x);
  return shuffle(rng, options);
}

function sentenceItem(rng: Rng, L: number): Item {
  const who = pick(rng, WHO);
  const inPlace = pick(rng, IN_PLACES);
  const onPlace = pick(rng, ON_PLACES);
  const what = pick(rng, WHAT.filter((x) => x.text !== inPlace.text));
  const shape = L === 0 ? pick(rng, ["in", "on"] as const) : L === 1 ? pick(rng, ["in", "on", "has"] as const) : "got";
  let line: string;
  let cast: StoryThing[];
  let asks: [Ask, string][];
  if (shape === "in") {
    line = `The ${who.text} is in the ${inPlace.text}.`;
    cast = [who, inPlace];
    asks = [["who", `Who is in the ${inPlace.text}?`], ["where", `Where is the ${who.text}?`]];
  } else if (shape === "on") {
    line = `The ${who.text} sat on the ${onPlace.text}.`;
    cast = [who, onPlace];
    asks = [["who", `Who sat on the ${onPlace.text}?`], ["where", `Where did the ${who.text} sit?`]];
  } else if (shape === "has") {
    line = `The ${who.text} has a ${what.text}.`;
    cast = [who, what];
    asks = [["who", `Who has a ${what.text}?`], ["what", `What does the ${who.text} have?`]];
  } else {
    line = `The ${who.text} got a ${what.text} from the ${inPlace.text}.`;
    cast = [who, what, inPlace];
    asks = [["who", `Who got a ${what.text}?`], ["what", `What did the ${who.text} get?`], ["where", `Where did the ${who.text} get the ${what.text}?`]];
  }
  // The first level asks only who; later levels ask where and what too.
  const [ask, question] = L === 0 ? asks[0] : L === 1 ? asks[asks.length - 1] : pick(rng, asks);
  const answer = cast.find((x) => x.type === ask)!;
  const options = questionOptions(rng, [line], cast, answer, 0);
  return { kind: "question", skill: "read-sentence", lines: [line], question, ask, answer, cast, options };
}

function storyItem(rng: Rng, L: number): Item {
  const story = fromLevels(rng, READ_STORIES, L);
  const q = pick(rng, story.questions);
  const answer = story.cast.find((x) => x.text === q.answer)!;
  const options = questionOptions(rng, story.lines, story.cast, answer, L);
  return { kind: "question", skill: "read-story", lines: story.lines, question: q.q, ask: answer.type, answer, cast: story.cast, options };
}

// Rhymes ---------------------------------------------------------------------

const RHYME_VOWELS = new Set([...VOWEL_SOUNDS, "oi", "yoo"]);
/** The sounds from the vowel on: cat → a t. Rhyming words share this. */
export const rimeOf = (sounds: string[]) => {
  const at = sounds.findIndex((x) => RHYME_VOWELS.has(x));
  return sounds.slice(Math.max(0, at)).join(" ");
};
/** The letters from the first vowel on: home → ome, come → ome. */
export const spelledRime = (text: string) => text.slice(Math.max(0, text.search(/[aeiou]/)));
const onsetOf = (sounds: string[]) => sounds.slice(0, Math.max(0, sounds.findIndex((x) => RHYME_VOWELS.has(x)))).join(" ");
const vowelOf = (sounds: string[]) => sounds.find((x) => RHYME_VOWELS.has(x)) ?? "";

/** Rhyme by sound: home and foam rhyme, home and come only look as if they do. */
export function diagnoseRhyme(word: RhymeWord, picked: RhymeWord): Diagnosis {
  if (picked.text !== word.text && rimeOf(picked.sounds) === rimeOf(word.sounds)) return { correct: true, finding: "read-it" };
  const no = (finding: Finding): Diagnosis => ({ correct: false, finding });
  if (spelledRime(picked.text) === spelledRime(word.text)) return no("spelling-not-sound");
  if (onsetOf(picked.sounds) === onsetOf(word.sounds)) return no("hears-start");
  if (vowelOf(picked.sounds) === vowelOf(word.sounds)) return no("near-rhyme");
  return no("guessed-word");
}

let rhymeBank: RhymeWord[] | null = null;
/** Words a child can read by the rhyme rung, with their sounds. Not "mom": nothing here rhymes with it. */
function rhymeWords(): RhymeWord[] {
  if (rhymeBank) return rhymeBank;
  const known = taughtBy("read-rhyme");
  const fine = (x: { sounds: string[]; graphemes: string[] }) =>
    x.sounds.length === x.graphemes.length && x.graphemes.every((g, i) => known.has(`${g}=${x.sounds[i]}`));
  rhymeBank = [...lexicon().values()].filter((x) => !/[^a-z]/.test(x.text) && x.text !== "mom" && fine(x)).map((x) => ({ text: x.text, sounds: x.sounds }));
  for (const [text, sounds] of Object.entries(SIGHT_SOUNDS)) rhymeBank.push({ text, sounds });
  return rhymeBank;
}
const rhymeWord = (text: string): RhymeWord => {
  const found = rhymeWords().find((x) => x.text === text);
  if (!found) throw new Error(`No sounds for the rhyme word ${text}`);
  return found;
};

function rhymeItem(rng: Rng, L: number): Item {
  let word: RhymeWord;
  let right: RhymeWord;
  let looks: RhymeWord | undefined;
  if (L < 2 || rng() < 0.3) {
    const family = pick(rng, RHYME_FAMILIES[Math.min(L, 1)]);
    const [a, b] = shuffle(rng, family);
    [word, right] = [rhymeWord(a), rhymeWord(b)];
  } else {
    const t = pick(rng, RHYME_TRICKY);
    [word, right] = [rhymeWord(t.word), rhymeWord(t.rhyme)];
    looks = t.looks ? rhymeWord(t.looks) : undefined;
  }
  const rime = rimeOf(word.sounds);
  const others = shuffle(rng, rhymeWords().filter((x) => rimeOf(x.sounds) !== rime && x.text.length <= 6));
  const looksLike = (x: RhymeWord) => spelledRime(x.text) === spelledRime(word.text);
  const start = others.find((x) => onsetOf(x.sounds) === onsetOf(word.sounds) && !looksLike(x));
  const near = others.find((x) => x !== start && vowelOf(x.sounds) === vowelOf(word.sounds) && onsetOf(x.sounds) !== onsetOf(word.sounds) && !looksLike(x));
  const options = [right];
  for (const x of [looks, start, near, ...others]) {
    if (options.length >= 3) break;
    if (x && x.text !== word.text && !options.some((o) => o.text === x.text)) options.push(x);
  }
  return { kind: "rhyme", skill: "read-rhyme", word, options: shuffle(rng, options) };
}

// Endings ----------------------------------------------------------------------

/** The base word means the ending was skipped; another ending means it was read but didn't fit. */
export function diagnoseFit(item: Extract<Item, { kind: "fit" }>, picked: string): Diagnosis {
  if (picked === item.forms[item.form]) return { correct: true, finding: "read-it" };
  return { correct: false, finding: picked === item.base ? "dropped-ending" : "wrong-ending" };
}

function fitItem(rng: Rng, L: number): Item {
  const v = pick(rng, VERBS.filter((x) => (L === 2 ? x.level === 3 : x.level === 1)));
  const form: Form = L === 0 ? pick(rng, ["s", "ing"] as const) : L === 1 ? (rng() < 0.7 ? "ed" : pick(rng, ["s", "ing"] as const)) : pick(rng, ["s", "ing", "ed"] as const);
  const forms = { s: formOf(v, "s").text, ing: formOf(v, "ing").text, ed: formOf(v, "ed").text };
  // "Every day, the dog jumped" can be said, so -ed is never the wrong choice next to -s.
  const other: Form = form === "s" ? "ing" : pick(rng, (["s", "ing", "ed"] as const).filter((f) => f !== form));
  const { before, after } = frameOf(form, v, pick(rng, v.who));
  return { kind: "fit", skill: "read-suffix", before, after, base: v.base, form, forms, options: shuffle(rng, [forms[form], v.base, forms[other]]) };
}

// Which sentence makes sense -------------------------------------------------

const NAMES = new Set(["Mom", "Dad", "Sam", "Meg", "Pam", "Ben", "Kim", "Max", "Gran"]);
const sentence = (words: string[]) => {
  const out = words.map((x) => (NAMES.has(x) ? x : x.toLowerCase()));
  return `${out[0][0].toUpperCase()}${out[0].slice(1)} ${out.slice(1).join(" ")}.`;
};

export function diagnoseOrder(item: Extract<Item, { kind: "order" }>, picked: string): Diagnosis {
  if (picked === item.right) return { correct: true, finding: "read-it" };
  return { correct: false, finding: picked === item.swapped ? "swapped-roles" : "not-a-sentence" };
}

function orderItem(rng: Rng, L: number): Item {
  const s = pick(rng, ORDER_SENTENCES);
  const tail = L > 0 && s.where ? ` ${s.where}` : "";
  const words = (x: string) => x.split(" ");
  const rightWords = [...words(s.who), ...words(s.does), ...words(s.what), ...words(tail.trim()).filter(Boolean)];
  const right = sentence(rightWords);
  const swapped = sentence([...words(s.what), ...words(s.does), ...words(s.who), ...words(tail.trim()).filter(Boolean)]);
  // Level 3: only two words swap places, so the slip is easy to miss. Before that, the words run backwards.
  const scrambledWords = L === 2 ? [rightWords[0], rightWords[2], rightWords[1], ...rightWords.slice(3)] : [...rightWords].reverse();
  const scrambled = sentence(scrambledWords);
  return { kind: "order", skill: "read-order", right, swapped, scrambled, options: shuffle(rng, [right, swapped, scrambled]) };
}
