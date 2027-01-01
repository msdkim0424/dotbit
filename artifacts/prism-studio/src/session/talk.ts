// What a child meant when the buddy asked "How did you know?".
//
// The words come from a small speech model on the device, and it mishears children. So nothing here tries to follow
// everything they say. It looks for one of five ideas and returns null when it isn't sure: the buddy then just thanks
// them. Telling a child they did something they didn't is the mistake to avoid; staying general costs nothing.
//
// Written against 351 answers from 56 children in kindergarten and grade 1 explaining how they counted
// (JIBO Kids Corpus, Shankar et al. 2024, CC BY 4.0). See docs/TALK.md for the scores.

import type { Item } from "./engine.ts";

export type Idea = "counted" | "groups" | "fact" | "knew" | "unsure";

const NUMBERS = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen",
  "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty",
];
const TENS = ["thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety", "hundred"];
const valueOf = (word: string) => {
  const small = NUMBERS.indexOf(word);
  return small >= 0 ? small : TENS.includes(word) ? 30 + 10 * TENS.indexOf(word) : null;
};
const wordFor = (n: number): string | null => NUMBERS[n] ?? (n % 10 === 0 ? TENS[n / 10 - 3] : null) ?? null;
const NUM = [...NUMBERS, ...TENS].join("|");
/** What "twos" tends to be heard as, straight after "by". */
const BY_TWOS = "twos|tos|too|to|choose|chews|shoes|toes|cheers";
const SETS = "twos|threes|fours|fives|sixes|sevens|eights|nines|tens|pairs|partners|groups";

const has = (text: string, pattern: string) => new RegExp(`\\b(?:${pattern})(?![a-z'])`).test(text);

