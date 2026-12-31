// What the ten-minute session teaches with: words, and how each letter and number is written (letters.ts).
//
// Sounds are what a child hears, not letters: "fish" is three sounds (f, i, sh).
// Sound names: short vowels a e i o u; long and team vowels ee ie oa oo ow ai ar or er air; "uh" is the
// lazy vowel in "zebra"; consonants as written, plus sh ch th ng. "c" and "ck" are the sound k; "x" is k s.
//
// Graphemes are the letter chunks that make each sound ("sh", "ck", "ll"). A word a child reads letter by letter
// needs exactly one grapheme per sound.

export { FIRST_SET, type LetterForm, LETTERS, NUMBERS } from "./letters.ts";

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

/** Letters that are the same shape turned around or upside down. */
export const MIRRORS: Record<string, string[]> = {
  b: ["d", "p"], d: ["b", "q"], p: ["b", "q"], q: ["p", "d"], n: ["u"], u: ["n"], m: ["w"], w: ["m"],
};
