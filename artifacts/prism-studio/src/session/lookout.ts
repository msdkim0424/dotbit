// A parent tells Nora which of her friends their child is like, and she looks for it. On three nights some of the puzzles are ones
// where it would show, and the note says each time how often it did. If it did, she looks again two weeks later, to see if it is
// less. Only the parent hears of it: the child just plays.
import { ADVICE, type HabitOf } from "../landing/friends.ts";
import {
  diagnoseDecode, diagnoseRead, diagnoseSight, frontier, LADDERS, makeItem, nextSkill, SESSION_PLAN, strandOf, turnItem,
  type Finding, type Item, type LogEntry, type Progress, type Rng, type SkillId, type Strand,
} from "./engine.ts";
import type { ParentNote } from "./lines.ts";
import type { StoredChild } from "./store.ts";

/** What a parent asked for, and when (a time on this device). */
export interface Look {
  who: HabitOf;
  at: number;
}
/** What one night showed: how often it could have, and how often it did. `night` is the first, second or third. */
export interface Saw {
  who: HabitOf;
  night: number;
  chances: number;
  did: number;
}

export const NIGHTS = 3;
/** Puzzles a night where it could show, if there is time for them. */
const CHANCES = 3;
/** Days until she looks again. */
const AGAIN = 14;

interface Habit {
  /** The subject she looks in. */
  strand: Strand;
  /** Where it shows best, easiest first. */
  rungs: SkillId[];
  /** Could this puzzle show it? */
  could: (item: Item) => boolean;
  /** What a first try shows when they do it. */
  shows: Finding[];
  /** What the parent wants to know. */
  asks: (name: string) => string;
  /** A night's puzzles, and what the child did in them. */
  came: (n: number) => string;
  did: string;
  /** The puzzles of all three nights. */
  all: (n: number) => string;
}

/** What each of the words to choose from would show. */
const wouldShow = (item: Item): Finding[] =>
  item.kind === "read" ? item.options.map((o) => diagnoseRead(item.word, o).finding)
  : item.kind === "sight" ? item.options.map((o) => diagnoseSight(item.word, o).finding)
  : item.kind === "decode" ? item.options.map((o) => diagnoseDecode(item.word, o).finding)
  : [];
const FIRST_LETTER: Finding[] = ["first-letter-only", "first-part-only"];
const B_OR_D = /[bd]/;
const both = (letters: string[]) => letters.includes("b") && letters.includes("d");
const TO_ADD: SkillId[] = ["add-see", "count-20", "make-ten", "doubles", "add-20"];
/** Where a quick wrong answer is called a guess. */
const TO_COUNT: SkillId[] = ["count", "one-more", "one-less", "add-see", "count-20", "add-cover", "take-see", "take-cover", "doubles", "add-20"];

export const HABIT: Record<HabitOf, Habit> = {
  hank: {
    strand: "math",
    rungs: TO_ADD,
    could: (item) => TO_ADD.includes(item.skill) || (item.kind === "step" && item.show === "dots"),
    // Lost count on the way: that is counting from one too.
    shows: ["count-all", "double-count", "skipped-one"],
    asks: (name) => `Does ${name} count everything from one?`,
    came: (n) => `${n} ${n === 1 ? "problem" : "problems"} tonight`,
    did: "counted everything from one",
    all: (n) => `${n} problems`,
  },
  viv: {
    strand: "read",
    rungs: ["read-word", "read-digraph", "read-blend", "sight-words-2", "read-compound"],
    could: (item) => wouldShow(item).some((f) => FIRST_LETTER.includes(f)),
    shows: FIRST_LETTER,
    asks: (name) => `Does ${name} read the first letter and guess?`,
    came: (n) => `${n} ${n === 1 ? "word" : "words"} tonight`,
    did: "read the first letter and guessed",
    all: (n) => `${n} words`,
  },
  deb: {
    strand: "read",
    rungs: ["first-letter"],
    could: (item) =>
      item.kind === "letter" ? B_OR_D.test(item.word.text[0]) && both(item.options)
      : item.kind === "sound-letter" ? B_OR_D.test(item.form.letter) && both(item.options)
      : item.kind === "spell" ? B_OR_D.test(item.word.text) && (!item.tiles || both(item.tiles))
      : false,
    shows: ["mirror", "letter-reversal"],
    asks: (name) => `Does ${name} mix up b and\u00a0d?`,
    came: (n) => `b or d came up ${n === 1 ? "once" : n === 2 ? "twice" : `${n} times`} tonight`,
    did: "mixed them up",
    all: (n) => `${n} times with b or\u00a0d`,
  },
  jeff: {
    strand: "math",
    rungs: TO_COUNT,
    could: (item) => TO_COUNT.includes(item.skill),
    shows: ["guess"],
    asks: (name) => `Does ${name} answer before counting?`,
    came: (n) => `${n} ${n === 1 ? "thing" : "things"} to count tonight`,
    did: "answered before counting",
    all: (n) => `${n} things to count`,
  },
};

