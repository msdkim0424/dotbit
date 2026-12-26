// Grade 1-2 writing: capital letters, spelling words, and the sentences children build, fix and complete.
//
// Spelling words are defined here, not borrowed from the reading lists, so the two can grow apart. Every word
// the buddy says out loud is one that already has a recorded clip (a picture word or a sight word), so dictation
// never falls back to the device voice. Sounds use the same names as content.ts.

import { LETTERS, type LetterForm } from "./content.ts";

// ---------------------------------------------------------------------------
// Capital letters
// ---------------------------------------------------------------------------

/**
 * Capitals stand full height, like numbers: from y 12 to the line at y 110 on the 100 x 150 page.
 * Strokes follow common school order: the down line first, then the others, each from its top (or left) end.
 */
const CAPITAL_STROKES: Record<string, string[]> = {
  // Straight lines only
  L: ["M26 12 L26 110 L76 110"],
  T: ["M50 12 L50 110", "M20 12 L80 12"],
  I: ["M50 12 L50 110", "M30 12 L70 12", "M30 110 L70 110"],
  H: ["M24 12 L24 110", "M76 12 L76 110", "M24 60 L76 60"],
  F: ["M26 12 L26 110", "M26 12 L76 12", "M26 60 L70 60"],
  E: ["M26 12 L26 110", "M26 12 L76 12", "M26 60 L70 60", "M26 110 L76 110"],
  // Slanted lines
  A: ["M50 12 L20 110", "M50 12 L80 110", "M31 74 L69 74"],
  K: ["M26 12 L26 110", "M76 12 L28 64 L78 110"],
  M: ["M16 12 L16 110", "M16 12 L50 82 L84 12 L84 110"],
  N: ["M22 12 L22 110", "M22 12 L78 110 L78 12"],
  V: ["M18 12 L50 110 L82 12"],
  W: ["M8 12 L28 110 L50 44 L72 110 L92 12"],
  X: ["M22 12 L78 110", "M78 12 L22 110"],
  Y: ["M20 12 L50 60", "M80 12 L50 60 L50 110"],
  Z: ["M22 12 L78 12 L22 110 L78 110"],
  // Curves
  C: ["M80 28 C70 3 20 4 20 61 C20 117 68 119 80 92"],
  O: ["M50 12 C10 12 10 110 50 110 C90 110 90 12 50 12"],
  G: ["M80 28 C70 3 20 4 20 61 C20 117 72 119 80 86 L80 64 L56 64"],
  S: ["M78 26 C66 6 22 8 24 34 C26 58 76 56 78 82 C80 114 28 118 20 92"],
  J: ["M68 12 L68 84 C68 116 26 116 22 90"],
  U: ["M22 12 L22 78 C22 118 78 118 78 78 L78 12"],
  D: ["M24 12 L24 110", "M24 12 C98 10 98 112 24 110"],
  P: ["M26 12 L26 110", "M26 12 C84 10 84 64 26 62"],
  B: ["M26 12 L26 110", "M26 12 C80 10 80 60 26 60 C86 58 86 112 26 110"],
  R: ["M26 12 L26 110", "M26 12 C84 10 84 64 26 62 L78 110"],
  Q: ["M50 12 C10 12 10 110 50 110 C90 110 90 12 50 12", "M58 84 L84 116"],
};

/** Capitals in three groups, easiest strokes first: straight lines, slanted lines, then curves. */
export const CAPITAL_GROUPS: string[][] = [
  ["L", "T", "I", "H", "F", "E"],
  ["A", "K", "M", "N", "V", "W", "X", "Y", "Z"],
  ["C", "O", "G", "S", "J", "U", "D", "P", "B", "R", "Q"],
];

/** Every capital, with the picture word of its small letter (A: ant). */
export const CAPITALS: LetterForm[] = CAPITAL_GROUPS.flat().map((letter) => {
  const small = LETTERS.find((l) => l.letter === letter.toLowerCase())!;
  return { letter, word: small.word, picture: small.picture, strokes: CAPITAL_STROKES[letter] };
});

