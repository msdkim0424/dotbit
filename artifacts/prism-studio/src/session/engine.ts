// The tutor's brain. No screen, sound or storage in here, so all of it can be tested.
//
// 1. diagnose*: what a child did (which dots, in what order, which wrong picture) to a finding: how they are thinking.
// 2. applyResult: what they know now. Three rules come from FiveStudy: a right answer after help doesn't count as
//    knowing; nothing counts as learned until it is right again on a later day; reviews come after 1, 3, 7, 14, 30 days.
// 3. nextSkill / makeItem: what to do next. A miss comes straight back with new numbers, then again tomorrow.

import {
  FOUR_SOUND_WORDS,
  LETTERS,
  MIRRORS,
  READABLE_WORDS,
  THREE_SOUND_WORDS,
  TWO_SOUND_WORDS,
  type LetterForm,
  type Word,
} from "./content.ts";

export type Strand = "math" | "read" | "write";
export type SkillId =
  | "count"
  | "add-see"
  | "add-cover"
  | "sounds-2"
  | "first-letter"
  | "sounds-3"
  | "read-word"
  | "write-letter";

export const LADDERS: Record<Strand, SkillId[]> = {
  math: ["count", "add-see", "add-cover"],
  read: ["sounds-2", "first-letter", "sounds-3", "read-word"],
  write: ["write-letter"],
};
export const ALL_SKILLS: SkillId[] = [...LADDERS.math, ...LADDERS.read, ...LADDERS.write];

export function strandOf(skill: SkillId): Strand {
  if (LADDERS.math.includes(skill)) return "math";
  return LADDERS.read.includes(skill) ? "read" : "write";
}

export type Finding =
  // Right answers: how they got there
  | "knew-it" | "in-head" | "count-on" | "count-all" | "heard-all" | "read-it" | "wrote-it"
  // Counting and adding
  | "double-count" | "skipped-one" | "one-group" | "only-visible" | "recount-start" | "off-by-one" | "guess"
  // Sounds and reading
  | "whole-word" | "two-chunks" | "missed-sound" | "extra-sound" | "hears-end" | "mirror" | "letter-mixup"
  | "first-letter-only" | "end-only" | "picture-guess"
  // Writing
  | "starts-low" | "backwards" | "lost-path";

export type Item =
  | { kind: "count"; skill: "count"; n: number }
  | { kind: "add"; skill: "add-see" | "add-cover"; a: number; b: number }
  | { kind: "sounds"; skill: "sounds-2" | "sounds-3"; word: Word }
  | { kind: "letter"; skill: "first-letter"; word: Word; options: string[] }
  | { kind: "read"; skill: "read-word"; word: Word; options: Word[] }
  | { kind: "write"; skill: "write-letter"; form: LetterForm; level: number };

export function itemKey(item: Item): string {
  switch (item.kind) {
    case "count": return `count:${item.n}`;
    case "add": return `${item.skill}:${item.a}+${item.b}`;
    case "write": return `write:${item.form.letter}`;
    default: return `${item.skill}:${item.word.text}`;
  }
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

export function diagnoseCount(n: number, taps: Tap[], answer: number, ms: number): Diagnosis {
  const t = tapSummary(taps);
  if (answer === n) {
    if (t.unique === 0) return { correct: true, finding: ms < QUICK_MS ? "knew-it" : "in-head" };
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
    if (t.unique === 0) return { correct: true, finding: ms < QUICK_MS ? "knew-it" : "in-head" };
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

export function diagnoseSounds(word: Word, lit: number): Diagnosis {
  const n = word.sounds.length;
  if (lit === n) return { correct: true, finding: "heard-all" };
  if (lit <= 1) return { correct: false, finding: "whole-word" };
  if (lit > n) return { correct: false, finding: "extra-sound" };
  return { correct: false, finding: lit === 2 && n === 3 ? "two-chunks" : "missed-sound" };
}

export function diagnoseLetter(word: Word, picked: string): Diagnosis {
  const first = word.text[0];
  if (picked === first) return { correct: true, finding: "heard-all" };
  if (MIRRORS[first]?.includes(picked)) return { correct: false, finding: "mirror" };
  if (picked === word.text[word.text.length - 1]) return { correct: false, finding: "hears-end" };
  return { correct: false, finding: "letter-mixup" };
}

export function diagnoseRead(word: Word, picked: Word): Diagnosis {
  if (picked.text === word.text) return { correct: true, finding: "read-it" };
  if (picked.text[0] === word.text[0]) return { correct: false, finding: "first-letter-only" };
  if (picked.text.slice(-1) === word.text.slice(-1)) return { correct: false, finding: "end-only" };
  return { correct: false, finding: "picture-guess" };
}

export interface StrokeTrace {
  /** Which dot of the stroke (0 to 1 along it) was nearest where the finger first landed. */
  startedAt: number;
  /** Dots passed in the wrong order. */
  reversed: number;
  /** They kept lifting off without getting any further along. */
  lost?: boolean;
}

/** Wobbly lines are fine at five. Where a stroke starts and which way it runs is the habit that sticks. */
export function diagnoseWriting(strokes: StrokeTrace[]): Diagnosis {
  if (strokes.some((s) => s.reversed >= 3)) return { correct: false, finding: "backwards" };
  if (strokes.some((s) => s.lost)) return { correct: false, finding: "lost-path" };
  if (strokes.some((s) => s.startedAt > 0.6)) return { correct: false, finding: "starts-low" };
  return { correct: true, finding: "wrote-it" };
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
  let { level, step, due } = s;

  const lastTwo = recent.slice(-2);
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
  } else if (looksSolid(recent)) {
    step = 0;
    due = ev.day + REVIEW_DAYS[0];
  } else {
    due = ev.ok ? due : ev.day + 1;
  }
  return { recent, level, step, due };
}

export const isSolid = (s: SkillState | undefined): boolean => !!s && s.step >= 0;
export const isRemembered = (s: SkillState | undefined): boolean => !!s && s.step >= 1;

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
}

/** Numbers and words take turns, with writing as a change of pace. About ten minutes. */
export const SESSION_PLAN: Strand[] = [
  "math", "read", "math", "read", "write", "math", "read", "math", "read", "write", "math", "read",
];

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
    // Three misses running: step down a rung instead of wearing them out.
    const rung = ladder.indexOf(last.skill);
    if (streak >= 3 && rung > 0) return { skill: ladder[rung - 1], comeback: false };
    // Hearing sounds and knowing letters grow side by side, so a child stuck on the first can try the second.
    if (streak >= 3 && strand === "read") return { skill: ladder[1], comeback: false };
    return { skill: last.skill, comeback: false };
  }

  // 2. Something from an earlier day is due and hasn't come up tonight.
  const due = ladder.find((id) => {
    const s = progress[id];
    return !!s && s.due !== null && s.due <= day && !mine.some((e) => e.skill === id);
  });
  if (due) return { skill: due, comeback: true };

  // 3. The first rung they haven't got yet.
  const rung = ladder.find((id) => !isSolid(progress[id]));
  if (rung) return { skill: rung, comeback: false };

  // 4. All solid: whichever was practised longest ago.
  const lastSeen = (id: SkillId) => {
    const tonight = mine.map((e) => e.skill).lastIndexOf(id);
    return (progress[id]?.recent.at(-1)?.day ?? 0) * 100 + tonight;
  };
  return { skill: [...ladder].sort((x, y) => lastSeen(x) - lastSeen(y))[0], comeback: false };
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

