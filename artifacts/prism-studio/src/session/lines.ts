// Everything the buddy says to the child, and the note the grown-up gets.
// Child lines are written for the ear: one short idea each, and never the answer.

import type { Finding, Item, LogEntry, SkillId } from "./engine.ts";

const upper = (word: string) => word[0].toUpperCase() + word.slice(1);
const listOf = (words: string[]) => `${words.slice(0, -1).join(", ")}, or ${words[words.length - 1]}`;

export function askLine(item: Item): string {
  switch (item.kind) {
    case "count": return "How many can you see?";
    case "add":
      return item.skill === "add-cover"
        ? `${item.a} are hiding under the cup. ${item.b} more came to play. How many altogether?`
        : `${item.a} and ${item.b}. How many altogether?`;
    case "flash": return "Quick look! How many dots?";
    case "compare":
      if (item.numerals) return item.ask === "more" ? "Which number is bigger?" : "Which number is smaller?";
      return item.ask === "more" ? "Which side has more?" : "Which side has fewer?";
    case "step": {
      const more = item.skill === "one-more";
      if (item.show === "number") return `What is one ${more ? "more" : "less"} than ${item.n}?`;
      if (item.show === "cup") {
        return more
          ? `${item.n} are under the cup. One more comes along. How many altogether?`
          : `${item.n} are under the cup. One sneaks out. How many are still in the cup?`;
      }
      return more ? `Here are ${item.n}. One more is coming. How many now?` : `Here are ${item.n}. One is leaving. How many now?`;
    }
    case "teen": return "How many altogether?";
    case "take":
      return item.skill === "take-cover"
        ? `${item.n} were in the cup. ${item.k} hopped out. How many are still in the cup?`
        : `There were ${item.n}. ${item.k} went away. How many are left?`;
    case "bond": return `How many more to make ${item.whole}?`;
    case "make-ten": return `${item.a} and ${item.b}. How many altogether?`;
    case "sounds": return `${upper(item.word.text)}. Say it slowly. Light one dot for each sound you hear.`;
    case "match":
      return `Which one ${item.skill === "first-sound" ? "starts" : "ends"} like ${item.word.text}? ${listOf(item.options.map((o) => o.text))}?`;
    case "letter":
      return item.skill === "digraph"
        ? `${upper(item.word.text)}. Which letters does ${item.word.text} start with?`
        : `${upper(item.word.text)}. Which letter does ${item.word.text} start with?`;
    case "read": return "Read this word. Which picture is it?";
    case "sight": return `Find the word ${item.word.text}. As in: ${item.word.phrase}.`;
    case "write":
      return item.skill === "write-number"
        ? `Let's write the number ${item.form.word}. Start at the big dot.`
        : `Let's write the first letter of ${item.form.word}. Start at the big dot.`;
    // Grade 1-2 writing. The word to spell is never in the line: the bubble shows it, and the screen says it.
    case "capital": return "Let's write a capital letter. Start at the big dot.";
    case "sound-letter": return "Listen to the sound. Which letter makes it? Then write it.";
    case "spell":
      if (item.lookMs > 0) return "Look at the word. Then I'll cover it, and you write it.";
      return item.boxes ? "Spell the word. Put one sound in each box." : "Spell the word. Then tap the tick.";
    case "pick-spelling": return "Which one is spelled right?";
    case "build-sentence": return "Make a sentence. Start with a capital letter, and end with a full stop.";
    case "fix-sentence": return "Something in this sentence needs fixing. Tap it.";
    case "cloze": return "Which word fits in the gap?";
  }
}