// ---------------------------------------------------------------------------
// Playing
// ---------------------------------------------------------------------------

/** Did this puzzle show it? Nothing, if it couldn't have. */
export const sawIn = (who: HabitOf, item: Item, finding: Finding): LogEntry["saw"] =>
  HABIT[who].could(item) ? { who, did: HABIT[who].shows.includes(finding) } : undefined;

/** The puzzle for this turn of the night, and whether it is one from an earlier day. */
export function dealTurn(
  id: number, progress: Progress, log: LogEntry[], day: number, look: HabitOf | null, rng: Rng = Math.random,
): { item: Item; comeback: boolean } {
  const used = log.map((e) => e.key);
  const { skill, comeback } = nextSkill(SESSION_PLAN[id], progress, log, day);
  const level = progress[skill]?.level ?? 1;
  const turned = skill === "first-letter" ? letterTurned(progress, log) : null;
  const item = turned ? turnItem(turned, used, rng) : makeItem(skill, level, used, rng);
  if (!look || HABIT[look].could(item) || !herTurn(look, id, log)) return { item, comeback };
  return { item: lookItem(look, progress, used, rng), comeback: false };
}

/** The letter they turned round last. It comes back as itself or its mirror image: any other letter would be a different puzzle. */
function letterTurned(progress: Progress, log: LogEntry[]): string | null {
  if (progress["first-letter"]?.recent.at(-1)?.finding !== "mirror") return null;
  const tonight = log.filter((e) => e.skill === "first-letter").at(-1);
  return tonight ? tonight.key.split(":")[1][0] : "b";
}

/** Every other turn in her subject, and every one that is left when she is running out of them. */
function herTurn(look: HabitOf, id: number, log: LogEntry[]): boolean {
  const { strand } = HABIT[look];
  if (SESSION_PLAN[id] !== strand) return false;
  const turns = SESSION_PLAN.slice(id).filter((s) => s === strand).length;
  const need = CHANCES - log.filter((e) => e.saw?.who === look).length;
  // What they just missed comes back first, while there is time for both.
  const last = log.filter((e) => strandOf(e.skill) === strand).at(-1);
  return last && !last.ok ? need >= turns : need * 2 > turns;
}

/** A puzzle that can show it, as hard as the ones they are on now, or the easiest there is. */
function lookItem(look: HabitOf, progress: Progress, used: string[], rng: Rng): Item {
  if (look === "deb") return turnItem("b", used, rng);
  const { strand, rungs, could } = HABIT[look];
  const ladder = LADDERS[strand];
  const now = frontier(strand, progress);
  const at = now ? ladder.indexOf(now) : ladder.length;
  const skill = rungs.filter((r) => ladder.indexOf(r) <= at).at(-1) ?? rungs[0];
  let item = makeItem(skill, progress[skill]?.level ?? 1, used, rng);
  for (let i = 0; i < 40 && !could(item); i++) item = makeItem(skill, progress[skill]?.level ?? 1, used, rng);
  return item;
}

// ---------------------------------------------------------------------------
// Three nights
// ---------------------------------------------------------------------------

export interface Night extends Omit<Saw, "who"> {
  day: number;
}
export interface Looking {
  who: HabitOf;
  /** The nights she has looked this time. */
  nights: Night[];
  /** The time before. */
  before: Night[] | null;
  /** Does she look tonight? */
  on: boolean;
}

export const total = (nights: Night[]): { chances: number; did: number } => ({
  chances: nights.reduce((sum, n) => sum + n.chances, 0),
  did: nights.reduce((sum, n) => sum + n.did, 0),
});
/** Once can happen to anybody. */
export const didIt = (nights: Night[]): boolean => total(nights).did > 1;

/**
 * What Nora is looking for, from what was asked on this device and what the notes say. The notes are in the parent's account, so
 * the three nights go on when the child plays on another device.
 */
