// What the ten-minute session teaches with: words, and how each letter is written.
// Sounds are what a child hears, not letters: "fish" is three sounds (f, i, sh).

export interface Word {
  text: string;
  picture: string;
  sounds: string[];
}

const w = (text: string, picture: string, sounds: string): Word => ({ text, picture, sounds: sounds.split(" ") });

export const TWO_SOUND_WORDS: Word[] = [
  w("bee", "🐝", "b ee"),
  w("key", "🔑", "k ee"),
  w("pie", "🥧", "p ie"),
  w("shoe", "👟", "sh oo"),
  w("cow", "🐮", "k ow"),
  w("egg", "🥚", "e g"),
];

/** Short words a beginner can sound out letter by letter. */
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
];

export const THREE_SOUND_WORDS: Word[] = [
  ...READABLE_WORDS,
  w("fish", "🐟", "f i sh"),
  w("duck", "🦆", "d u k"),
  w("sock", "🧦", "s o k"),
  w("moon", "🌙", "m oo n"),
];

export const FOUR_SOUND_WORDS: Word[] = [
  w("frog", "🐸", "f r o g"),
  w("milk", "🥛", "m i l k"),
  w("drum", "🥁", "d r u m"),
  w("crab", "🦀", "k r a b"),
  w("nest", "🪺", "n e s t"),
];

export interface LetterForm {
  letter: string;
  /** A word that starts with the letter's usual sound. */
  word: string;
  picture: string;
  /** One SVG path per pen stroke, in writing order and direction, on a 100 x 150 page. */
  strokes: string[];
}

const BOWL_LEFT = "M76 60 C64 44 24 46 24 80 C24 116 64 114 76 94";
const BOWL_RIGHT = "M24 66 C38 44 78 46 78 80 C78 114 38 116 24 96";

/** Easiest strokes first: straight lines, then curves, then letters that join both. */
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
  { letter: "g", word: "goat", picture: "🐐", strokes: [BOWL_LEFT, "M76 50 L76 122 C76 146 34 148 26 132"] },
  { letter: "s", word: "sun", picture: "☀️", strokes: ["M74 60 C60 42 28 46 32 64 C36 82 74 78 74 96 C74 116 36 114 26 100"] },
  { letter: "e", word: "egg", picture: "🥚", strokes: ["M26 80 L74 80 C74 42 26 40 26 80 C26 116 62 116 76 100"] },
];

/** Letters that are the same shape turned around. */
export const MIRRORS: Record<string, string[]> = { b: ["d", "p"], d: ["b"], p: ["b"] };
