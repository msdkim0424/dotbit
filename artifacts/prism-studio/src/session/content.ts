// What the ten-minute session teaches with: words, and how each letter and number is written.
//
// Sounds are what a child hears, not letters: "fish" is three sounds (f, i, sh).
// Sound names: short vowels a e i o u; long and team vowels ee ie oa oo ow ai ar or er air; "uh" is the
// lazy vowel in "zebra"; consonants as written, plus sh ch th ng. "c" and "ck" are the sound k; "x" is k s.
//
// Graphemes are the letter chunks that make each sound ("sh", "ck", "ll"). A word a child reads letter by letter
// needs exactly one grapheme per sound.

export interface Word {
  text: string;
  picture: string;
  sounds: string[];
  /** Letter chunks, one per sound. Only for words a child reads; defaults to one letter per sound. */
  graphemes?: string[];
}

const w = (text: string, picture: string, sounds: string, graphemes?: string): Word => ({
  text,
  picture,
  sounds: sounds.split(" "),
  ...(graphemes ? { graphemes: graphemes.split(" ") } : {}),
});

/** The letter chunks of a word, in reading order. */
export const graphemesOf = (word: Word): string[] => word.graphemes ?? word.text.split("");

export const TWO_SOUND_WORDS: Word[] = [
  w("bee", "🐝", "b ee"),
  w("key", "🔑", "k ee"),
  w("pie", "🥧", "p ie"),
  w("shoe", "👟", "sh oo"),
  w("cow", "🐮", "k ow"),
  w("egg", "🥚", "e g", "e gg"),
  w("up", "⬆️", "u p"),
];

/** Short words a beginner can sound out letter by letter: one letter, one sound. */
export const READABLE_WORDS: Word[] = [
  w("sun", "☀️", "s u n"),
  w("cat", "🐱", "k a t"),
  w("dog", "🐶", "d o g"),
  w("pig", "🐷", "p i g"),
  w("bus", "🚌", "b u s"),
  w("bed", "🛏️", "b e d"),
  w("bat", "🦇", "b a t"),
  w("hat", "🎩", "h a t"),
  w("map", "🗺️", "m a p"),
  w("leg", "🦵", "l e g"),
  w("log", "🪵", "l o g"),
  w("web", "🕸️", "w e b"),
  w("bug", "🐛", "b u g"),
  w("cup", "🥤", "k u p"),
  w("van", "🚐", "v a n"),
  w("rat", "🐀", "r a t"),
  w("pen", "🖊️", "p e n"),
  w("cap", "🧢", "k a p"),
  w("ten", "🔟", "t e n"),
  w("red", "🔴", "r e d"),
  w("nut", "🥜", "n u t"),
  w("sad", "😢", "s a d"),
  w("net", "🥅", "n e t"),
  w("ant", "🐜", "a n t"),
];

export const THREE_SOUND_WORDS: Word[] = [
  ...READABLE_WORDS,
  w("fish", "🐟", "f i sh", "f i sh"),
  w("duck", "🦆", "d u k", "d u ck"),
  w("sock", "🧦", "s o k", "s o ck"),
  w("moon", "🌙", "m oo n", "m oo n"),
  w("ship", "🚢", "sh i p", "sh i p"),
  w("rock", "🪨", "r o k", "r o ck"),
  w("kite", "🪁", "k ie t"),
  w("goat", "🐐", "g oa t"),
  w("leaf", "🍃", "l ee f"),
];

/** Two consonants side by side, like fr-og and ne-st. */
export const FOUR_SOUND_WORDS: Word[] = [
  w("frog", "🐸", "f r o g"),
  w("milk", "🥛", "m i l k"),
  w("drum", "🥁", "d r u m"),
  w("crab", "🦀", "k r a b"),
  w("nest", "🪺", "n e s t"),
  w("flag", "🚩", "f l a g"),
  w("plug", "🔌", "p l u g"),
  w("sled", "🛷", "s l e d"),
  w("tent", "⛺", "t e n t"),
  w("hand", "✋", "h a n d"),
  w("gift", "🎁", "g i f t"),
  w("camp", "🏕️", "k a m p"),
  w("swim", "🏊", "s w i m"),
  w("stop", "🛑", "s t o p"),
  w("clap", "👏", "k l a p"),
  w("mask", "😷", "m a s k"),
  w("truck", "🚚", "t r u k", "t r u ck"),
  w("clock", "🕐", "k l o k", "c l o ck"),
];