/** First wrong try: point at the thinking, not at the answer. */
export function hintLine(finding: Finding, item: Item): string {
  switch (finding) {
    case "double-count": return "I think one got counted twice. Touch each one just once.";
    case "skipped-one": return "One is still waiting to be counted. Can you find it?";
    case "one-group":
      return item.kind === "teen" ? "That's only the ones after the ten. Don't forget the full ten." : "That's one group. Now put both groups together.";
    case "only-visible": return "You counted the ones we can see. Don't forget the ones under the cup!";
    case "recount-start":
      return item.kind === "add" ? `${item.a} are already counted. What number comes after ${item.a}?` : "Nearly. What number comes next?";
    case "off-by-one":
      if (item.kind === "flash") return "Ooh, close. Have another look.";
      if (item.kind === "bond") return "Ooh, close. Touch each empty space as you count.";
      return item.kind === "step" && item.show === "number" ? "Ooh, close. Count on from the number." : "Ooh, close. Touch each one and count again.";
    case "guess":
      if (item.kind === "flash") return "Have another look. Then tell me.";
      if (item.kind === "compare") return "Let's look carefully. Match them up, one and one.";
      if (item.kind === "sight") return "Look at each letter. Which one is the word?";
      if (item.kind === "make-ten" || item.kind === "bond") return "Let's find out for sure. Fill the empty spaces first.";
      return "Let's find out for sure. Touch each one and count.";
    case "no-change":
      return item.kind === "take" ? "That's how many there were at the start. Some went away." : "That's the number we started with. Something changed!";
    case "wrong-way":
      if (item.kind === "take") return "Some went away, so now there are fewer, not more.";
      return item.skill === "one-more" ? "One more makes it bigger. Count up." : "One less makes it smaller. Count down.";
    case "counted-gone": return "Those are the ones that left. How many stayed?";
    case "count-back-start":
      return item.kind === "take" ? `Don't count ${item.n} itself. Say the next number down for each one that left.` : "Nearly. Count back one more time.";
    case "looks-bigger": return "That side takes up more room. Does it really have more? Match them up.";
    case "more-for-fewer": return "Fewer means not as many. Look again.";
    case "gave-part": return "That's how many are in already. How many empty spaces are left?";
    case "gave-whole": return item.kind === "bond" ? `${item.whole} is when it's full. How many more do we need?` : "Have another go.";
    case "stopped-at-ten": return "That's one full ten. Now count on the others too.";
    case "hears-start": return item.kind === "match" ? `Those start the same. Listen to the very end of ${item.word.text}.` : "Listen to the end.";
    case "sound-mixup":
      if (item.kind === "match") return `Say ${item.word.text} slowly. Listen to the ${item.skill === "first-sound" ? "very start" : "very end"}.`;
      return item.kind === "letter" ? `Listen to the very start. ${upper(item.word.text)}.` : "Listen again.";
    case "half-digraph": return "That letter is part of it. Here, two letters work together to make one sound.";
    case "word-flip": return "Those have the same letters in a different order. Look at the first letter.";
    case "whole-word": return item.kind === "sounds" ? `Stretch it out, like a snail. ${upper(item.word.text)}.` : "Listen again.";
    case "two-chunks": return "You found the start! The rest has more sounds hiding in it.";
    case "missed-sound": return item.kind === "read" ? "So close. Look again at every letter." : "So close. One more sound is hiding.";
    case "extra-sound": return "That's a few too many. Listen for the sounds, not the letters.";
    case "hears-end":
      if (item.kind === "match") return `Those end the same. Listen to the very start of ${item.word.text}.`;
      return item.kind === "letter" ? `That's how it ends. How does ${item.word.text} start?` : "Listen to the start.";
    case "mirror": return "Those two look like twins! Look which way it's facing.";
    case "letter-mixup": return item.kind === "letter" ? `Listen to the very start. ${upper(item.word.text)}.` : "Listen again.";
    case "first-letter-only": return "Good start! That one begins the same. Now read all the way to the end.";
    case "end-only": return "The end matches! Now look at the first letter.";
    case "picture-guess": return "Touch each letter and say its sound. Then squish them together.";
    case "starts-low": return "Start at the big dot this time.";
    case "lost-path": return "Slide slowly, and keep your finger on the dots.";
    case "backwards": return "Let's go the other way. Follow the dots from the big one.";
    // Grade 1-2 writing
    case "letter-reversal": return "Those two look like twins! Look which way it's facing.";
    case "phonetic-but-wrong": return "That sounds right! But this word is spelled a different way.";
    case "wrong-vowel": return "Listen to the middle sound again. Which letters make it?";
    case "letter-order": return "All the right letters! Check the order they go in.";
    case "wrong-letter":
      return item.kind === "sound-letter" ? "Listen again. Which letter makes that sound?" : "Say it slowly. Does each sound have its letter?";
    case "no-capital":
      return item.kind === "fix-sentence" && item.slip === "name"
        ? "Names start with a capital letter too. Look again."
        : "A sentence starts with a capital letter. Look again.";
    case "no-full-stop": return "A sentence ends with a full stop. Look again.";
    case "small-i": return "When I is a word on its own, it is always a capital.";
    case "word-order": return "Read it out loud. Does it make sense?";
    case "meaning-miss": return "Read it with that word. Does it make sense?";
    case "grammar-slip": return "Read it out loud. Does it sound right?";
    case "sound-alike": return "Those sound the same, but they mean different things. Which one fits?";
    default: return "Have another go.";
  }
}

