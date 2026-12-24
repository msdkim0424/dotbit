// How a spoken line maps to recorded clips. Shared by the app (voice.ts) and the clip generator (tools/voice),
// so both always agree on which pieces exist.
//
// A line is played from one clip of the whole line when there is one. Failing that, a line can be played from
// one clip per sentence. A list sentence ("dig, sun, or cat?") can be played one option at a time, from the
// plain word clips and an "or cat?" clip, which is how the matching question works: its options change every
// time, and recording every combination would take tens of thousands of clips. "dog, dig." (the buddy showing
// two words that start alike) is played the same way, from the stretched-out word clips.

export type Speed = "normal" | "slow";

/** The screens ask for a slow rate only when a word is stretched out for sounding out. */
export const speedOf = (rate: number): Speed => (rate < 0.7 ? "slow" : "normal");

/** The manifest key of one clip. */
export const clipKey = (text: string, speed: Speed): string => `${speed}|${text}`;

/** A line's sentences: "Ten. How many?" → ["Ten.", "How many?"]. */
export function sentencesOf(text: string): string[] {
  return text.split(/(?<=[.?!])\s+/).map((s) => s.trim()).filter(Boolean);
}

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

/** The manifest key of a single speech sound, e.g. "sound|sh". */
export const soundKey = (sound: string): string => `sound|${sound}`;
