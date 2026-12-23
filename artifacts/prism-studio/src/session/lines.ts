// Everything the buddy says to the child, and the note the grown-up gets.
// Child lines are written for the ear: one short idea each, and never the answer.

import type { Finding, Item, LogEntry, SkillId } from "./engine.ts";

const upper = (word: string) => word[0].toUpperCase() + word.slice(1);

export function askLine(item: Item): string {
  switch (item.kind) {
    case "count": return "How many can you see?";
    case "add":
      return item.skill === "add-cover"
        ? `${item.a} are hiding under the cup. ${item.b} more came to play. How many altogether?`
        : `${item.a} and ${item.b}. How many altogether?`;
    case "sounds": return `${upper(item.word.text)}. Say it slowly. Light one dot for each sound you hear.`;
    case "letter": return `${upper(item.word.text)}. Which letter does ${item.word.text} start with?`;
    case "read": return "Read this word. Which picture is it?";
    case "write": return `Let's write the first letter of ${item.form.word}. Start at the big dot.`;
  }
}

/** First wrong try: point at the thinking, not at the answer. */
export function hintLine(finding: Finding, item: Item): string {
  switch (finding) {
    case "double-count": return "I think one got counted twice. Touch each one just once.";
    case "skipped-one": return "One is still waiting to be counted. Can you find it?";
    case "one-group": return "That's one group. Now put both groups together.";
    case "only-visible": return "You counted the ones we can see. Don't forget the ones under the cup!";
    case "recount-start":
      return item.kind === "add" ? `${item.a} are already counted. What number comes after ${item.a}?` : "Nearly. What number comes next?";
    case "off-by-one": return "Ooh, close. Touch each one and count again.";
    case "guess": return "Let's find out for sure. Touch each one and count.";
    case "whole-word": return item.kind === "sounds" ? `Stretch it out, like a snail. ${upper(item.word.text)}.` : "Listen again.";
    case "two-chunks": return "You found the start! The rest has more sounds hiding in it.";
    case "missed-sound": return "So close. One more sound is hiding.";
    case "extra-sound": return "That's a few too many. Listen for the sounds, not the letters.";
    case "hears-end": return item.kind === "letter" ? `That's how it ends. How does ${item.word.text} start?` : "Listen to the start.";
    case "mirror": return "Those two look like twins! Look which way it's facing.";
    case "letter-mixup": return item.kind === "letter" ? `Listen to the very start. ${upper(item.word.text)}.` : "Listen again.";
    case "first-letter-only": return "Good start! That one begins the same. Now read all the way to the end.";
    case "end-only": return "The end matches! Now look at the first letter.";
    case "picture-guess": return "Touch each letter and say its sound. Then squish them together.";
    case "starts-low": return "Start at the big dot this time.";
    case "lost-path": return "Slide slowly, and keep your finger on the dots.";
    case "backwards": return "Let's go the other way. Follow the dots from the big one.";
    default: return "Have another go.";
  }
}

export function togetherLine(item: Item): string {
  switch (item.kind) {
    case "count": return "Let's count together. Then you tell me how many.";
    case "add":
      return item.skill === "add-cover" ? "Let's peek and count together. Then you tell me." : "Let's count them together. Then you tell me.";
    case "sounds": return "Watch the dots. Then you do it.";
    case "letter": return "Let's listen together. Then you choose.";
    case "read": return "Let's sound it out together. Then you choose.";
    case "write": return "Watch me first. Then you try.";
  }
}

export const PRAISE: Partial<Record<Finding, string[]>> = {
  "count-on": ["You kept one number in your head! That's a clever trick.", "You didn't even need to start from one!"],
  "count-all": ["You counted every single one.", "Careful counting!"],
  "knew-it": ["You just knew it!", "Quick thinking!"],
  "in-head": ["You worked that out in your head!"],
  "heard-all": ["You heard every sound!", "Good listening!"],
  "read-it": ["You read that all by yourself!", "You read it!"],
  "wrote-it": ["That's a lovely letter.", "You wrote it!"],
};
export const AFTER_HELP = ["You stuck with it. That's how brains grow.", "You fixed it yourself!"];

export const line = {
  hello: (child: string) => `Hi ${child}! Ready to play?`,
  helloAgain: (child: string) => `You came back, ${child}! I saved something for you.`,
  comeback: "Remember this one from last time? It's a bit different today.",
  sameAgain: "Let's try one more like that.",
  showMe: "Ooh, how did you know? Show me. Touch each one as you count.",
  wasSure: "You really did know it!",
  bye: (child: string) => `Great thinking, ${child}! See you tomorrow!`,
  letGo: "That was a tricky one. We'll try it again another day.",
};

// ---------------------------------------------------------------------------
// The grown-up's note
// ---------------------------------------------------------------------------

const SKILL_NAMES: Record<SkillId, string> = {
  count: "counting up to 10",
  "add-see": "adding two groups",
  "add-cover": "adding on from a number",
  "sounds-2": "hearing the sounds in short words",
  "sounds-3": "hearing three sounds in a word",
  "first-letter": "matching first sounds to letters",
  "read-word": "reading three-letter words",
  "write-letter": "writing letters",
};

