// How a spoken line maps to recorded clips. Shared by the app (voice.ts) and the recording tool (tools/voice),
// so both always agree on which pieces exist.
//
// A line is played from one clip of the whole line when there is one. Failing that, a line can be played from
// one clip per sentence. A list sentence ("dig, sun, or cat?") can be played one option at a time, from the
// plain word clips and an "or cat?" clip, which is how the matching question works: its options change every
// time, and recording every combination would take tens of thousands of clips. "dog, dig." (the buddy showing
// two words that start alike) is played the same way, from the stretched-out word clips.

import { sentencesOf } from "../lib/sentences.ts";

export type Speed = "normal" | "slow";

/** The screens ask for a slow rate only when a word is stretched out for sounding out. */
export const speedOf = (rate: number): Speed => (rate < 0.7 ? "slow" : "normal");

/** The name of one clip in clips.json. */
export const clipKey = (text: string, speed: Speed): string => `${speed}|${text}`;

export { sentencesOf };

/**
 * A sentence that is only a list of words, played one word at a time:
 * "dig, sun, or cat?" → ["dig", "sun", "or cat?"], and "dog, dig." → ["dog", "dig"]. Anything else → null.
 */
export function listItemsOf(sentence: string): string[] | null {
  const word = /^[a-zA-Z-]+$/;
  const withOr = /^([^,]+(?:, [^,]+)*), (or [^,]+[?.])$/.exec(sentence);
  if (withOr) {
    const items = withOr[1].split(", ");
    return items.every((x) => word.test(x)) ? [...items, withOr[2]] : null;
  }
  const pair = /^([a-z-]+), ([a-z-]+)\.$/.exec(sentence);
  return pair ? [pair[1], pair[2]] : null;
}

/**
 * The clips that say a line, best first: the whole line; else the longest runs of sentences that have a clip
 * ("Cat!" then "You stuck with it. That's how brains grow."), with a list sentence split into its words.
 * Returns null when some piece has no clip, and then the device voice says the whole line, so one line is
 * never said in two voices.
 */
export function planClips(text: string, speed: Speed, has: (key: string) => boolean): string[] | null {
  const whole = clipKey(text, speed);
  if (has(whole)) return [whole];
  const sentences = sentencesOf(text);
  const plan: string[] = [];
  for (let i = 0; i < sentences.length; ) {
    let took = 0;
    for (let j = sentences.length; j > i; j--) {
      const key = clipKey(sentences.slice(i, j).join(" "), speed);
      if (has(key)) {
        plan.push(key);
        took = j - i;
        break;
      }
    }
    if (!took) {
      const items = listItemsOf(sentences[i]);
      if (!items) return null;
      for (const item of items) {
        const k = clipKey(item, speed);
        if (!has(k)) return null;
        plan.push(k);
      }
      took = 1;
    }
    i += took;
  }
  return plan.length ? plan : null;
}

/** The name of a single speech sound in clips.json, e.g. "sound|sh". */
export const soundKey = (sound: string): string => `sound|${sound}`;

// The app gets the list as clips.txt: 15 characters for a clip instead of its whole sentence, a quarter of clips.json. A phone
// needs it before Nora's first line. The first 7 tell which clip it is, and the other 8 are the name of its file.
const DIGITS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const digits = (n: number, length: number) => Array.from({ length }, (_, i) => DIGITS[Math.floor(n / 64 ** i) % 64]).join("");
const numberOf = (text: string) => [...text].reduce((n, c, i) => n + DIGITS.indexOf(c) * 64 ** i, 0);

/** 42 bits of cyrb53. A line that isn't recorded has a chance of 1 in 500 million to be taken for one that is. */
function mark(key: string): string {
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  for (let i = 0; i < key.length; i++) {
    a = Math.imul(a ^ key.charCodeAt(i), 2654435761);
    b = Math.imul(b ^ key.charCodeAt(i), 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return digits((b & 1023) * 2 ** 32 + (a >>> 0), 7);
}

export function packClips(clips: Record<string, string>): string {
  const packed = Object.entries(clips).map(([key, file]) => [mark(key), digits(parseInt(file, 16), 8)]);
  if (new Set(packed.map(([m]) => m)).size < packed.length) throw new Error("Two clips look the same in clips.txt");
  return packed.flat().join("");
}

/** The file of a clip, by its name in clips.json. */
export function unpackClips(text: string): (key: string) => string | undefined {
  const files = new Map((text.match(/.{15}/g) ?? []).map((clip) => [clip.slice(0, 7), clip.slice(7)]));
  return (key) => {
    const file = files.get(mark(key));
    return file && `${numberOf(file).toString(16).padStart(12, "0")}.mp3`;
  };
}