export function togetherLine(item: Item): string {
  switch (item.kind) {
    case "count": return "Let's count together. Then you tell me how many.";
    case "add":
      return item.skill === "add-cover" ? "Let's peek and count together. Then you tell me." : "Let's count them together. Then you tell me.";
    case "flash": return "Let's look together and count them. Then you tell me.";
    case "compare": return item.numerals ? "Let's count up together and see which comes later." : "Let's match them up, one and one. Then you choose.";
    case "step": return item.skill === "one-more" ? "Let's count up together. Then you tell me." : "Let's count down together. Then you tell me.";
    case "teen": return "The full frame is ten. Let's count on from ten together.";
    case "take": return item.skill === "take-cover" ? "Let's count back together. Then you tell me." : "Let's count the ones that stayed. Then you tell me.";
    case "bond": return "Let's fill the empty spaces together. Then you tell me.";
    case "make-ten": return "Let's fill the ten first, then count on.";
    case "sounds": return "Watch the dots. Then you do it.";
    case "match":
    case "letter": return "Let's listen together. Then you choose.";
    case "read": return "Let's sound it out together. Then you choose.";
    case "sight": return "Let's look at the letters together. Then you choose.";
    case "write": return "Watch me first. Then you try.";
    // Grade 1-2 writing
    case "capital": return "Watch me first. Then you try.";
    case "sound-letter": return "Let's listen together. Then you choose.";
    case "spell": return item.lookMs > 0 ? "Let's look at it together, letter by letter." : "Let's say each sound and spell it together.";
    case "pick-spelling": return "Let's look at the letters together. Then you choose.";
    case "build-sentence": return "Watch me build it. Then you try.";
    case "fix-sentence":
    case "cloze": return "Let's read it together. Then you choose.";
  }
}

