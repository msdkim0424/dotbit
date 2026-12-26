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
    // Grade 1-2 reading
    case "decode": return "Which word goes with the picture? Read them all.";
    case "phrase": return "Read the words. Which picture shows them?";
    case "question": return `${item.skill === "read-story" ? "Read the story." : "Read it."} ${item.question}`;
    case "rhyme": return "Which word rhymes with the word in the box?";
    case "fit": return "Which word fits in the gap?";
    case "order": return "Which one makes sense? Read them all.";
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
    default: return "Have another go.";
    // Grade 1-2 reading
    case "ng-nk-mixup": return read2(item, "Look at the very end. Is it n g, or n k?");
    case "ignored-silent-e": return read2(item, "Look at the end. That e makes the vowel say its name.");
    case "first-vowel-only": return read2(item, "Those vowels are a team. Look at both letters together.");
    case "vowel-mixup": return read2(item, "The other letters match. Look again at the vowel in the middle.");
    case "ignored-r": return read2(item, "Don't skip the r. It changes the sound of the vowel.");
    case "first-part-only": return read2(item, "That's only the first part. Read all the way to the end.");
    case "last-part-only": return read2(item, "That's only the last part. Start at the very beginning.");
    case "guessed-word": return read2(item, "Say each sound in every word. Then choose.");
    case "missed-s": return read2(item, "Look for a little s at the end. How many are there?");
    case "read-half": return read2(item, "You read one of the words. Now read every word.");
    case "near-rhyme": return read2(item, "The middle matches! Now listen to the very end too.");
    case "spelling-not-sound": return read2(item, "Those look alike. Say them out loud. Do they sound alike?");
    case "dropped-ending": return read2(item, "Read the words before the gap. Does the word need an ending?");
    case "wrong-ending": return read2(item, "Read the words before the gap again. Which ending fits?");
    case "swapped-roles": return read2(item, "Those are the right words. But could that really happen?");
    case "not-a-sentence": return read2(item, "Read it out loud. Does it sound like talking?");
    case "wrong-question":
      if (item.kind !== "question") return "Have another go.";
      return { who: "Read the question again. It asks who.", what: "Read the question again. It asks what.", where: "Read the question again. It asks where." }[item.ask];
    case "detail-mixup": return read2(item, "That's in the story, but read that part again.");
    case "not-in-text": return read2(item, "Is that in the words? Find the answer in what you read.");
  }
}

// Grade 1-2 reading
const READ2_KINDS = new Set<Item["kind"]>(["decode", "phrase", "question", "rhyme", "fit", "order"]);
/** New hints belong to the new reading screens; anywhere else they would make no sense. */
const read2 = (item: Item, said: string) => (READ2_KINDS.has(item.kind) ? said : "Have another go.");

