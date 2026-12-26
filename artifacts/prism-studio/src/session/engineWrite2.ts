// Grade 1-2 writing: what each new item is, how it is made, its answer, and what a wrong try shows.
// engine.ts hands these skills over here, so the shared engine only carries one short block for them.

import type { Diagnosis, Finding, Rng } from "./engine.ts";
import { LETTERS, type LetterForm } from "./content.ts";
import {
  CAPITAL_GROUPS,
  CAPITALS,
  CHUNK_SOUNDS,
  GAPS,
  I_SENTENCES,
  LOOK_FLIPPED,
  NAME_SENTENCES,
  SENTENCES,
  SOUND_LETTER_GROUPS,
  SOUNDS_CLOSE,
  SPELL_BLEND,
  SPELL_CVC,
  SPELL_DIGRAPH,
  SPELL_SILENT_E,
  SPELL_TRICKY,
  SPELL_VOWEL_TEAM,
  SPLIT_VOWEL,
  tokensOf,
  type Misfit,
  type SpellWord,
} from "./contentWrite2.ts";

export type WriteSkill2 =
  | "write-capital" | "write-sound" | "spell-cvc" | "sentence-build" | "spell-digraph" | "sentence-fix"
  | "spell-tricky" | "look-cover-write" | "spell-long" | "missing-word";

/** The order they come in on the writing ladder, after write-number. */
export const WRITE2_LADDER: WriteSkill2[] = [
  "write-capital", "write-sound", "spell-cvc", "sentence-build", "spell-digraph", "sentence-fix",
  "spell-tricky", "look-cover-write", "spell-long", "missing-word",
];

export type SentenceSlip = "capital" | "stop" | "i" | "name";

export type WriteItem2 =
  /** Trace a capital letter; at the top level only the start dot shows. */
  | { kind: "capital"; skill: "write-capital"; form: LetterForm; level: number }
  /** Hear a sound, pick the letter that makes it, then write it. */
  | { kind: "sound-letter"; skill: "write-sound"; sound: string; form: LetterForm; options: string[]; level: number }
  /**
   * Spell a word. boxes: one box per sound (Elkonin boxes), else an open line. tiles: the letter chunks to choose
   * from, or null for the whole alphabet. lookMs: shown for this long first, then hidden (look, cover, write).
   */
  | {
      kind: "spell";
      skill: "spell-cvc" | "spell-digraph" | "spell-tricky" | "look-cover-write";
      word: SpellWord;
      boxes: boolean;
      tiles: string[] | null;
      lookMs: number;
      level: number;
    }
  /** Which of these is spelled right? */
  | { kind: "pick-spelling"; skill: "spell-long"; word: SpellWord; options: string[] }
  /** Put the word tiles in order. `words` is the sentence; `tiles` may hold a small-letter twin of the first word. */
  | { kind: "build-sentence"; skill: "sentence-build"; words: string[]; tiles: string[] }
  /** One thing is wrong: tap it. `at` is the word to fix, or words.length for the missing full stop. */
  | { kind: "fix-sentence"; skill: "sentence-fix"; words: string[]; slip: SentenceSlip; at: number }
  /** Pick the word that fills the gap. */
  | { kind: "cloze"; skill: "missing-word"; text: string; answer: string; options: string[]; why: Record<string, Misfit> };

// ---------------------------------------------------------------------------
// Keys and answers
// ---------------------------------------------------------------------------

export function itemKeyWrite2(item: WriteItem2): string {
  switch (item.kind) {
    case "capital": return `capital:${item.form.letter}`;
    case "sound-letter": return `write-sound:${item.sound}`;
    case "spell":
    case "pick-spelling": return `${item.skill}:${item.word.text}`;
    case "build-sentence": return `sentence-build:${item.words.join(" ")}`;
    case "fix-sentence": return `sentence-fix:${item.words.join(" ")}`;
    case "cloze": return `missing-word:${item.text}`;
  }
}

/** The tap that marks the thing to fix in a sentence: a word, or the end. */
export const fixTarget = (at: number, words: string[]): string => (at >= words.length ? "end" : `word-${at}`);