export const PRAISE: Partial<Record<Finding, string[]>> = {
  "count-on": ["You kept one number in your head! That's a clever trick.", "You didn't even need to start from one!"],
  "count-all": ["You counted every single one.", "Careful counting!"],
  "knew-it": ["You just knew it!", "Quick thinking!"],
  "in-head": ["You worked that out in your head!"],
  "heard-all": ["You heard every sound!", "Good listening!"],
  "read-it": ["You read that all by yourself!", "You read it!"],
  "wrote-it": ["That's lovely writing.", "You wrote it!"],
  "saw-it": ["You saw it in a flash!", "Sharp eyes!"],
  "used-ten": ["You used the ten! That's a clever shortcut.", "Ten and some more. Smart thinking!"],
  // Grade 1-2 writing
  "spelled-it": ["You spelled it!", "Great spelling."],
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
  subitize: "seeing small amounts at a glance, without counting",
  compare: "telling which group has more",
  "one-more": "finding one more",
  "one-less": "finding one less",
  "add-see": "adding two groups",
  "count-20": "counting from 11 to 20",
  "add-cover": "adding on from a number",
  "take-see": "taking away",
  "bonds-5": "pairs of numbers that make 5",
  "take-cover": "taking away by counting back",
  "bonds-10": "pairs of numbers that make 10",
  "make-ten": "adding past 10 by making a ten first",
  "sounds-2": "hearing the sounds in short words",
  "first-sound": "hearing the first sound in a word",
  "first-letter": "matching first sounds to letters",
  "sounds-3": "hearing three sounds in a word",
  "last-sound": "hearing the last sound in a word",
  "read-word": "reading three-letter words",
  "sight-words": "reading common little words like “the” and “was”",
  digraph: "the letter pairs sh, ch and th",
  "read-digraph": "reading words with sh, ch, th and ck",
  "read-blend": "reading words like “frog” and “tent”",
  "write-letter": "writing letters",
  "write-letter-2": "writing the trickier letters",
  "write-number": "writing numbers",
  // Grade 1-2 writing
  "write-capital": "writing capital letters",
  "write-sound": "writing the letter for a sound",
  "spell-cvc": "spelling short words like “cat”",
  "sentence-build": "putting words in order to make a sentence",
  "spell-digraph": "spelling words with sh, ch and ck, and words like “frog”",
  "sentence-fix": "spotting missing capitals and full stops",
  "spell-tricky": "spelling tricky words like “said” and “was”",
  "look-cover-write": "remembering how a word looks and writing it",
  "spell-long": "spelling long vowel sounds, like in “kite” and “goat”",
  "missing-word": "choosing the word that fits a sentence",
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
  "no-change": {
    saw: "sometimes gives the starting number after one is added or taken away",
    tryThis: "Put out 4 grapes, add one, and ask “Same, more, or fewer now?”",
  },
  "wrong-way": {
    saw: "sometimes counts up when something is taken away, or down when one is added",
    tryThis: "Act it out with toys: one joins the group, then one leaves the group.",
  },
  "counted-gone": {
    saw: "counts the ones that went away instead of the ones that are left",
    tryThis: "Line up 6 toys, put 2 to bed in a box, and ask how many are still up.",
  },
  "count-back-start": {
    saw: "counts back but says the starting number again, so the answer comes out one too big",
    tryThis: "Stand on step 7 and walk down two, saying “6, 5” as you go.",
  },
  "looks-bigger": {
    saw: "thinks a spread-out group has more because it takes up more room, which is very common at this age",
    tryThis: "Make two rows of coins, one spread out wide. Match them up one to one to see which really has more.",
  },
  "more-for-fewer": { saw: "mixes up “fewer” and “more”", tryThis: "At snack time ask “Who has fewer?” and then “Who has more?”" },
  "gave-part": {
    saw: "gives the part already there instead of how many more are needed",
    tryThis: "Hold up 3 fingers and ask “How many more to make 5?” Then unfold the rest together.",
  },
  "gave-whole": {
    saw: "says the total instead of how many more are needed",
    tryThis: "Put out 5 cups and 3 spoons. How many more spoons so every cup has one?",
  },
  "stopped-at-ten": { saw: "stops at ten and forgets the ones after it", tryThis: "Count 15 things in two rows: a row of ten, then the rest." },
  "hears-start": { saw: "listens to the start of a word when asked about the end", tryThis: "Say “dog” and “bug” and ask if they end the same." },
  "sound-mixup": {
    saw: "is still learning to pick out one sound in a word",
    tryThis: "Say a word slowly, like “mmmoon”, and ask what sound comes first.",
  },
  "half-digraph": {
    saw: "reads sh, ch and th as one letter, like s for ship",
    tryThis: "Write “sh” big on paper and say “shhh” together while pointing at both letters.",
  },
  "word-flip": {
    saw: "mixes up words made of the same letters, like “was” and “saw”",
    tryThis: "Write “was” and “saw” on two cards. Point at the first letter of each as you read them.",
  },
  // Grade 1-2 writing
  "letter-reversal": {
    saw: "sometimes writes a letter turned the wrong way, like b for d, which is very common at this age",
    tryThis: "Write a big b together and say “bat, then ball”: the straight line first, then the round part.",
  },
  "phonetic-but-wrong": {
    saw: "spells words the way they sound, like “kat” for cat. That's good listening; the usual spelling comes next",
    tryThis: "Write a word both ways, “kat” and “cat”, and ask which one looks right. Then find it in a book.",
  },
  "wrong-vowel": {
    saw: "gets the outside letters of a word right but mixes up the vowel in the middle",
    tryThis: "Say a word slowly and stretch the middle sound, c-aaa-t. Which letter makes that sound?",
  },
  "letter-order": {
    saw: "has the right letters in a word but sometimes in the wrong order",
    tryThis: "Spell a word with fridge magnets, then touch each letter left to right and say its sound.",
  },
  "wrong-letter": {
    saw: "is still matching some sounds to their letters when spelling",
    tryThis: "Pick one word from tonight and write it together, saying each sound as you write its letter.",
  },
  "no-capital": {
    saw: "sometimes forgets the capital letter at the start of a sentence or a name",
    tryThis: "When you write a card or a list together, check that each sentence and each name starts with a capital.",
  },
  "no-full-stop": {
    saw: "sometimes forgets the full stop at the end of a sentence",
    tryThis: "Read a short sentence aloud and pause at the full stop. Ask them to point to where you stopped.",
  },
  "small-i": {
    saw: "writes “i” as a small letter when it means me",
    tryThis: "Write “Mum and I” together. When I is a word on its own, it is always a capital.",
  },
  "word-order": {
    saw: "sometimes puts the words of a sentence in an order that doesn't make sense",
    tryThis: "Say a sentence with two words swapped, like “The ran dog”, and see if they can fix it.",
  },
  "meaning-miss": {
    saw: "sometimes picks a word that doesn't make sense in the sentence",
    tryThis: "Read a sentence with a silly word in it, like “I eat soup with a sock”, and fix it together.",
  },
  "grammar-slip": {
    saw: "sometimes picks the wrong form of a word, like “the dogs is big”",
    tryThis: "Say “one dog is, two dogs are” together, then make up more pairs.",
  },
  "sound-alike": {
    saw: "mixes up words that sound the same, like “to” and “two”",
    tryThis: "Write “two” beside the number 2 and “to” beside an arrow, then say a sentence with each.",
  },
};