/** What the new reading screens say themselves while showing how (kept here so the clip list can find them). */
export function read2ShowingLines(item: Item): string[] {
  switch (item.kind) {
    case "phrase": return item.text.split(" ");
    case "question": return [...item.lines, item.question];
    case "rhyme": return [item.word.text, ...item.options.map((o) => o.text)];
    case "fit": return item.options.map((o) => `${item.before} ${o} ${item.after}`);
    case "order": return [item.right, item.swapped, item.scrambled];
    default: return [];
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
    // Grade 1-2 reading
    case "decode": return "Let's sound it out together. Then you choose.";
    case "phrase":
    case "question":
    case "order": return "Let's read it together. Then you choose.";
    case "rhyme": return "Let's say them out loud together. Then you choose.";
    case "fit": return "Let's try each word in the gap together. Then you choose.";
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
  // Grade 1-2 reading
  "read-ng-nk": "reading words that end in ng, nk, ll or ss",
  "read-phrase": "reading short phrases",
  "read-magic-e": "reading words with a magic e, like “cake” and “kite”",
  "sight-words-2": "reading little words like “were” and “because”",
  "read-teams-1": "reading vowel teams like ee, ai and oa",
  "read-sentence": "reading a sentence and answering a question about it",
  "read-teams-2": "reading vowel teams like igh, oo, ou and oi",
  "read-r-vowels": "reading words with ar, or, er, ir and ur",
  "read-rhyme": "finding rhyming words",
  "read-suffix": "reading word endings like -s, -ing and -ed",
  "read-compound": "reading longer words in parts, like “cup-cake”",
  "read-order": "telling which sentence makes sense",
  "read-story": "reading a short story and answering a question",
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
  // Grade 1-2 reading
  "ng-nk-mixup": { saw: "mixes up ng and nk at the end of words, like “wing” and “wink”", tryThis: "Write “thing” and “think”. Read them together and hear the k at the end." },
  "ignored-silent-e": {
    saw: "reads the vowel short when a magic e changes it, so “kite” comes out as “kit”",
    tryThis: "Write “kit”, then add an e to make “kite”. Read both and hear the vowel change.",
  },
  "first-vowel-only": {
    saw: "reads only the first letter of a vowel team, so “goat” comes out as “got”",
    tryThis: "Write “oa”, “ee” and “ai” on cards. Two letters, one sound: say them together.",
  },
  "vowel-mixup": { saw: "gets the letters around the vowel right but the vowel itself wrong", tryThis: "Write “ship” and “sheep”. Read them together and listen to the middle." },
  "ignored-r": { saw: "skips the r after a vowel, so “cart” comes out as “cat”", tryThis: "Write “cat” and “cart”. Read both and hear how the r changes the a." },
  "first-part-only": { saw: "reads the first part of a long word and stops", tryThis: "Cover half of a long word like “cupcake”. Read “cup”, then uncover “cake”." },
  "last-part-only": { saw: "reads the end of a long word and misses the start", tryThis: "Point under a long word as you read it together, from the first letter." },
  "guessed-word": { saw: "sometimes picks a word before sounding it out", tryThis: "Read one word at a time together, saying every sound before choosing." },
  "missed-s": { saw: "misses the s that means more than one", tryThis: "Write “cat” and “cats”. Which means one, and which means more?" },
  "read-half": { saw: "reads one word of a phrase and guesses the rest", tryThis: "Point at each word as they read a short line in a book." },
  "near-rhyme": { saw: "hears the vowel but not the end when listening for rhymes", tryThis: "Play rhyme ping-pong: you say “cat”, they say a word that ends the same." },
  "spelling-not-sound": {
    saw: "judges rhymes by how words look, so “home” and “come” seem to rhyme",
    tryThis: "Say “home” and “come” out loud. Do they sound the same at the end?",
  },
  "dropped-ending": { saw: "skips the endings on words, like -s, -ing and -ed", tryThis: "Read “jump”, “jumps” and “jumped” together. Ask what each one tells you." },
  "wrong-ending": { saw: "reads word endings but picks one that doesn't fit the sentence", tryThis: "Say “Yesterday I...” and “Now I am...”, and finish them with the same word." },
  "swapped-roles": { saw: "reads the words but doesn't always check that the sentence makes sense", tryThis: "Read a silly sentence together, like “The cake ate the dog”. Ask what's wrong." },
  "not-a-sentence": { saw: "doesn't yet notice when words are in a jumbled order", tryThis: "Mix up the words of a short sentence on cards and put them in order together." },
  "wrong-question": { saw: "answers a different question than the one asked, such as who instead of where", tryThis: "After a story, ask “Who?”, “Where?” and “What?” questions and talk about how they differ." },
  "detail-mixup": { saw: "remembers the story but mixes up who did what", tryThis: "After a page in a book, ask who did one thing, then look back to check together." },
  "not-in-text": { saw: "answers from what seems likely instead of from the words", tryThis: "Ask a question about a page, then find the words that answer it together." },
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
  // Grade 1-2 reading
  "read-ng-nk": "Write “ring” and “pink” and read them together. Point at the last two letters.",
  "read-phrase": "Write “a cat and a dog” and let them draw what it says.",
  "read-magic-e": "Write “cap”, then add an e. What does it say now?",
  "sight-words-2": "Find “were” or “because” in a book together and read the sentence.",
  "read-teams-1": "Hunt for ee, ai and oa in a book together.",
  "read-sentence": "Write a short sentence, like “The dog is on the bed”, and ask a who or where question.",
  "read-teams-2": "Write “moon”, “light” and “coin” and read them together.",
  "read-r-vowels": "Write “car”, “fork” and “bird” and read them together.",
  "read-rhyme": "Take turns saying a word that rhymes with “cake”.",
  "read-suffix": "Read “jump”, “jumping” and “jumped” together and act each one out.",
  "read-compound": "Find a long word in a book and read it together in parts.",
  "read-order": "Write a short sentence on cards, mix them up and put it back together.",
  "read-story": "After a bedtime story, ask who it was about and where it happened.",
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