/** Lower case words only, with numbers written out and the commonest mishearings of number words put right. */
export function plain(heard: string): string {
  let t = heard.toLowerCase().replace(/[’`]/g, "'").replace(/\+/g, " plus ").replace(/=/g, " equals ");
  t = t.replace(/\b(\d+)('?s)?\b/g, (as, digits: string, many?: string) => {
    const word = wordFor(Number(digits));
    return word ? word + (many ? (word.endsWith("x") ? "es" : "s") : "") : as;
  });
  t = t.replace(/[^a-z' ]+/g, " ").replace(new RegExp(`\\b(${NUM})'s\\b`, "g"), "$1s").replace(/\s+/g, " ").trim();
  return t
    .replace(new RegExp(`\\b(${NUM}|plus) too?(?= (?:${NUM}|plus|is|equals|makes?|and)\\b)`, "g"), "$1 two")
    .replace(/\btoo? (?=plus )/g, "two ")
    // "Counting by twos" comes out as "counting my shoes". Toes can be real ones.
    .replace(/\b(count(?:ed|ing)?) (?:my|buy) (?=(?:twos|tos|too?|choose|chews|shoes)\b)/g, "$1 by ")
    .replace(/\b(plus|equals|is|makes?) for(?= (?:plus|and|is|equals|makes?)\b|$)/g, "$1 four")
    // "I put them into" at the very end is "in two".
    .replace(/\binto$/, "in two");
}

/** Numbers said one after another: 1 for counting up by ones, 2, 5 or 10 for counting in groups, 0 for neither. */
function countingStep(text: string): number {
  let run: number[] = [];
  let found = 0;
  for (const word of [...text.split(" "), ""]) {
    const n = valueOf(word);
    if (n !== null) {
      run.push(n);
      continue;
    }
    const steps = run.slice(1).map((x, i) => x - run[i]);
    if (steps.length >= 2 && steps.every((s) => s === steps[0]) && steps[0] > 1) found ||= steps[0];
    // Three in order is counting. So are four or more in a row, even when one was misheard.
    else if (steps.length >= 3 || (steps.length === 2 && steps.every((s) => s === 1))) return 1;
    run = [];
  }
  return found;
}

export function ideaOf(heard: string): Idea | null {
  const t = plain(heard);
  if (!t) return null;
  const step = countingStep(t);

  // "Three and three is six", "four plus three".
  if (has(t, `(?:${NUM}) (?:plus|and|add) (?:another )?(?:${NUM}) (?:is|are|equals?|makes?|was)`) || has(t, `(?:${NUM}) plus (?:${NUM})`)) return "fact";

  // "By twos", "in groups of three", "two and two", "two, four, six".
  if (step > 1 || has(t, `by (?:${BY_TWOS}|two|three|four|five|ten)`) || has(t, `(?:by|in|into|of) (?:${SETS})`)) return "groups";
  if (has(t, "(?:put|stuck|group|split)\\w* (?:them|it)(?: \\w+)? (?:in|into) (?:two|three|four|five|ten)(?: groups)?")) return "groups";
  if (has(t, "groups?|skip(?:ped)? (?:count\\w*|ahead)") || NUMBERS.slice(1, 11).some((n) => has(t, `${n} and (?:then )?(?:another )?${n}`))) return "groups";

  // Somebody else's counting isn't how this child worked it out.
  if (has(t, "(?:my|her|his) (?:mom|mommy|dad|daddy|sister|brother|friend|teacher)")) return null;
  if (has(t, "in my (?:head|mind|brain)|(?:just|already) (?:knew|know)|i knew|i remember(?:ed)?|i just saw|i know that")) return "knew";

  const did = t.replace(/\b(?:without|instead of) counting\b|\bdon't have to use (?:your|my) fingers\b/g, " ");
  if (step === 1 || has(did, "count(?:ed|ing|s)?|(?:one )?by ones?|fingers?")) return "counted";

  // Only when that is all they said: "if you don't know how, you can..." is something else.
  if (has(t, "i (?:don't|do not|didn't) (?:even |really )?know|i'm not sure|can't explain|i (?:just )?guess(?:ed)?") && t.split(" ").length <= 9) return "unsure";
  return null;
}

// ---------------------------------------------------------------------------
// The conversation: always these words, never made up on the spot
// ---------------------------------------------------------------------------

export const ASK_HOW = "How did you know? Tell me!";
/** What the buddy says back. "other": something was said, but not an idea it is sure of. "quiet": nothing was. */
export const REPLY: Record<Idea | "other" | "quiet", string> = {
  counted: "Careful counting!",
  groups: "You used groups! That's quicker than one by one.",
  fact: "You know that one by heart!",
  knew: "You just knew it!",
  unsure: "That's okay. It can be hard to say how.",
  other: "Thanks for telling me!",
  quiet: "That's okay. Let's keep going.",
};

/** The sum a child can explain, as the grown-up's note writes it. null: a puzzle where "how did you know?" has no real answer. */
export function sumOf(item: Item): string | null {
  switch (item.kind) {
    case "add":
    case "make-ten":
    case "double":
    case "add-20":
    case "add-2d": return `${item.a} + ${item.b}`;
    case "take":
    case "take-20": return `${item.n} − ${item.k}`;
    case "take-2d": return `${item.a} − ${item.b}`;
    // Sums too, and the only ones a new child meets on the first nights.
    case "step": return `${item.n} ${item.skill === "one-more" ? "+" : "−"} 1`;
    case "teen": return `10 + ${item.n - 10}`;
    case "bond": return `${item.part} + ${item.whole - item.part}`;
    case "missing": return `${item.a} + ${item.whole - item.a}`;
    default: return null;
  }
}

/** For the grown-up's note. The idea is all that is kept: not the words, and not the sound. */
export function toldText(idea: Idea, sum: string): string | null {
  switch (idea) {
    case "counted": return `Said they counted to work out ${sum}.`;
    case "groups": return `Said they made groups to work out ${sum}.`;
    case "fact": return `Said they used a math fact they already knew for ${sum}.`;
    case "knew": return `Said they just knew ${sum}.`;
    case "unsure": return null;
  }
}