// ---------------------------------------------------------------------------
// Hearing a sound, writing its letter
// ---------------------------------------------------------------------------

/** Letters whose usual sound is their own name in content.ts. c and k share a sound, so neither is asked. */
export const SOUND_LETTER_GROUPS: string[][] = [
  ["s", "a", "t", "p", "i", "n", "m", "d"],
  ["g", "o", "e", "u", "r", "h", "b", "f", "l"],
  ["j", "v", "w", "y", "z"],
];

/** Letters a child hearing this sound often writes instead: a sound close to it. */
export const SOUNDS_CLOSE: Record<string, string[]> = {
  a: ["u", "e"], e: ["i", "a"], i: ["e"], o: ["u", "a"], u: ["o", "a"],
  f: ["v"], v: ["f", "w"], m: ["n"], n: ["m"], d: ["t"], t: ["d"], b: ["p"], p: ["b"],
  g: ["j", "k"], j: ["g"], s: ["z"], z: ["s"], r: ["w"], w: ["r"], l: ["r"], h: ["f"], y: ["j"],
};

/** Letters that are the same shape turned or flipped. */
export const LOOK_FLIPPED: Record<string, string[]> = {
  b: ["d", "p"], d: ["b", "q"], p: ["q", "b"], q: ["p", "d"], n: ["u"], u: ["n"], m: ["w"], w: ["m"],
};

// ---------------------------------------------------------------------------
// Spelling words
// ---------------------------------------------------------------------------

export interface SpellWord {
  text: string;
  /** A picture to show, so the task still works with the sound off. */
  picture?: string;
  sounds: string[];
  /** Letter chunks, one per sound, in order. Split vowels (kite) have none: they are chosen whole, not built. */
  graphemes?: string[];
  /** For words with no picture: a short phrase the word is heard in, as the sight words have. */
  phrase?: string;
  /** For long vowel words: the plausible wrong spellings offered beside the right one. */
  wrong?: string[];
  /** For tricky words: how the word would be spelled if it were spelled the way it sounds. */
  soundsLike?: string;
}

const sw = (text: string, picture: string, sounds: string, graphemes?: string): SpellWord => ({
  text,
  picture,
  sounds: sounds.split(" "),
  graphemes: (graphemes ?? text.split("").join(" ")).split(" "),
});

/** Consonant, vowel, consonant: one letter for each sound. */
export const SPELL_CVC: SpellWord[] = [
  sw("sun", "☀️", "s u n"), sw("cat", "🐱", "k a t"), sw("dog", "🐶", "d o g"), sw("pig", "🐷", "p i g"),
  sw("bus", "🚌", "b u s"), sw("bed", "🛏️", "b e d"), sw("hat", "🎩", "h a t"), sw("map", "🗺️", "m a p"),
  sw("leg", "🦵", "l e g"), sw("log", "🪵", "l o g"), sw("web", "🕸️", "w e b"), sw("bug", "🐛", "b u g"),
  sw("cup", "🥤", "k u p"), sw("van", "🚐", "v a n"), sw("pen", "🖊️", "p e n"), sw("ten", "🔟", "t e n"),
  sw("nut", "🥜", "n u t"), sw("net", "🥅", "n e t"), sw("bat", "🦇", "b a t"), sw("rat", "🐀", "r a t"),
];