function buildItem(skill: SkillId, level: number, rng: Rng): Item {
  const L = Math.min(3, Math.max(1, level)) - 1;
  switch (skill) {
    case "count": {
      const [lo, hi] = [[2, 5], [4, 8], [7, 10]][L];
      return { kind: "count", skill, n: between(rng, lo, hi) };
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
    case "sounds-2":
      // Mixed with three-sound words, so "always two" can't pass.
      return { kind: "sounds", skill, word: pick(rng, rng() < 0.7 ? TWO_SOUND_WORDS : THREE_SOUND_WORDS) };
    case "sounds-3":
      return { kind: "sounds", skill, word: pick(rng, L === 2 && rng() < 0.4 ? FOUR_SOUND_WORDS : THREE_SOUND_WORDS) };
    case "first-letter": {
      const word = pick(rng, READABLE_WORDS);
      const first = word.text[0];
      const last = word.text[word.text.length - 1];
      const options = new Set([first]);
      if (MIRRORS[first] && level >= 2) options.add(pick(rng, MIRRORS[first]));
      if (last !== first) options.add(last);
      // "k" and "s" can both sound right for a word that starts with "c".
      const spare = shuffle(rng, "smtpndblhgcrf".split("")).filter((x) => !(first === "c" && x === "s"));
      for (const x of spare) {
        if (options.size >= 3) break;
        options.add(x);
      }
      return { kind: "letter", skill, word, options: shuffle(rng, [...options]) };
    }
    case "read-word": {
      const word = pick(rng, READABLE_WORDS);
      const others = shuffle(rng, READABLE_WORDS.filter((x) => x.text !== word.text));
      // Each wrong picture stands for one way of misreading the word.
      const sameStart = others.find((x) => x.text[0] === word.text[0]);
      const sameEnd =
        others.find((x) => x !== sameStart && x.text.slice(-2) === word.text.slice(-2)) ??
        others.find((x) => x !== sameStart && x.text.slice(-1) === word.text.slice(-1));
      const options = [word, sameStart, sameEnd].filter((x): x is Word => !!x);
      for (const x of others) {
        if (options.length >= 3) break;
        if (!options.includes(x)) options.push(x);
      }
      return { kind: "read", skill, word, options: shuffle(rng, options) };
    }
    case "write-letter":
      return { kind: "write", skill, form: pick(rng, LETTERS.slice(0, [5, 10, LETTERS.length][L])), level: L + 1 };
  }
}

/** A fresh item for a skill, avoiding anything already seen tonight. */
export function makeItem(skill: SkillId, level: number, usedKeys: string[], rng: Rng = Math.random): Item {
  let item = buildItem(skill, level, rng);
  for (let i = 0; i < 40 && usedKeys.includes(itemKey(item)); i++) item = buildItem(skill, level, rng);
  return item;
}

/** Quick and right without touching a dot, on something not yet solid: ask to see it before believing it. */
export function shouldAskToShow(d: Diagnosis, item: Item, state: SkillState | undefined, askedTonight: number): boolean {
  return d.correct && d.finding === "knew-it" && item.skill === "add-see" && !isSolid(state) && askedTonight < 1;
}

export function dayNumber(date = new Date()): number {
  return Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / 86400000);
}