export function answerOfWrite2(item: WriteItem2): string | null {
  switch (item.kind) {
    case "capital": return null;
    case "sound-letter": return item.form.letter;
    case "spell":
    case "pick-spelling": return item.word.text;
    case "build-sentence": return sentenceText(item.words);
    case "fix-sentence": return fixTarget(item.at, item.words);
    case "cloze": return item.answer;
  }
}

/** Tiles back into a sentence: "The cat sat ." reads "The cat sat." */
export const sentenceText = (tokens: string[]): string => tokens.join(" ").replace(/ ([.?!])/g, "$1");

// ---------------------------------------------------------------------------
// Findings
// ---------------------------------------------------------------------------

const VOWELS = /[aeiou]/g;
const FLIPPED: Record<string, string[]> = { b: ["d", "p"], d: ["b", "q"], p: ["q", "b"], q: ["p", "d"], n: ["u"], u: ["n"], m: ["w"], w: ["m"] };
const DIGRAPH_CHUNKS = ["sh", "ch", "th"];

/** True when the letters could be read as exactly these sounds, by the usual ways letters spell sounds. */
export function canSay(text: string, sounds: string[]): boolean {
  const memo = new Map<string, boolean>();
  const go = (i: number, j: number): boolean => {
    if (i === text.length) return j === sounds.length;
    const key = `${i},${j}`;
    const seen = memo.get(key);
    if (seen !== undefined) return seen;
    let ok = false;
    // A vowel, one letter, then a silent e at the end: kite, snake, nose.
    const rest = text.slice(i);
    if (/^[aeiouy][bcdfgklmnprstvz]e$/.test(rest) && sounds[j] === SPLIT_VOWEL[rest[0]]) {
      ok = (CHUNK_SOUNDS[rest[1]] ?? []).some((said) => said.length === sounds.length - j - 1 && said.every((s, n) => sounds[j + 1 + n] === s));
    }
    for (let len = 3; len >= 1 && !ok; len--) {
      const chunk = text.slice(i, i + len);
      if (chunk.length < len) continue;
      for (const said of CHUNK_SOUNDS[chunk] ?? []) {
        if (said.every((s, n) => sounds[j + n] === s) && go(i + len, j + said.length)) {
          ok = true;
          break;
        }
      }
    }
    memo.set(key, ok);
    return ok;
  };
  return go(0, 0);
}

const skeleton = (text: string) => text.replace(VOWELS, "");
const sorted = (text: string) => [...text].sort().join("");

/** The same letters with one or more turned round: dog written bog. */
function flipped(attempt: string, target: string): boolean {
  if (attempt.length !== target.length || attempt === target) return false;
  return [...attempt].every((ch, i) => ch === target[i] || (FLIPPED[target[i]] ?? []).includes(ch));
}

/** sh, ch or th written as just one of its letters: sip for ship. */
function halfDigraph(attempt: string, word: SpellWord): boolean {
  const chunks = word.graphemes ?? [];
  return chunks.some((chunk, i) => {
    if (!DIGRAPH_CHUNKS.includes(chunk)) return false;
    return [...chunk].some((letter) => [...chunks.slice(0, i), letter, ...chunks.slice(i + 1)].join("") === attempt);
  });
}

/** Every sound but one is there: fog for frog, ct for cat. */
function missedSound(attempt: string, word: SpellWord): boolean {
  if (attempt.length >= word.text.length) return false;
  return word.sounds.some((_, j) => canSay(attempt, [...word.sounds.slice(0, j), ...word.sounds.slice(j + 1)]));
}

/**
 * What a spelling shows. In order: right; a letter turned round; half of sh, ch or th; spelled the way it sounds
 * (kat); the right consonants with the wrong vowel (cut for cat, kit for kite); a sound left out; the right letters
 * in the wrong order (forg for frog); anything else.
 */
export function diagnoseSpelling(word: SpellWord, attempt: string): Diagnosis {
  const a = attempt.toLowerCase();
  const t = word.text;
  if (attempt === t) return { correct: true, finding: "spelled-it" };
  const no = (finding: Finding): Diagnosis => ({ correct: false, finding });
  if (flipped(a, t)) return no("letter-reversal");
  if (halfDigraph(a, word)) return no("half-digraph");
  if (canSay(a, word.sounds)) return no("phonetic-but-wrong");
  if (skeleton(a) === skeleton(t) && /[aeiouy]/.test(a) && sorted(a) !== sorted(t)) return no("wrong-vowel");
  if (missedSound(a, word)) return no("missed-sound");
  if (a.length > 1 && sorted(a) === sorted(t)) return no("letter-order");
  return no("wrong-letter");
}

