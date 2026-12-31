// How each letter and number is written. By itself, so the landing page can load it without the words.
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