/** sh, ch, th, ck and ll: two letters, one sound. Then two consonants side by side. */
export const SPELL_DIGRAPH: SpellWord[] = [
  sw("ship", "🚢", "sh i p", "sh i p"), sw("fish", "🐟", "f i sh", "f i sh"), sw("shell", "🐚", "sh e l", "sh e ll"),
  sw("chick", "🐥", "ch i k", "ch i ck"), sw("bath", "🛁", "b a th", "b a th"), sw("duck", "🦆", "d u k", "d u ck"),
  sw("sock", "🧦", "s o k", "s o ck"), sw("rock", "🪨", "r o k", "r o ck"), sw("lock", "🔒", "l o k", "l o ck"),
];
export const SPELL_BLEND: SpellWord[] = [
  sw("frog", "🐸", "f r o g"), sw("drum", "🥁", "d r u m"), sw("crab", "🦀", "k r a b"), sw("nest", "🪺", "n e s t"),
  sw("flag", "🚩", "f l a g"), sw("plug", "🔌", "p l u g"), sw("sled", "🛷", "s l e d"), sw("tent", "⛺", "t e n t"),
  sw("hand", "✋", "h a n d"), sw("gift", "🎁", "g i f t"), sw("swim", "🏊", "s w i m"), sw("stop", "🛑", "s t o p"),
  sw("clap", "👏", "k l a p"), sw("milk", "🥛", "m i l k"), sw("truck", "🚚", "t r u k", "t r u ck"),
  sw("clock", "🕐", "k l o k", "c l o ck"),
];

const long = (text: string, picture: string, sounds: string, wrong: string): SpellWord => ({
  text,
  picture,
  sounds: sounds.split(" "),
  wrong: wrong.split(" "),
});

/**
 * Long vowels: a silent e at the end (kite), or two letters together (goat). Each comes with two wrong spellings
 * a child really writes: the short vowel ("kit") and one that sounds right but isn't ("kight").
 */
export const SPELL_SILENT_E: SpellWord[] = [
  long("kite", "🪁", "k ie t", "kit kight"), long("snake", "🐍", "s n ai k", "snak snaik"),
  long("nose", "👃", "n oa z", "nos noaz"), long("nine", "9️⃣", "n ie n", "nin nien"),
  long("five", "5️⃣", "f ie v", "fiv fiev"), long("dice", "🎲", "d ie s", "dic dise"),
];
export const SPELL_VOWEL_TEAM: SpellWord[] = [
  long("goat", "🐐", "g oa t", "got gote"), long("leaf", "🍃", "l ee f", "lef leef"),
  long("moon", "🌙", "m oo n", "mon mune"), long("sheep", "🐑", "sh ee p", "shep sheap"),
  long("seal", "🦭", "s ee l", "sel seel"), long("tooth", "🦷", "t oo th", "toth tewth"),
  long("queen", "👸", "k w ee n", "quen kween"), long("bee", "🐝", "b ee", "bi bea"),
  long("three", "3️⃣", "th r ee", "thre threa"), long("jeans", "👖", "j ee n z", "jens jeens"),
];

const tricky = (text: string, phrase: string, sounds: string, soundsLike: string): SpellWord => ({
  text,
  phrase,
  sounds: sounds.split(" "),
  soundsLike,
});

/**
 * Words met everywhere that don't spell the way they sound, in three sets. The phrases are the sight words' own
 * (content.ts), so the buddy says them from the same recordings.
 */
export const SPELL_TRICKY: SpellWord[][] = [
  [
    tricky("the", "the dog", "th uh", "thu"), tricky("is", "it is big", "i z", "iz"), tricky("my", "my hat", "m ie", "mie"),
    tricky("go", "ready, set, go", "g oa", "goe"), tricky("we", "we can play", "w ee", "wee"), tricky("no", "no thank you", "n oa", "noe"),
    tricky("he", "he is tall", "h ee", "hee"), tricky("she", "she is fast", "sh ee", "shee"),
  ],
  [
    tricky("was", "it was fun", "w o z", "woz"), tricky("said", "Mum said yes", "s e d", "sed"), tricky("you", "I see you", "y oo", "yoo"),
    tricky("are", "you are kind", "ar", "ar"), tricky("they", "they play", "th ai", "thay"), tricky("like", "I like cake", "l ie k", "lyk"),
    tricky("of", "a cup of milk", "o v", "ov"),
  ],
  [
    tricky("have", "I have a dog", "h a v", "hav"), tricky("come", "come here", "k u m", "cum"), tricky("some", "some cake", "s u m", "sum"),
    tricky("what", "what is that", "w o t", "wot"), tricky("where", "where is it", "w air", "wair"), tricky("there", "over there", "th air", "thair"),
    tricky("one", "one more", "w u n", "wun"), tricky("do", "do it again", "d oo", "doo"), tricky("here", "come here", "h ee r", "heer"),
    tricky("little", "a little bit", "l i t uh l", "litul"),
  ],
];

