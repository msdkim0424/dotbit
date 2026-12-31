// What Nora dreams about: a word from tonight. The child sees it in her bubble when she is asleep, and the grown-up's
// note says to ask about it in the morning. Remembering a word a night later is what makes it stay.
import type { Item, LogEntry, SkillId } from "./engine.ts";
import type { ParentNote } from "./lines.ts";

export interface Dream {
  text: string;
  picture: string;
}

/** A dream is about a thing you can point at. These pictures are signs, faces, something you do, or hard to tell. */
const NOT_THINGS = new Set((
  "up red sad mask stop zero three five seven nine ten clap swim strong bang wink think kiss pill frame hole meat smile sleep nail " +
  "road frown mouth boy girl oil point park third first hurt surf song night pancakes " +
  // Good dreams only
  "snake shark storm clown"
).split(" "));
/** Only listened to. In every other puzzle with a thing in it, the child read or spelled its word. */
const HEARD: SkillId[] = ["sounds-2", "sounds-3", "first-sound", "last-sound", "first-letter"];

/** The thing a puzzle is about, if there is a picture of it. */
export function thingIn(item: Item): Dream | undefined {
  const { text, picture }: Partial<Dream> =
    item.kind === "question" ? item.answer
    : item.kind === "phrase" ? item.parts[0].thing
    // Nobody has recorded the longest words yet, and pressing a dream says it.
    : "word" in item && item.skill !== "read-compound" ? item.word
    : {};
  // Names have a capital.
  return text && picture && /^[a-z]/.test(text) && !NOT_THINGS.has(text) ? { text, picture } : undefined;
}

/** The last thing they read or spelled right, or else heard right. If she dreamed about it this week, an earlier one. */
export function dreamOf(log: LogEntry[], lately: string[] = []): Dream | undefined {
  const things = log.filter((e) => e.thing);
  const inOrder = [
    ...things.filter((e) => !e.ok),
    ...things.filter((e) => e.ok && HEARD.includes(e.skill)),
    ...things.filter((e) => e.ok && !HEARD.includes(e.skill)),
  ].map((e) => e.thing!);
  const fresh = inOrder.filter((d) => !lately.includes(d.text));
  return (fresh.length ? fresh : inOrder).at(-1);
}

/** The dream a note tells about. */
export const dreamIn = (note: ParentNote | null | undefined): Dream | undefined => note?.points.find((p) => p.dream)?.dream;