const STICKY: Partial<Record<Finding, { saw: string; tryThis: string }>> = {
  "double-count": {
    saw: "sometimes counts the same thing twice",
    tryThis: "Count spoons into a drawer. Moving each one makes it hard to count twice.",
  },
  "skipped-one": {
    saw: "sometimes misses one when counting a scattered group",
    tryThis: "Scatter six coins and count them by sliding each one to the side.",
  },
  "one-group": {
    saw: "gives the size of one group instead of both together",
    tryThis: "Put 3 grapes on one plate and 2 on another. Tip them together, then ask how many.",
  },
  "only-visible": {
    saw: "counts only what's in view and forgets the hidden group",
    tryThis: "Hide 4 grapes under a cup, put 2 beside it and ask how many altogether.",
  },
  "recount-start": {
    saw: "adds on, but says the starting number again, so the answer comes out one too small",
    tryThis: "On the stairs, say “We're on 5” and climb two more: “6, 7”.",
  },
  "off-by-one": { saw: "lands close when adding, usually one away", tryThis: "Set the table together and count the plates out loud." },
  guess: {
    saw: "tends to guess quickly before counting",
    tryThis: "Ask “How do you know?” after a right answer too, not only a wrong one.",
  },
  "whole-word": {
    saw: "hears a word as one piece rather than separate sounds",
    tryThis: "Say “Pass me the c-u-p” with a gap between the sounds, and see if it gets passed.",
  },
  "two-chunks": {
    saw: "hears the first sound, but the rest of the word as one lump, like m-ap",
    tryThis: "Say “map” slowly together and clap once for each sound: m, a, p.",
  },
  "missed-sound": { saw: "misses a sound in the middle of longer words", tryThis: "Say “frog” slowly together and hold up a finger for each sound." },
  "extra-sound": {
    saw: "counts more sounds than a word has, sometimes one for each letter",
    tryThis: "Say “fish” together. It has four letters but three sounds: f, i, sh.",
  },
  "hears-end": { saw: "notices the last sound of a word more than the first", tryThis: "Play I Spy with first sounds: “something starting with sss”." },
  mirror: {
    saw: "mixes up letters that mirror each other, like b and d, which is very common at this age",
    tryThis: "Draw a big b in the air together: down first, then the round part.",
  },
  "letter-mixup": { saw: "is still linking some letters to their sounds", tryThis: "Pick one letter and spot it together on signs tomorrow." },
  "first-letter-only": {
    saw: "reads the first letter, then guesses the rest",
    tryThis: "Write “cat” and “cup” and ask which one says “cat”. Point at each letter as you read.",
  },
  "end-only": { saw: "matches the end of a word but skips its first letter", tryThis: "Write “hat”, then change the h to a c. What does it say now?" },
  "picture-guess": { saw: "picks a picture before sounding out the word", tryThis: "Cover the picture in a book, read the word together, then look." },
  "starts-low": { saw: "starts some letters from the bottom", tryThis: "Write letters with a finger in flour or sand, always from the top." },
  "lost-path": { saw: "loses the path partway through a letter", tryThis: "Trace one big letter together on paper, slowly, without lifting the finger." },
  backwards: { saw: "draws some letter strokes in the opposite direction", tryThis: "Trace one big letter on paper together, with your finger leading." },
};

const NEXT_STEP: Record<SkillId, string> = {
  count: "Count something real together tomorrow: stairs, socks or grapes.",
  "add-see": "At snack time, ask “You have 3 and I have 2. How many altogether?”",
  "add-cover": "Hide 5 grapes under a cup, add 2 beside it and ask how many altogether.",
  "sounds-2": "Say “bee” slowly together. Can you both hear two sounds?",
  "sounds-3": "Pick a word at dinner and count its sounds on your fingers.",
  "first-letter": "Play I Spy with first sounds, not letter names.",
  "read-word": "Write “dog” or “sun” on a sticky note and let them read it to you.",
  "write-letter": "Ask them to write the first letter of their name for you.",
};

export interface ParentNote {
  headline: string;
  points: { label: string; text: string }[];
}

export function parentNote(input: {
  child: string;
  minutes: number;
  log: LogEntry[];
  /** Skills that became solid tonight. */
  gained: SkillId[];
  /** How they added before tonight: on from a number, all from one, or not seen yet. */
  addedBefore: "on" | "all" | null;
}): ParentNote {
  const { child, minutes, log, gained, addedBefore } = input;
  const points: ParentNote["points"] = [];

  const wonBack = log.find((e) => e.comeback && e.ok);
  const countsOn = log.some((e) => e.ok && e.finding === "count-on");
  let good: string;
  if (countsOn && addedBefore === "all") {
    good = "Started adding on from a number instead of counting everything from one. That's a big step.";
  } else if (countsOn && addedBefore === null) {
    good = "Already adds on from a number instead of counting everything from one.";
  } else if (gained.length) {
    good = `Got the hang of ${SKILL_NAMES[gained[gained.length - 1]]}. Dotbit will check it again tomorrow to see if it stuck.`;
  } else if (wonBack) {
    good = `Came back to ${SKILL_NAMES[wonBack.skill]} and got it without help.`;
  } else {
    const best = log.filter((e) => e.ok).at(-1);
    good = best ? `Worked well on ${SKILL_NAMES[best.skill]}.` : "Kept going even though tonight was hard.";
  }
  points.push({ label: "Going well", text: good });

  const counts = new Map<Finding, number>();
  for (const e of log) if (!e.ok && STICKY[e.finding]) counts.set(e.finding, (counts.get(e.finding) ?? 0) + 1);
  const top = [...counts.entries()].sort((x, y) => y[1] - x[1])[0]?.[0];
  if (top) {
    points.push({ label: "Still tricky", text: `${child} ${STICKY[top]!.saw}.` });
    points.push({ label: "Try this tomorrow", text: STICKY[top]!.tryThis });
  } else {
    const last = log.at(-1)?.skill ?? "count";
    points.push({ label: "Try this tomorrow", text: NEXT_STEP[last] });
  }

  const time = minutes <= 1 ? "1 minute" : `${minutes} minutes`;
  return { headline: `${child} played for ${time} and tried ${log.length} puzzles.`, points };
}

export function noteAsText(note: ParentNote): string {
  return [note.headline, ...note.points.map((p) => `${p.label}: ${p.text}`)].join("\n");
}