/** Words with sh, ch, th or ck: two letters, one sound. Every one can be read chunk by chunk. */
export const DIGRAPH_WORDS: Word[] = [
  w("ship", "🚢", "sh i p", "sh i p"),
  w("fish", "🐟", "f i sh", "f i sh"),
  w("shell", "🐚", "sh e l", "sh e ll"),
  w("chick", "🐥", "ch i k", "ch i ck"),
  w("bath", "🛁", "b a th", "b a th"),
  w("duck", "🦆", "d u k", "d u ck"),
  w("sock", "🧦", "s o k", "s o ck"),
  w("rock", "🪨", "r o k", "r o ck"),
  w("lock", "🔒", "l o k", "l o ck"),
];

/** Pictures named out loud for listening games. The buddy always says the word, so only the sounds matter. */
export const LISTEN_WORDS: Word[] = [
  ...THREE_SOUND_WORDS,
  ...TWO_SOUND_WORDS,
  ...FOUR_SOUND_WORDS,
  w("apple", "🍎", "a p uh l"),
  w("bear", "🐻", "b air"),
  w("ball", "⚽", "b or l"),
  w("dice", "🎲", "d ie s"),
  w("elf", "🧝", "e l f"),
  w("fox", "🦊", "f o k s"),
  w("horse", "🐴", "h or s"),
  w("house", "🏠", "h ow s"),
  w("juice", "🧃", "j oo s"),
  w("jeans", "👖", "j ee n z"),
  w("lion", "🦁", "l ie uh n"),
  w("mouse", "🐭", "m ow s"),
  w("nose", "👃", "n oa z"),
  w("nine", "9️⃣", "n ie n"),
  w("octopus", "🐙", "o k t uh p uh s"),
  w("ox", "🐂", "o k s"),
  w("pear", "🍐", "p air"),
  w("rabbit", "🐰", "r a b i t"),
  w("ring", "💍", "r i ng"),
  w("seal", "🦭", "s ee l"),
  w("snake", "🐍", "s n ai k"),
  w("tiger", "🐯", "t ie g er"),
  w("tooth", "🦷", "t oo th"),
  w("umbrella", "☂️", "u m b r e l uh"),
  w("violin", "🎻", "v ie uh l i n"),
  w("watch", "⌚", "w o ch"),
  w("worm", "🪱", "w er m"),
  w("yarn", "🧶", "y ar n"),
  w("yo-yo", "🪀", "y oa y oa"),
  w("zebra", "🦓", "z e b r uh"),
  w("zero", "0️⃣", "z ee r oa"),
  w("sheep", "🐑", "sh ee p"),
  w("shark", "🦈", "sh ar k"),
  w("shirt", "👕", "sh er t"),
  w("cheese", "🧀", "ch ee z"),
  w("chair", "🪑", "ch air"),
  w("cherry", "🍒", "ch e r ee"),
  w("thumb", "👍", "th u m"),
  w("three", "3️⃣", "th r ee"),
  w("thread", "🧵", "th r e d"),
  w("box", "📦", "b o k s"),
  w("chick", "🐥", "ch i k"),
  w("shell", "🐚", "sh e l"),
  w("bath", "🛁", "b a th"),
  w("lock", "🔒", "l o k"),
];

/** One of each word. Where a word is listed twice, the reading version (with its letter chunks) wins. */
export const ALL_WORDS: Word[] = [...new Map([...LISTEN_WORDS, ...DIGRAPH_WORDS].map((x) => [x.text, x])).values()];
export const wordNamed = (text: string): Word | undefined => ALL_WORDS.find((x) => x.text === text);

/**
 * Letters in the order most phonics programmes teach them, three groups.
 * q and x are left out: no picture word starts with their usual sound.
 */
export const LETTER_GROUPS: string[][] = [
  ["s", "a", "t", "p", "i", "n", "m", "d"],
  ["g", "o", "c", "k", "e", "u", "r", "h", "b", "f", "l"],
  ["j", "v", "w", "y", "z"],
];

/** The two-letter chunks that make one sound at the start of a word. */
export const DIGRAPHS = ["sh", "ch", "th"] as const;