export function looking({ look, notes }: Pick<StoredChild, "look" | "notes">, today: number): Looking | null {
  if (look === null) return null;
  const seen = [...notes].sort((a, b) => (a.at < b.at ? -1 : 1))
    .flatMap((n) => n.points.flatMap((p) => (p.saw ? [{ day: n.day, at: Date.parse(n.at), ...p.saw }] : [])));
  const who = look?.who ?? seen.at(-1)?.who;
  if (!who) return null;
  const times: Night[][] = [];
  let lastAt = 0;
  for (const { day, at, night, chances, did, ...saw } of seen) {
    if (saw.who !== who) continue;
    const last = times.at(-1)?.at(-1);
    if (last && last.day === day && last.night === night) {
      // Played twice in one night
      last.chances += chances;
      last.did += did;
    } else if (!last || night === 1) times.push([{ day, night, chances, did }]);
    else times.at(-1)!.push({ day, night, chances, did });
    lastAt = at;
  }
  // Asked since: she starts from the first night.
  if (look && look.at > lastAt) times.push([]);
  const nights = times.at(-1)!;
  const before = times.at(-2) ?? null;
  const last = nights.at(-1);
  if (!last || last.night < NIGHTS) return { who, nights, before, on: true };
  if (today - last.day < AGAIN) return { who, nights, before, on: last.day === today };
  // Two weeks on: she looks again, or there is nothing left to say about it.
  return didIt(nights) ? { who, nights: [], before: nights, on: true } : null;
}

// ---------------------------------------------------------------------------
// In words
// ---------------------------------------------------------------------------

const OFTEN = ["", "Once", "Twice", "Three times", "Four times", "Five times", "Six times", "Seven times", "Eight times", "Nine times"];

function oneNight(name: string, who: HabitOf, chances: number, did: number): string {
  const { came, did: does } = HABIT[who];
  if (!did) return `${came(chances)}, and ${name} never ${does}.`;
  const often = did < chances ? `${OFTEN[did] ?? `${did} times`}, ${name}` : chances > 1 ? `Every time, ${name}` : name;
  return `${came(chances)}. ${often} ${does}.`;
}

/** The answer to what a parent asked, after three nights: a word or two, and the numbers. */
export function answer({ who, nights, before }: Pick<Looking, "who" | "nights" | "before">): [string, string] {
  const { chances, did } = total(nights);
  const numbers = `In three nights: ${did || "none"}\u00a0of\u00a0${HABIT[who].all(chances)}.`;
  const then = before && total(before);
  if (then && didIt(before)) {
    const change = did / chances - then.did / then.chances;
    const word = !did ? "Not anymore." : did === 1 ? "Hardly ever now." : change < -0.15 ? "Less than last time." : change > 0.15 ? "More than last time." : "As often as last time.";
    return [word, `${numbers} Last time it was ${then.did} of ${then.chances}.`];
  }
  return [!did ? "No." : did === 1 ? "Hardly ever." : did * 2 < chances ? "Sometimes." : "Yes, often.", numbers];
}

/** What is still to come. */
export function toCome({ nights }: Pick<Looking, "nights">): string {
  const left = NIGHTS - (nights.at(-1)?.night ?? 0);
  if (left) return left === 1 ? "One night to go." : `${left === 2 ? "Two" : "Three"} nights to go.`;
  return didIt(nights) ? "Nora looks again in two weeks." : "";
}

/** On the night she knows, and only if it is so: the friend they are like. */
export function foundOut(child: Pick<StoredChild, "look" | "notes">, today: number): HabitOf | null {
  const look = looking(child, today);
  const last = look?.nights.at(-1);
  return look && last?.night === NIGHTS && last.day === today && didIt(look.nights) ? look.who : null;
}

/** What the parent page says: the answer first, once there is one. */
export function news(look: Looking): string[] {
  const { nights, before } = look;
  if (nights.at(-1)?.night === NIGHTS) return [...answer(look), toCome(look)].filter(Boolean);
  const then = before && !nights.length ? total(before) : null;
  return [then ? "Nora is looking again." : "Nora is looking.", toCome(look), ...(then ? [`Last time it was ${then.did} of ${HABIT[look.who].all(then.chances)}.`] : [])];
}

/** For tonight's note: what she saw, and something to try if she saw it. */
export function sawTonight(name: string, { who, nights, before }: Looking, log: LogEntry[], today: number): {
  point: ParentNote["points"][number];
  /** One a night, as on the friend's page. */
  tip: string | null;
  shows: Finding[];
} {
  const { asks, shows } = HABIT[who];
  const mine = log.filter((e) => e.saw?.who === who);
  const chances = mine.length;
  const did = mine.filter((e) => e.saw!.did).length;
  if (!chances) return { point: { label: asks(name), text: "Nora didn't get to it tonight. She looks again next time." }, tip: null, shows };
  const night = nights.at(-1)?.day === today ? nights.at(-1)!.night : (nights.at(-1)?.night ?? 0) + 1;
  const all = [...nights, { day: today, night, chances, did }];
  const text = night < NIGHTS ? [oneNight(name, who, chances, did), toCome({ nights: all })] : [...answer({ who, nights: all, before }), toCome({ nights: all })];
  const [title, how] = ADVICE[who].helps[night - 1];
  return { point: { label: asks(name), text: text.filter(Boolean).join(" "), saw: { who, night, chances, did } }, tip: did ? `${title}. ${how}` : null, shows };
}