/** What the buddy says to ask for a word: the word, or for a tricky word the word in its phrase. */
export const spokenWord = (word: SpellWord): string => (word.phrase ? `${word.text}. As in: ${word.phrase}.` : word.text);

// ---------------------------------------------------------------------------
// How letters can say sounds: for telling a spelling that sounds right ("kat") from one that doesn't
// ---------------------------------------------------------------------------

/** Each letter chunk and the sounds it can make. A chunk can make two sounds together (x is k s). */
export const CHUNK_SOUNDS: Record<string, string[][]> = {
  a: [["a"], ["uh"]], e: [["e"]], i: [["i"]], o: [["o"]], u: [["u"], ["uh"]], y: [["y"], ["ie"], ["ee"]],
  b: [["b"]], c: [["k"], ["s"]], d: [["d"]], f: [["f"]], g: [["g"]], h: [["h"]], j: [["j"]], k: [["k"]], l: [["l"]],
  m: [["m"]], n: [["n"]], p: [["p"]], q: [["k"]], r: [["r"]], s: [["s"], ["z"]], t: [["t"]], v: [["v"]], w: [["w"]],
  x: [["k", "s"]], z: [["z"]],
  bb: [["b"]], dd: [["d"]], ff: [["f"]], gg: [["g"]], ll: [["l"]], mm: [["m"]], nn: [["n"]], pp: [["p"]], rr: [["r"]],
  ss: [["s"]], tt: [["t"]], zz: [["z"]], ck: [["k"]], qu: [["k", "w"]],
  sh: [["sh"]], ch: [["ch"]], th: [["th"]], ng: [["ng"]], ph: [["f"]], wh: [["w"]], kn: [["n"]], wr: [["r"]], tch: [["ch"]],
  ai: [["ai"]], ay: [["ai"]], ee: [["ee"]], ea: [["ee"]], ey: [["ee"]], ie: [["ie"]], igh: [["ie"]],
  oa: [["oa"]], oe: [["oa"]], ow: [["oa"], ["ow"]], oo: [["oo"]], ew: [["oo"]], ue: [["oo"]], ou: [["ow"]],
  ar: [["ar"]], or: [["or"]], aw: [["or"]], au: [["or"]], er: [["er"]], ir: [["er"]], ur: [["er"]], air: [["air"]],
  le: [["uh", "l"]],
};
/** The long sound a vowel makes when a silent e follows the next letter (kite, snake). */
export const SPLIT_VOWEL: Record<string, string> = { a: "ai", e: "ee", i: "ie", o: "oa", u: "oo", y: "ie" };

// ---------------------------------------------------------------------------
// Sentences
// ---------------------------------------------------------------------------

/**
 * Sentences to build from word tiles, three sets. Each has one sensible order, and every word is one a
 * first or second grader can read. The full stop is its own tile.
 */
export const SENTENCES: string[][] = [
  ["I can run.", "The cat sat.", "We can hop.", "A dog ran.", "I see a bug.", "The sun is hot.", "My hat is red.", "We like cake."],
  ["The dog can dig.", "We sat on a log.", "The pig is big.", "I like my red bus.", "The fish can swim.", "She has a hat.", "He can see the duck.", "My cup is full."],
  [
    "The cat sat on my lap.", "I can see a big ship.", "We had fun in the sun.", "My dog likes to dig.", "They went up the hill.",
    "She can see the red van.", "He has a fish in a net.", "I keep my socks in a box.",
  ],
];