/** Small words that turn up everywhere, three sets. Each comes with a phrase so it's heard the way it's used. */
export interface SightWord {
  text: string;
  /** Said after the word, e.g. "the" → "like, the dog". */
  phrase: string;
}
const s = (text: string, phrase: string): SightWord => ({ text, phrase });
export const SIGHT_WORDS: SightWord[][] = [
  [
    s("the", "the dog"), s("a", "a cat"), s("I", "I can jump"), s("is", "it is big"), s("to", "go to bed"),
    s("my", "my hat"), s("go", "ready, set, go"), s("we", "we can play"), s("see", "I see you"), s("no", "no thank you"),
  ],
  [
    s("he", "he is tall"), s("she", "she is fast"), s("was", "it was fun"), s("said", "Mum said yes"), s("you", "I see you"),
    s("are", "you are kind"), s("they", "they play"), s("like", "I like cake"), s("of", "a cup of milk"), s("for", "a gift for you"),
  ],
  [
    s("have", "I have a dog"), s("come", "come here"), s("some", "some cake"), s("what", "what is that"), s("where", "where is it"),
    s("there", "over there"), s("one", "one more"), s("do", "do it again"), s("here", "come here"), s("little", "a little bit"),
  ],
];
/** Real words that are easy to mix up with sight words. Only ever wrong choices. */
export const LOOKALIKES: Record<string, string[]> = {
  was: ["saw"], no: ["on"], on: ["no"], of: ["off", "for"], for: ["of", "from"], the: ["he", "then"], he: ["the", "she"],
  she: ["he", "the"], to: ["go", "do"], go: ["to", "got"], do: ["to", "go"], we: ["me", "he"], see: ["she", "sea"],
  my: ["me", "by"], is: ["it", "in"], a: ["an", "at"], I: ["in", "it"], said: ["sad", "say"], you: ["your", "yes"],
  are: ["art", "car"], they: ["then", "the"], like: ["lake", "look"], have: ["had", "hive"], come: ["came", "some"],
  some: ["come", "same"], what: ["that", "wait"], where: ["there", "here"], there: ["where", "then"], one: ["on", "own"],
  here: ["there", "her"], little: ["title", "lit"],
};
/** Words that sound the same as a sight word, so they are never offered beside it. */
export const SOUNDS_SAME: Record<string, string[]> = { to: ["two", "too"], see: ["sea"], one: ["won"], for: ["four"], I: ["eye"] };

export interface LetterForm {
  letter: string;
  /** A word that starts with the letter's usual sound (for numbers, the number's name). */
  word: string;
  picture: string;
  /** One SVG path per pen stroke, in writing order and direction, on a 100 x 150 page. */
  strokes: string[];
}

const BOWL_LEFT = "M76 60 C64 44 24 46 24 80 C24 116 64 114 76 94";
const BOWL_RIGHT = "M24 66 C38 44 78 46 78 80 C78 114 38 116 24 96";

/**
 * Lowercase letters, easiest strokes first: straight lines, then curves, then letters that join both.
 * Every letter starts at the top. The page: tall letters from y 12, small letters from y 50, sitting on y 110,
 * tails down to y 144.
 */