/** The letter for a sound: a letter turned round, a letter for a sound close to it, or another letter. */
export function diagnoseSoundLetter(item: Extract<WriteItem2, { kind: "sound-letter" }>, picked: string): Diagnosis {
  const right = item.form.letter;
  if (picked === right) return { correct: true, finding: "heard-all" };
  if ((LOOK_FLIPPED[right] ?? []).includes(picked)) return { correct: false, finding: "letter-reversal" };
  if ((SOUNDS_CLOSE[right] ?? []).includes(picked)) return { correct: false, finding: "sound-mixup" };
  return { correct: false, finding: "wrong-letter" };
}

/**
 * A built sentence. The full stop must come last and the first word must have its capital; then the order.
 * `tokens` are the tiles in the order they were placed.
 */
export function diagnoseSentence(item: Extract<WriteItem2, { kind: "build-sentence" }>, tokens: string[]): Diagnosis {
  const want = item.words;
  if (tokens.join(" ") === want.join(" ")) return { correct: true, finding: "wrote-it" };
  const end = want[want.length - 1];
  if (tokens[tokens.length - 1] !== end) return { correct: false, finding: "no-full-stop" };
  const first = tokens[0] ?? "";
  if (first !== want[0] && first.toLowerCase() === want[0].toLowerCase()) {
    return { correct: false, finding: want[0] === "I" ? "small-i" : "no-capital" };
  }
  return { correct: false, finding: "word-order" };
}

/** Tapping the thing to fix in a sentence. A wrong tap shows which rule they didn't spot. */
export function diagnoseFix(item: Extract<WriteItem2, { kind: "fix-sentence" }>, tapped: string): Diagnosis {
  if (tapped === fixTarget(item.at, item.words)) return { correct: true, finding: "wrote-it" };
  const missed: Record<SentenceSlip, Finding> = { capital: "no-capital", name: "no-capital", stop: "no-full-stop", i: "small-i" };
  return { correct: false, finding: missed[item.slip] };
}

export function diagnoseCloze(item: Extract<WriteItem2, { kind: "cloze" }>, picked: string): Diagnosis {
  if (picked === item.answer) return { correct: true, finding: "read-it" };
  const why = item.why[picked];
  return { correct: false, finding: why === "grammar" ? "grammar-slip" : why === "sound" ? "sound-alike" : "meaning-miss" };
}

// ---------------------------------------------------------------------------
// Making items
// ---------------------------------------------------------------------------