const NEXT_STEP: Record<SkillId, string> = {
  count: "Count something real together tomorrow: stairs, socks or grapes.",
  subitize: "Roll a die and call out the number before anyone counts the dots.",
  compare: "Put two piles of grapes side by side. Which has more? Match them up to check.",
  "one-more": "On the stairs, ask “We're on 4. What's one more?” and step up to check.",
  "one-less": "At snack time, eat one and ask “How many now?”",
  "add-see": "At snack time, ask “You have 3 and I have 2. How many altogether?”",
  "count-20": "Count 15 coins into two rows: a row of ten, then the rest.",
  "add-cover": "Hide 5 grapes under a cup, add 2 beside it and ask how many altogether.",
  "take-see": "Line up 6 toys. Two go to bed. How many are still up?",
  "bonds-5": "Hold up 5 fingers, fold some down and ask how many are folded.",
  "take-cover": "Hide 7 coins under a cup, slide 2 out and ask how many are still hiding.",
  "bonds-10": "Hold up 7 fingers. How many more to make 10?",
  "make-ten": "With 8 grapes on a plate and 5 more beside it, move 2 over to make 10. Then count on.",
  "sounds-2": "Say “bee” slowly together. Can you both hear two sounds?",
  "first-sound": "Play I Spy with first sounds: “I spy something that starts with mmm.”",
  "first-letter": "Play I Spy with first sounds, not letter names.",
  "sounds-3": "Pick a word at dinner and count its sounds on your fingers.",
  "last-sound": "Say two words and ask if they end the same, like dog and bug.",
  "read-word": "Write “dog” or “sun” on a sticky note and let them read it to you.",
  "sight-words": "Look for “the” in a picture book together and count how many you find.",
  digraph: "Hunt for sh, ch and th on cereal boxes and signs.",
  "read-digraph": "Write “ship” and “shop” and read them together. What changed?",
  "read-blend": "Write “frog” on a sticky note and stick it on the fridge for them to read to you.",
  "write-letter": "Ask them to write the first letter of their name for you.",
  "write-letter-2": "Write a letter from their name in big chalk letters outside, starting from the top.",
  "write-number": "Ask them to write how old they are, starting from the top.",
  // Grade 1-2 writing
  "write-capital": "Ask them to write the first letter of their name as a capital, starting from the top.",
  "write-sound": "Say a sound, like “mmm”, and ask them to write its letter in sand or on a steamy window.",
  "spell-cvc": "Say a short word like “pig” and spell it together with fridge magnets, one sound at a time.",
  "sentence-build": "Write a short sentence on a strip of paper, cut the words apart, and put them back in order.",
  "spell-digraph": "Spell “ship” together with magnets. Keep the s and h side by side: together they make one sound.",
  "sentence-fix": "Write a sentence with a mistake on purpose, like “the dog ran”, and let them be the teacher.",
  "spell-tricky": "Pick one tricky word, like “said”, and hunt for it in a picture book together.",
  "look-cover-write": "Write a word, let them look, cover it with your hand, and have them write it from memory.",
  "spell-long": "Write “kit” and “kite” and read them both. The e at the end makes the i say its name.",
  "missing-word": "Read a sentence aloud and stop before the last word. Let them say a word that fits.",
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