export const LETTERS: LetterForm[] = [
  { letter: "l", word: "leg", picture: "🦵", strokes: ["M50 12 L50 110"] },
  { letter: "t", word: "tiger", picture: "🐯", strokes: ["M50 22 L50 96 C50 112 64 112 74 104", "M28 52 L74 52"] },
  { letter: "i", word: "insect", picture: "🐞", strokes: ["M50 52 L50 110", "M50 26 L50.2 26"] },
  { letter: "c", word: "cat", picture: "🐱", strokes: ["M78 62 C66 44 24 44 24 80 C24 116 66 116 78 98"] },
  { letter: "o", word: "octopus", picture: "🐙", strokes: ["M52 50 C14 50 14 110 50 110 C86 110 86 50 52 50"] },
  { letter: "a", word: "ant", picture: "🐜", strokes: [BOWL_LEFT, "M76 50 L76 110"] },
  { letter: "d", word: "dog", picture: "🐶", strokes: [BOWL_LEFT, "M76 12 L76 110"] },
  { letter: "n", word: "nest", picture: "🪺", strokes: ["M26 50 L26 110", "M26 68 C38 44 74 44 74 74 L74 110"] },
  { letter: "m", word: "moon", picture: "🌙", strokes: ["M14 50 L14 110", "M14 66 C24 44 48 44 48 72 L48 110", "M48 66 C58 44 84 44 84 72 L84 110"] },
  { letter: "h", word: "hat", picture: "🎩", strokes: ["M26 12 L26 110", "M26 68 C38 44 74 44 74 74 L74 110"] },
  { letter: "b", word: "bus", picture: "🚌", strokes: ["M24 12 L24 110", BOWL_RIGHT] },
  { letter: "p", word: "pig", picture: "🐷", strokes: ["M24 50 L24 144", BOWL_RIGHT] },
  { letter: "u", word: "umbrella", picture: "☂️", strokes: ["M26 50 L26 86 C26 114 70 116 74 88", "M74 50 L74 110"] },
  // From here on: the second set of letters (write-letter-2).
  { letter: "r", word: "rabbit", picture: "🐰", strokes: ["M30 50 L30 110", "M30 74 C38 50 60 44 76 56"] },
  { letter: "g", word: "goat", picture: "🐐", strokes: [BOWL_LEFT, "M76 50 L76 122 C76 146 34 148 26 132"] },
  { letter: "s", word: "sun", picture: "☀️", strokes: ["M74 60 C60 42 28 46 32 64 C36 82 74 78 74 96 C74 116 36 114 26 100"] },
  { letter: "e", word: "egg", picture: "🥚", strokes: ["M26 80 L74 80 C74 42 26 40 26 80 C26 116 62 116 76 100"] },
  { letter: "f", word: "fish", picture: "🐟", strokes: ["M74 22 C68 8 44 8 44 30 L44 110", "M26 54 L68 54"] },
  { letter: "j", word: "juice", picture: "🧃", strokes: ["M60 52 L60 126 C60 146 34 148 26 134", "M60 26 L60.2 26"] },
  { letter: "k", word: "kite", picture: "🪁", strokes: ["M28 12 L28 110", "M72 50 L30 84 L74 110"] },
  { letter: "v", word: "van", picture: "🚐", strokes: ["M22 50 L50 110 L78 50"] },
  { letter: "w", word: "web", picture: "🕸️", strokes: ["M10 50 L28 110 L50 62 L72 110 L90 50"] },
  { letter: "y", word: "yarn", picture: "🧶", strokes: ["M24 50 L50 106", "M76 50 L38 144"] },
  { letter: "z", word: "zebra", picture: "🦓", strokes: ["M24 50 L76 50 L24 110 L76 110"] },
  { letter: "x", word: "x-ray", picture: "🩻", strokes: ["M26 50 L74 110", "M74 50 L26 110"] },
  { letter: "q", word: "queen", picture: "👸", strokes: [BOWL_LEFT, "M76 50 L76 144 L86 136"] },
];
/** How many LETTERS belong to the first set; the rest are the second. */
export const FIRST_SET = 13;

/** Numbers 0 to 9, from the top like letters, full height (y 12 to 110). */
export const NUMBERS: LetterForm[] = [
  { letter: "1", word: "one", picture: "1", strokes: ["M50 12 L50 110"] },
  { letter: "7", word: "seven", picture: "7", strokes: ["M22 16 L78 16 L42 110"] },
  { letter: "4", word: "four", picture: "4", strokes: ["M54 12 L22 80 L82 80", "M66 34 L66 110"] },
  { letter: "0", word: "zero", picture: "0", strokes: ["M50 12 C18 12 18 110 50 110 C82 110 82 12 50 12"] },
  { letter: "2", word: "two", picture: "2", strokes: ["M24 36 C26 6 80 6 76 40 C72 64 42 84 24 110 L80 110"] },
  { letter: "3", word: "three", picture: "3", strokes: ["M26 26 C40 4 82 10 74 42 C70 56 56 60 46 60 C64 60 80 70 76 90 C70 118 34 116 24 98"] },
  { letter: "5", word: "five", picture: "5", strokes: ["M34 16 L30 58 C48 44 80 50 78 82 C76 114 38 116 24 98", "M34 16 L76 16"] },
  { letter: "6", word: "six", picture: "6", strokes: ["M72 20 C52 4 24 26 24 72 C24 114 78 116 78 80 C78 50 34 48 26 76"] },
  { letter: "8", word: "eight", picture: "8", strokes: ["M72 30 C68 8 30 8 30 32 C30 54 74 56 74 84 C74 116 26 116 26 84 C26 56 70 54 72 34"] },
  { letter: "9", word: "nine", picture: "9", strokes: ["M74 38 C72 8 26 10 26 38 C26 66 74 66 74 38 L74 110"] },
];

/** Letters that are the same shape turned around or upside down. */
export const MIRRORS: Record<string, string[]> = {
  b: ["d", "p"], d: ["b", "q"], p: ["b", "q"], q: ["p", "d"], n: ["u"], u: ["n"], m: ["w"], w: ["m"],
};