/** Sentences with "I" in the middle, so a small i can be spotted. */
export const I_SENTENCES: string[] = [
  "Mum and I can swim.", "Then I ran to the bus.", "Dad and I had fun.", "Can I have a cup?", "Sam and I sat on a log.", "Today I can hop.",
];
/** Sentences with a name in the middle, which needs a capital too. */
export const NAME_SENTENCES: { text: string; name: string }[] = [
  { text: "We went to see Sam.", name: "Sam" }, { text: "This is my dog Rex.", name: "Rex" }, { text: "I sat next to Ben.", name: "Ben" },
  { text: "My cat is called Tom.", name: "Tom" }, { text: "The red bus is for Mia.", name: "Mia" }, { text: "I gave a gift to Ana.", name: "Ana" },
];

/** A sentence's tiles: its words, then the full stop (or question mark) on its own. */
export const tokensOf = (sentence: string): string[] => sentence.replace(/([.?!])$/, " $1").split(" ");

// ---------------------------------------------------------------------------
// The missing word
// ---------------------------------------------------------------------------

/** Why a wrong word doesn't fit: it makes no sense, it is the wrong form of a word, or it only sounds right. */
export type Misfit = "sense" | "grammar" | "sound";
export interface Gap {
  /** The sentence, with ___ where the word goes. */
  text: string;
  answer: string;
  wrong: { word: string; why: Misfit }[];
}
const gap = (text: string, answer: string, ...wrong: [string, Misfit][]): Gap => ({ text, answer, wrong: wrong.map(([word, why]) => ({ word, why })) });

/** Three sets: which word makes sense; which form of the word is right; which spelling of a sound-alike is right. */
export const GAPS: Gap[][] = [
  [
    gap("The ___ can swim.", "fish", ["cup", "sense"], ["bed", "sense"]),
    gap("I sleep in my ___.", "bed", ["cup", "sense"], ["sun", "sense"]),
    gap("I drink milk from a ___.", "cup", ["hat", "sense"], ["dog", "sense"]),
    gap("A frog can ___.", "hop", ["read", "sense"], ["bake", "sense"]),
    gap("I wear a ___ on my head.", "hat", ["sock", "sense"], ["cake", "sense"]),
    gap("The dog dug a ___.", "hole", ["song", "sense"], ["cake", "sense"]),
    gap("We eat soup with a ___.", "spoon", ["sock", "sense"], ["rock", "sense"]),
    gap("The ___ is hot and bright.", "sun", ["fish", "sense"], ["sock", "sense"]),
  ],
  [
    gap("The dogs ___ big.", "are", ["is", "grammar"], ["hat", "sense"]),
    gap("I ___ a cat.", "have", ["has", "grammar"], ["red", "sense"]),
    gap("Yesterday she ___ to the shop.", "went", ["go", "grammar"], ["hat", "sense"]),
    gap("There are two ___.", "cats", ["cat", "grammar"], ["run", "sense"]),
    gap("I saw ___ egg.", "an", ["a", "grammar"], ["on", "sense"]),
    gap("He ___ very fast.", "runs", ["run", "grammar"], ["red", "sense"]),
    gap("We ___ in the pool yesterday.", "swam", ["swim", "grammar"], ["cup", "sense"]),
    gap("The cat ___ asleep.", "is", ["are", "grammar"], ["dog", "sense"]),
  ],
  [
    gap("I have ___ cats.", "two", ["to", "sound"], ["too", "sound"]),
    gap("We went ___ the park.", "to", ["two", "sound"], ["too", "sound"]),
    gap("I can ___ the moon.", "see", ["sea", "sound"], ["hop", "sense"]),
    gap("This gift is ___ you.", "for", ["four", "sound"], ["run", "sense"]),
    gap("A ___ can sting.", "bee", ["be", "sound"], ["cup", "sense"]),
    gap("I ___ the answer.", "know", ["no", "sound"], ["cat", "sense"]),
    gap("Can you ___ me?", "hear", ["here", "sound"], ["hat", "sense"]),
    gap("Put it over ___.", "there", ["their", "sound"], ["sun", "sense"]),
  ],
];