const pick = <T,>(rng: Rng, list: T[]): T => list[Math.floor(rng() * list.length)];
function shuffle<T>(rng: Rng, list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
/** Mostly the newest set, sometimes an older one, so earlier things stay fresh. */
function fromLevels<T>(rng: Rng, groups: T[][], L: number): T {
  const upTo = groups.slice(0, L + 1);
  return rng() < 0.7 || upTo.length === 1 ? pick(rng, upTo[upTo.length - 1]) : pick(rng, upTo.slice(0, -1).flat());
}

const ALPHABET = "abcdefghijklmnopqrstuvwxyz".split("");
const VOWEL_LETTERS = ["a", "e", "i", "o", "u"];
/** Letters that could spell the same sound as a letter in the word: never offered as a "wrong" extra tile. */
const SAME_SOUND: Record<string, string[]> = { c: ["k", "s"], k: ["c"], s: ["c", "z"], z: ["s"] };

/** Extra tiles that tempt the usual slips: another vowel, a letter turned round, half of sh, ch or th. */
function temptingTiles(rng: Rng, word: SpellWord): string[] {
  const out: string[] = [];
  const letters = word.text.split("");
  const vowel = letters.find((x) => VOWEL_LETTERS.includes(x));
  if (vowel) out.push(pick(rng, VOWEL_LETTERS.filter((v) => !letters.includes(v))));
  const flip = letters.find((x) => FLIPPED[x]);
  if (flip) out.push(...FLIPPED[flip].filter((x) => !letters.includes(x)).slice(0, 1));
  for (const chunk of word.graphemes ?? []) {
    if (DIGRAPH_CHUNKS.includes(chunk)) out.push(chunk[0]);
    if (chunk === "ck") out.push("c", "k");
    if (chunk === "ll") out.push("l");
  }
  // "kat" for cat: a spelling that sounds right is worth seeing.
  if (word.sounds.includes("k") && !letters.includes("k")) out.push("k");
  return out;
}

/** A letter that is plainly wrong: not in the word, and not a way of spelling one of its sounds. */
function plainExtra(rng: Rng, word: SpellWord, taken: string[]): string {
  const never = new Set([...word.text, ...taken, ...[...word.text].flatMap((x) => SAME_SOUND[x] ?? [])]);
  return pick(rng, ALPHABET.filter((x) => !never.has(x) && !VOWEL_LETTERS.includes(x)));
}

function spellTiles(rng: Rng, word: SpellWord, chunks: string[], tempt: boolean, extras: number): string[] {
  const tiles = [...new Set(chunks)];
  if (tempt) for (const t of temptingTiles(rng, word)) if (!tiles.includes(t)) tiles.push(t);
  for (let i = 0; i < extras; i++) tiles.push(plainExtra(rng, word, tiles));
  return shuffle(rng, tiles);
}

const lettersOf = (word: SpellWord) => word.text.split("");

function spellItem(rng: Rng, skill: "spell-cvc" | "spell-digraph" | "spell-tricky" | "look-cover-write", L: number): WriteItem2 {
  const level = L + 1;
  if (skill === "spell-cvc" || skill === "spell-digraph") {
    const word = skill === "spell-cvc" ? pick(rng, SPELL_CVC) : fromLevels(rng, [SPELL_DIGRAPH, SPELL_BLEND, [...SPELL_DIGRAPH, ...SPELL_BLEND]], L);
    // Boxes, then boxes with tempting tiles, then an open line and the whole alphabet.
    if (L === 2) return { kind: "spell", skill, word, boxes: false, tiles: null, lookMs: 0, level };
    return { kind: "spell", skill, word, boxes: true, tiles: spellTiles(rng, word, word.graphemes!, L === 1 || skill === "spell-digraph", 1), lookMs: 0, level };
  }
  if (skill === "spell-tricky") {
    const word = fromLevels(rng, SPELL_TRICKY, L);
    if (L === 2) return { kind: "spell", skill, word, boxes: false, tiles: null, lookMs: 0, level };
    // The letters a child spelling it by sound would reach for are always there: s, e, d for said.
    const tiles = [...new Set([...lettersOf(word), ...word.soundsLike!.split("")])];
    for (let i = 0; i < L + 1; i++) tiles.push(plainExtra(rng, word, tiles));
    return { kind: "spell", skill, word, boxes: false, tiles: shuffle(rng, tiles), lookMs: 0, level };
  }
  // Look, cover, write: short words, then sh/ch/th and blends, then tricky words, shown for less time.
  const word = [() => pick(rng, SPELL_CVC), () => pick(rng, [...SPELL_DIGRAPH, ...SPELL_BLEND]), () => pick(rng, SPELL_TRICKY.flat())][L]();
  const lookMs = [5000, 4000, 3000][L];
  if (L === 2) return { kind: "spell", skill, word, boxes: false, tiles: null, lookMs, level };
  return { kind: "spell", skill, word, boxes: false, tiles: spellTiles(rng, word, lettersOf(word), L === 1, 2), lookMs, level };
}

/** Two letters swapped, when that makes a spelling that is plainly in the wrong order. */
function swapped(word: SpellWord): string | null {
  const t = word.text;
  for (let i = 1; i < t.length - 1; i++) {
    const s = t.slice(0, i) + t[i + 1] + t[i] + t.slice(i + 2);
    if (s !== t && diagnoseSpelling(word, s).finding === "letter-order") return s;
  }
  return null;
}

function pickSpellingItem(rng: Rng, L: number): WriteItem2 {
  const word = fromLevels(rng, [SPELL_SILENT_E, SPELL_VOWEL_TEAM, [...SPELL_SILENT_E, ...SPELL_VOWEL_TEAM]], L);
  const options = [word.text, ...word.wrong!];
  const order = L === 2 ? swapped(word) : null;
  if (order) options.push(order);
  return { kind: "pick-spelling", skill: "spell-long", word, options: shuffle(rng, options) };
}

function sentenceItem(rng: Rng, L: number): WriteItem2 {
  const words = tokensOf(fromLevels(rng, SENTENCES, L));
  const tiles = [...words];
  // From the second set, a small-letter twin of the first word is there too: the capital has to be chosen.
  const twin = words[0].toLowerCase();
  if (L >= 1 && twin !== words[0] && !words.includes(twin)) tiles.push(twin);
  return { kind: "build-sentence", skill: "sentence-build", words, tiles: shuffle(rng, tiles) };
}

function fixItem(rng: Rng, L: number): WriteItem2 {
  const slips: SentenceSlip[] = [["capital", "stop"], ["capital", "stop", "i"], ["capital", "stop", "i", "name"]][L] as SentenceSlip[];
  const slip = pick(rng, slips);
  if (slip === "i") {
    const words = tokensOf(pick(rng, I_SENTENCES));
    const at = words.indexOf("I", 1);
    return { kind: "fix-sentence", skill: "sentence-fix", words: words.map((w, i) => (i === at ? "i" : w)), slip, at };
  }
  if (slip === "name") {
    const { text, name } = pick(rng, NAME_SENTENCES);
    const words = tokensOf(text);
    const at = words.indexOf(name);
    return { kind: "fix-sentence", skill: "sentence-fix", words: words.map((w, i) => (i === at ? w.toLowerCase() : w)), slip, at };
  }
  const pool = SENTENCES.slice(0, L + 1).flat().filter((s) => s.endsWith(".") && !s.startsWith("I "));
  const words = tokensOf(pick(rng, pool));
  if (slip === "stop") return { kind: "fix-sentence", skill: "sentence-fix", words: words.slice(0, -1), slip, at: words.length - 1 };
  return { kind: "fix-sentence", skill: "sentence-fix", words: [words[0].toLowerCase(), ...words.slice(1)], slip, at: 0 };
}

function clozeItem(rng: Rng, L: number): WriteItem2 {
  const g = pick(rng, GAPS[L]);
  const why = Object.fromEntries(g.wrong.map((w) => [w.word, w.why])) as Record<string, Misfit>;
  return { kind: "cloze", skill: "missing-word", text: g.text, answer: g.answer, options: shuffle(rng, [g.answer, ...g.wrong.map((w) => w.word)]), why };
}

function soundLetterItem(rng: Rng, L: number): WriteItem2 {
  const letter = fromLevels(rng, SOUND_LETTER_GROUPS, L);
  const form = LETTERS.find((l) => l.letter === letter)!;
  const options = new Set([letter]);
  const close = SOUNDS_CLOSE[letter] ?? [];
  // A letter turned round from the second level, a letter for a close sound, then any other letter.
  if (L >= 1 && LOOK_FLIPPED[letter]) options.add(pick(rng, LOOK_FLIPPED[letter]));
  if (close.length) options.add(pick(rng, close));
  const known = SOUND_LETTER_GROUPS.slice(0, L + 1).flat();
  for (const x of shuffle(rng, known)) {
    if (options.size >= (L === 2 ? 4 : 3)) break;
    options.add(x);
  }
  return { kind: "sound-letter", skill: "write-sound", sound: letter, form, options: shuffle(rng, [...options]), level: L + 1 };
}

export function buildWrite2(skill: WriteSkill2, level: number, rng: Rng): WriteItem2 {
  const L = Math.min(3, Math.max(1, level)) - 1;
  switch (skill) {
    case "write-capital": {
      const letter = fromLevels(rng, CAPITAL_GROUPS, L);
      return { kind: "capital", skill, form: CAPITALS.find((c) => c.letter === letter)!, level: L + 1 };
    }
    case "write-sound": return soundLetterItem(rng, L);
    case "spell-cvc":
    case "spell-digraph":
    case "spell-tricky":
    case "look-cover-write": return spellItem(rng, skill, L);
    case "spell-long": return pickSpellingItem(rng, L);
    case "sentence-build": return sentenceItem(rng, L);
    case "sentence-fix": return fixItem(rng, L);
    case "missing-word": return clozeItem(rng, L);
  }
}
