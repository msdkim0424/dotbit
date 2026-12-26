// Grade 1 and 2 reading: what comes after short words with blends. Words, phrases, sentences and little stories.
//
// Sound names are the ones in content.ts, plus "oi" (coin, boy) and "yoo" (cube). Graphemes are written with
// spaces between them. Two marks only appear here:
//   "a_e"  a split letter pair, the magic e: "c a_e k" spells cake, and a_e is one sound (ai).
//   "|"    where a long word breaks into parts: "c u p | c a_e k" is cup + cake.
//
// Every word a child reads is written down here with its sounds, so the tests can check that each letter chunk
// makes a sound the child has already been taught by that rung (see TAUGHT).

import { DIGRAPH_WORDS, FOUR_SOUND_WORDS, graphemesOf, READABLE_WORDS, type Word } from "./content.ts";

// ---------------------------------------------------------------------------
// Letter chunks and the sounds they make, rung by rung
// ---------------------------------------------------------------------------

/** The new reading rungs, in teaching order. The engine's reading ladder ends with exactly these. */
export const READ2_ORDER = [
  "read-ng-nk", "read-phrase", "read-magic-e", "sight-words-2", "read-teams-1", "read-sentence", "read-teams-2",
  "read-r-vowels", "read-rhyme", "read-suffix", "read-compound", "read-order", "read-story",
] as const;
export type Read2Skill = (typeof READ2_ORDER)[number];

const pairs = (spec: string): [string, string][] =>
  spec.split(" ").filter(Boolean).map((p) => p.split("=") as [string, string]);

/**
 * Which letter chunk makes which sound, and the rung that teaches it. "base" is everything taught before these
 * rungs: one letter per sound, sh ch th ck, and double letters at the end of a word.
 */
export const TAUGHT: Record<"base" | Read2Skill, [string, string][]> = {
  base: pairs(
    "a=a b=b c=k d=d e=e f=f g=g h=h i=i j=j k=k l=l m=m n=n o=o p=p r=r s=s s=z t=t u=u v=v w=w x=k+s y=y z=z " +
    "sh=sh ch=ch th=th ck=k ll=l ss=s ff=f gg=g zz=z qu=k+w"
  ),
  "read-ng-nk": pairs("ng=ng n=ng wh=w tch=ch"),
  "read-phrase": [],
  "read-magic-e": pairs("a_e=ai i_e=ie o_e=oa u_e=yoo u_e=oo e_e=ee"),
  "sight-words-2": [],
  "read-teams-1": pairs("ee=ee ea=ee ai=ai ay=ai oa=oa ow=oa"),
  "read-sentence": [],
  "read-teams-2": pairs("igh=ie oo=oo ou=ow ow=ow oi=oi oy=oi"),
  "read-r-vowels": pairs("ar=ar or=or er=er ir=er ur=er"),
  "read-rhyme": [],
  // Endings: -ed says t, d or "id"; dropping the e (bake, baking) leaves a vowel that says its name.
  "read-suffix": pairs("ed=t ed=d e=uh a=ai i=ie o=oa pp=p mm=m nn=n tt=t dd=d bb=b"),
  // Long words: the lazy vowel in the part you don't stress (rock-et, lem-on, cac-tus), and y saying ee.
  "read-compound": pairs("a=uh o=uh u=uh i=uh y=ee"),
  "read-order": [],
  "read-story": [],
};

/** Every chunk-and-sound pair a child knows by the time they reach `skill` (inclusive). */
export function taughtBy(skill: "base" | Read2Skill): Set<string> {
  const upTo = skill === "base" ? 0 : READ2_ORDER.indexOf(skill) + 1;
  const keys = ["base", ...READ2_ORDER.slice(0, upTo)] as ("base" | Read2Skill)[];
  return new Set(keys.flatMap((k) => TAUGHT[k].map(([g, s]) => `${g}=${s}`)));
}

/** "c a_e k" → "cake"; the e of a split pair lands after the next chunk. */
export function spell(graphemes: string[]): string {
  let out = "";
  let hold: string | null = null;
  for (const g of graphemes) {
    const split = /^([a-z]+)_([a-z]+)$/.exec(g);
    if (split) {
      out += split[1];
      hold = split[2];
      continue;
    }
    out += g;
    if (hold !== null) {
      out += hold;
      hold = null;
    }
  }
  return out + (hold ?? "");
}

/** A word a child reads, with its letter chunks always written out. */
export interface ReadWord extends Word {
  graphemes: string[];
  /** For long words: the parts it breaks into ("cup", "cake"). */
  parts?: string[];
  /** Real words that look nearly the same: the wrong choices, each a different way of misreading. */
  traps: string[];
}

const SPLIT = /\s*\|\s*/;
function rw(text: string, picture: string, sounds: string, graphemes: string, traps: string[]): ReadWord {
  const chunks = graphemes.split(SPLIT).map((part) => part.split(" ").filter(Boolean));
  return {
    text,
    picture,
    sounds: sounds.split(" "),
    graphemes: chunks.flat(),
    ...(chunks.length > 1 ? { parts: chunks.map(spell) } : {}),
    traps,
  };
}

// ---------------------------------------------------------------------------
// Words to read: see the picture, find its word among near misses
// ---------------------------------------------------------------------------

export type DecodeSkill = "read-ng-nk" | "read-magic-e" | "read-teams-1" | "read-teams-2" | "read-r-vowels" | "read-compound";

/** Three groups per skill, one per level. */
export const DECODE_WORDS: Record<DecodeSkill, ReadWord[][]> = {
  "read-ng-nk": [
    [
      rw("ring", "💍", "r i ng", "r i ng", ["rink", "rang", "rig"]),
      rw("king", "🤴", "k i ng", "k i ng", ["kink", "kick", "wing"]),
      rw("song", "🎵", "s o ng", "s o ng", ["sing", "sock", "sung"]),
      rw("bang", "💥", "b a ng", "b a ng", ["bank", "bag", "band"]),
      rw("strong", "💪", "s t r o ng", "s t r o ng", ["string", "stung", "strap"]),
    ],
    [
      rw("wink", "😉", "w i ng k", "w i n k", ["wing", "win", "sink"]),
      rw("think", "🤔", "th i ng k", "th i n k", ["thing", "thin", "thank"]),
      rw("bank", "🏦", "b a ng k", "b a n k", ["bang", "bunk", "back"]),
      rw("skunk", "🦨", "s k u ng k", "s k u n k", ["sunk", "stunk", "skip"]),
    ],
    [
      rw("bell", "🔔", "b e l", "b e ll", ["bill", "belt", "bed"]),
      rw("doll", "🪆", "d o l", "d o ll", ["dull", "dog", "dot"]),
      rw("pill", "💊", "p i l", "p i ll", ["pal", "pin", "spill"]),
      rw("dress", "👗", "d r e s", "d r e ss", ["press", "drip", "drum"]),
      rw("kiss", "💋", "k i s", "k i ss", ["kit", "miss", "kids"]),
      rw("chess", "♟️", "ch e s", "ch e ss", ["chest", "check", "chip"]),
      rw("shell", "🐚", "sh e l", "sh e ll", ["shall", "shed", "sell"]),
    ],
  ],
  "read-magic-e": [
    [
      rw("cake", "🎂", "k ai k", "c a_e k", ["cape", "lake", "cane"]),
      rw("game", "🎮", "g ai m", "g a_e m", ["gum", "gate", "came"]),
      rw("whale", "🐳", "w ai l", "wh a_e l", ["while", "tale", "whip"]),
      rw("wave", "🌊", "w ai v", "w a_e v", ["cave", "wake", "web"]),
      rw("frame", "🖼️", "f r ai m", "f r a_e m", ["from", "fame", "frog"]),
      rw("kite", "🪁", "k ie t", "k i_e t", ["kit", "bite", "site"]),
      rw("bike", "🚲", "b ie k", "b i_e k", ["bake", "like", "bite"]),
      rw("five", "5️⃣", "f ie v", "f i_e v", ["fine", "dive", "fig"]),
      rw("nine", "9️⃣", "n ie n", "n i_e n", ["nun", "line", "pine"]),
      rw("pine", "🌲", "p ie n", "p i_e n", ["pin", "pen", "fine"]),
    ],
    [
      rw("bone", "🦴", "b oa n", "b o_e n", ["bun", "cone", "box"]),
      rw("rose", "🌹", "r oa z", "r o_e s", ["rise", "nose", "rob"]),
      rw("nose", "👃", "n oa z", "n o_e s", ["nod", "rose", "note"]),
      rw("home", "🏡", "h oa m", "h o_e m", ["hum", "hole", "come"]),
      rw("globe", "🌍", "g l oa b", "g l o_e b", ["glob", "robe", "grab"]),
      rw("rope", "🪢", "r oa p", "r o_e p", ["rip", "hope", "robe"]),
      rw("note", "📝", "n oa t", "n o_e t", ["not", "net", "vote"]),
      rw("hole", "🕳️", "h oa l", "h o_e l", ["hill", "pole", "hold"]),
      rw("cube", "🧊", "k yoo b", "c u_e b", ["cub", "cab", "tube"]),
    ],
    [
      rw("snake", "🐍", "s n ai k", "s n a_e k", ["snack", "lake", "snap"]),
      rw("plane", "✈️", "p l ai n", "p l a_e n", ["plan", "lane", "plant"]),
      rw("grape", "🍇", "g r ai p", "g r a_e p", ["grip", "grab", "tape"]),
      rw("skate", "⛸️", "s k ai t", "s k a_e t", ["skit", "late", "skip"]),
      rw("flame", "🔥", "f l ai m", "f l a_e m", ["flag", "fame", "film"]),
      rw("crane", "🏗️", "k r ai n", "c r a_e n", ["crab", "lane", "crate"]),
      rw("prize", "🏆", "p r ie z", "p r i_e z", ["pride", "size", "press"]),
      rw("smile", "😊", "s m ie l", "s m i_e l", ["smell", "mile", "slim"]),
      rw("slide", "🛝", "s l ie d", "s l i_e d", ["slid", "sled", "side"]),
    ],
  ],
  "read-teams-1": [
    [
      rw("bee", "🐝", "b ee", "b ee", ["bed", "see", "beg"]),
      rw("feet", "🦶", "f ee t", "f ee t", ["fit", "meet", "feel"]),
      rw("sheep", "🐑", "sh ee p", "sh ee p", ["ship", "sleep", "sheet"]),
      rw("tree", "🌳", "t r ee", "t r ee", ["three", "free", "trip"]),
      rw("seed", "🌱", "s ee d", "s ee d", ["sad", "weed", "seen"]),
      rw("leaf", "🍃", "l ee f", "l ea f", ["left", "loaf", "leap"]),
      rw("seal", "🦭", "s ee l", "s ea l", ["sell", "meal", "seat"]),
      rw("peach", "🍑", "p ee ch", "p ea ch", ["pitch", "beach", "teach"]),
      rw("beach", "🏖️", "b ee ch", "b ea ch", ["bench", "batch", "peach"]),
      rw("meat", "🍖", "m ee t", "m ea t", ["met", "mat", "seat"]),
      rw("tea", "🍵", "t ee", "t ea", ["sea", "ten", "tap"]),
      rw("three", "3️⃣", "th r ee", "th r ee", ["tree", "thin", "free"]),
      rw("sleep", "😴", "s l ee p", "s l ee p", ["slip", "slap", "sheep"]),
    ],
    [
      rw("rain", "🌧️", "r ai n", "r ai n", ["ran", "run", "train"]),
      rw("train", "🚆", "t r ai n", "t r ai n", ["trap", "rain", "trim"]),
      rw("snail", "🐌", "s n ai l", "s n ai l", ["nail", "snap", "sail"]),
      rw("nail", "💅", "n ai l", "n ai l", ["nap", "tail", "net"]),
      rw("chain", "⛓️", "ch ai n", "ch ai n", ["chin", "rain", "chat"]),
      rw("paint", "🎨", "p ai n t", "p ai n t", ["pant", "print", "pain"]),
      rw("hay", "🌾", "h ai", "h ay", ["ham", "had", "say"]),
    ],
    [
      rw("goat", "🐐", "g oa t", "g oa t", ["got", "gate", "coat"]),
      rw("coat", "🧥", "k oa t", "c oa t", ["cot", "cat", "boat"]),
      rw("boat", "🚤", "b oa t", "b oa t", ["bat", "coat", "bolt"]),
      rw("soap", "🧼", "s oa p", "s oa p", ["sip", "map", "slap"]),
      rw("road", "🛣️", "r oa d", "r oa d", ["rod", "red", "load"]),
      rw("snow", "❄️", "s n oa", "s n ow", ["sniff", "show", "snip"]),
      rw("bow", "🎀", "b oa", "b ow", ["bog", "row", "box"]),
      rw("bowl", "🥣", "b oa l", "b ow l", ["bell", "bill", "howl"]),
    ],
  ],
  "read-teams-2": [
    [
      rw("night", "🌃", "n ie t", "n igh t", ["nut", "light", "net"]),
      rw("light", "💡", "l ie t", "l igh t", ["lit", "let", "night"]),
      rw("moon", "🌙", "m oo n", "m oo n", ["man", "soon", "mood"]),
      rw("spoon", "🥄", "s p oo n", "s p oo n", ["spin", "soon", "spun"]),
      rw("boot", "👢", "b oo t", "b oo t", ["boat", "bat", "root"]),
      rw("broom", "🧹", "b r oo m", "b r oo m", ["brim", "room", "bloom"]),
      rw("tooth", "🦷", "t oo th", "t oo th", ["teeth", "both", "math"]),
    ],
    [
      rw("cow", "🐮", "k ow", "c ow", ["cot", "how", "cub"]),
      rw("owl", "🦉", "ow l", "ow l", ["oil", "own", "howl"]),
      rw("crown", "👑", "k r ow n", "c r ow n", ["crow", "clown", "cow"]),
      rw("clown", "🤡", "k l ow n", "c l ow n", ["crown", "clan", "cloud"]),
      rw("cloud", "☁️", "k l ow d", "c l ou d", ["loud", "clap", "clod"]),
      rw("mouth", "👄", "m ow th", "m ou th", ["moth", "math", "south"]),
      rw("couch", "🛋️", "k ow ch", "c ou ch", ["coach", "pouch", "catch"]),
      rw("frown", "☹️", "f r ow n", "f r ow n", ["frog", "brown", "fan"]),
    ],
    [
      rw("coin", "🪙", "k oi n", "c oi n", ["can", "join", "cone"]),
      rw("oil", "🛢️", "oi l", "oi l", ["owl", "boil", "ill"]),
      rw("boy", "👦", "b oi", "b oy", ["bay", "toy", "box"]),
      rw("toy", "🧸", "t oi", "t oy", ["boy", "ten", "top"]),
      rw("point", "👉", "p oi n t", "p oi n t", ["paint", "pint", "joint"]),
    ],
  ],
  "read-r-vowels": [
    [
      rw("car", "🚗", "k ar", "c ar", ["cap", "jar", "far"]),
      rw("star", "⭐", "s t ar", "s t ar", ["stir", "stab", "car"]),
      rw("shark", "🦈", "sh ar k", "sh ar k", ["shack", "park", "sharp"]),
      rw("cart", "🛒", "k ar t", "c ar t", ["cat", "card", "part"]),
      rw("yarn", "🧶", "y ar n", "y ar n", ["yes", "barn", "yard"]),
      rw("park", "🏞️", "p ar k", "p ar k", ["pack", "pork", "bark"]),
      rw("scarf", "🧣", "s k ar f", "s c ar f", ["scar", "sharp", "scuff"]),
      rw("dart", "🎯", "d ar t", "d ar t", ["dirt", "part", "dot"]),
    ],
    [
      rw("fork", "🍴", "f or k", "f or k", ["fox", "pork", "fort"]),
      rw("corn", "🌽", "k or n", "c or n", ["cone", "horn", "cord"]),
      rw("horn", "📯", "h or n", "h or n", ["hen", "born", "torn"]),
      rw("storm", "⛈️", "s t or m", "s t or m", ["stem", "form", "stop"]),
      rw("torch", "🔦", "t or ch", "t or ch", ["porch", "torn", "much"]),
    ],
    [
      rw("bird", "🐦", "b er d", "b ir d", ["bid", "bud", "third"]),
      rw("girl", "👧", "g er l", "g ir l", ["gull", "curl", "grill"]),
      rw("shirt", "👕", "sh er t", "sh ir t", ["short", "shift", "skirt"]),
      rw("hurt", "🤕", "h er t", "h ur t", ["hut", "hat", "hunt"]),
      rw("surf", "🏄", "s er f", "s ur f", ["turf", "self", "scarf"]),
      rw("church", "⛪", "ch er ch", "ch ur ch", ["chirp", "perch", "chop"]),
      rw("fern", "🌿", "f er n", "f er n", ["fan", "firm", "term"]),
      rw("first", "🥇", "f er s t", "f ir s t", ["fist", "frost", "thirst"]),
      rw("third", "🥉", "th er d", "th ir d", ["bird", "thud", "thick"]),
    ],
  ],
  "read-compound": [
    [
      rw("hotdog", "🌭", "h o t d o g", "h o t | d o g", ["hot", "dog", "hilltop"]),
      rw("laptop", "💻", "l a p t o p", "l a p | t o p", ["lap", "top", "lipstick"]),
      rw("backpack", "🎒", "b a k p a k", "b a ck | p a ck", ["back", "pack", "bathtub"]),
      rw("lipstick", "💄", "l i p s t i k", "l i p | s t i ck", ["lip", "stick", "laptop"]),
      rw("sunset", "🌅", "s u n s e t", "s u n | s e t", ["sun", "set", "sunlit"]),
      rw("chopstick", "🥢", "ch o p s t i k", "ch o p | s t i ck", ["chop", "stick", "chipmunk"]),
    ],
    [
      rw("cupcake", "🧁", "k u p k ai k", "c u p | c a_e k", ["cup", "cake", "pancake"]),
      rw("pancake", "🥞", "p a n k ai k", "p a n | c a_e k", ["pan", "cake", "cupcake"]),
      rw("rainbow", "🌈", "r ai n b oa", "r ai n | b ow", ["rain", "bow", "raincoat"]),
      rw("snowman", "⛄", "s n oa m a n", "s n ow | m a n", ["snow", "man", "snowflake"]),
      rw("popcorn", "🍿", "p o p k or n", "p o p | c or n", ["pop", "corn", "acorn"]),
      rw("sailboat", "⛵", "s ai l b oa t", "s ai l | b oa t", ["sail", "boat", "sailing"]),
      rw("sunflower", "🌻", "s u n f l ow er", "s u n | f l ow er", ["sun", "flower", "sunset"]),
      rw("toothbrush", "🪥", "t oo th b r u sh", "t oo th | b r u sh", ["tooth", "brush", "toothpaste"]),
      rw("teapot", "🫖", "t ee p o t", "t ea | p o t", ["tea", "pot", "teacup"]),
      rw("cowboy", "🤠", "k ow b oi", "c ow | b oy", ["cow", "boy", "cowbell"]),
    ],
    [
      rw("rocket", "🚀", "r o k uh t", "r o ck | e t", ["rock", "pocket", "racket"]),
      rw("basket", "🧺", "b a s k uh t", "b a s | k e t", ["bucket", "blanket", "bask"]),
      rw("magnet", "🧲", "m a g n uh t", "m a g | n e t", ["net", "mug", "nugget"]),
      rw("pumpkin", "🎃", "p u m p k i n", "p u m p | k i n", ["pump", "napkin", "pumping"]),
      rw("dragon", "🐉", "d r a g uh n", "d r a g | o n", ["drag", "wagon", "drain"]),
      rw("robot", "🤖", "r oa b o t", "r o | b o t", ["rob", "bot", "rabbit"]),
      rw("lemon", "🍋", "l e m uh n", "l e m | o n", ["melon", "let", "lime"]),
      rw("melon", "🍈", "m e l uh n", "m e l | o n", ["lemon", "men", "mellow"]),
      rw("camel", "🐫", "k a m uh l", "c a m | e l", ["came", "comet", "camp"]),
      rw("tiger", "🐯", "t ie g er", "t i | g er", ["tag", "timer", "tug"]),
      rw("trumpet", "🎺", "t r u m p uh t", "t r u m | p e t", ["trunk", "puppet", "tram"]),
      rw("bucket", "🪣", "b u k uh t", "b u ck | e t", ["buck", "basket", "rocket"]),
      rw("helmet", "⛑️", "h e l m uh t", "h e l | m e t", ["help", "helm", "hello"]),
      rw("planet", "🪐", "p l a n uh t", "p l a n | e t", ["plan", "plant", "plane"]),
      rw("cactus", "🌵", "k a k t uh s", "c a c | t u s", ["cat", "catch", "cash"]),
      rw("seven", "7️⃣", "s e v uh n", "s e v | e n", ["even", "seen", "sent"]),
      rw("ticket", "🎟️", "t i k uh t", "t i ck | e t", ["tick", "pocket", "kit"]),
    ],
  ],
};

// ---------------------------------------------------------------------------
// Little words, sets 4 to 6 (Dolch first and second grade lists)
// ---------------------------------------------------------------------------

export interface SightWord2 {
  text: string;
  phrase: string;
}
const sw = (text: string, phrase: string): SightWord2 => ({ text, phrase });
export const SIGHT_WORDS_2: SightWord2[][] = [
  [
    sw("were", "we were late"), sw("could", "I could see it"), sw("from", "a gift from Gran"), sw("once", "once upon a time"),
    sw("any", "is there any cake"), sw("every", "every day"), sw("again", "do it again"), sw("put", "put it here"),
    sw("walk", "let's walk"), sw("know", "I know that"),
  ],
  [
    sw("two", "two cats"), sw("who", "who is that"), sw("your", "your turn"), sw("because", "because I can"),
    sw("does", "does it fit"), sw("been", "I have been there"), sw("many", "so many dogs"), sw("very", "very good"),
    sw("their", "their house"), sw("would", "I would like that"),
  ],
  [
    sw("always", "I always try"), sw("around", "turn around"), sw("before", "before bed"), sw("both", "both of us"),
    sw("buy", "buy some milk"), sw("pull", "pull the rope"), sw("wash", "wash your hands"), sw("which", "which one"),
    sw("write", "write your name"), sw("why", "why not"),
  ],
];
/** Real words that look like these. Only ever wrong choices. */
export const LOOKALIKES_2: Record<string, string[]> = {
  were: ["where", "wore"], could: ["cloud", "cold"], from: ["form", "frog"], once: ["one", "ounce"], any: ["many", "an"],
  every: ["very", "ever"], again: ["gain", "against"], put: ["but", "pot"], walk: ["talk", "wall"], know: ["now", "knew"],
  two: ["tow", "twig"], who: ["how", "why"], your: ["you", "our"], because: ["became", "beside"], does: ["dose", "goes"],
  been: ["bee", "bent"], many: ["may", "man"], very: ["every", "vary"], their: ["three", "the"], would: ["could", "world"],
  always: ["away", "all"], around: ["round", "ground"], before: ["become", "bored"], both: ["bath", "moth"],
  buy: ["boy", "bus"], pull: ["pill", "pal"], wash: ["was", "wish"], which: ["with", "rich"], write: ["white", "wrote"],
  why: ["way", "who"],
};
/** Words that sound the same as one of these, so they are never offered beside it. */
export const SOUNDS_SAME_2: Record<string, string[]> = {
  two: ["to", "too"], their: ["there", "they're"], would: ["wood"], buy: ["by", "bye"], which: ["witch"],
  write: ["right"], know: ["no"], your: ["you're"], been: ["bean"],
};

/** Sight words sets 1 to 3 (content.ts) and 4 to 6, flattened, for checking which words need no sounding out. */
export const SIGHT_1_TO_3 = [
  "the", "a", "i", "is", "to", "my", "go", "we", "see", "no", "he", "she", "was", "said", "you", "are", "they", "like",
  "of", "for", "have", "come", "some", "what", "where", "there", "one", "do", "here", "little",
];
export const SIGHT_4_TO_6 = SIGHT_WORDS_2.flat().map((x) => x.text);

// ---------------------------------------------------------------------------
// Things that appear in phrases, sentences and stories
// ---------------------------------------------------------------------------

export interface Thing {
  text: string;
  picture: string;
}
const things = (spec: string): Thing[] =>
  spec.split(" ").filter(Boolean).map((p) => {
    const [text, picture] = p.split(":");
    return { text, picture };
  });

/** Things a phrase can name. All short words a child can already read. `plural` is false when -s won't do. */
export const PHRASE_THINGS: (Thing & { plural: boolean })[] = [
  ...things(
    "cat:🐱 dog:🐶 pig:🐷 hen:🐔 bed:🛏️ bat:🦇 hat:🎩 map:🗺️ log:🪵 web:🕸️ bug:🐛 cup:🥤 van:🚐 rat:🐀 pen:🖊️ " +
    "cap:🧢 net:🥅 ant:🐜 duck:🦆 sock:🧦 ship:🚢 frog:🐸 drum:🥁 crab:🦀 nest:🪺 flag:🚩 sled:🛷 tent:⛺ " +
    "gift:🎁 clock:🕐 chick:🐥 lock:🔒 ring:💍 bell:🔔 king:🤴 nut:🥜"
  ).map((x) => ({ ...x, plural: true })),
  ...things("bus:🚌 fox:🦊 fish:🐟").map((x) => ({ ...x, plural: false })),
];

export type Ask = "who" | "what" | "where";
export interface StoryThing extends Thing {
  type: Ask;
}

const typed = (type: Ask, spec: string): StoryThing[] => things(spec).map((x) => ({ ...x, type }));

/** Sentence parts: who does it, where, and what they have. */
export const WHO = typed("who", "cat:🐱 dog:🐶 pig:🐷 hen:🐔 fox:🦊 duck:🦆 frog:🐸 bug:🐛 rat:🐀 bat:🦇 crab:🦀 goat:🐐 sheep:🐑 snail:🐌 seal:🦭 bee:🐝");
export const IN_PLACES = typed("where", "box:📦 bus:🚌 tent:⛺ van:🚐 nest:🪺 ship:🚢 cup:🥤 hat:🎩 boat:🚤 sock:🧦");
export const ON_PLACES = typed("where", "bed:🛏️ log:🪵 rock:🪨 sled:🛷 boat:🚤 bus:🚌 box:📦 train:🚆");
export const WHAT = typed("what", "hat:🎩 cap:🧢 map:🗺️ pen:🖊️ drum:🥁 flag:🚩 gift:🎁 sock:🧦 bell:🔔 ring:💍 cake:🎂 kite:🪁 bike:🚲 coat:🧥 seed:🌱 leaf:🍃");

// ---------------------------------------------------------------------------
// Little stories (decodable with everything taught up to here)
// ---------------------------------------------------------------------------

export interface Story {
  lines: string[];
  /** Everything a question can be about, as it is written in the story. */
  cast: StoryThing[];
  questions: { q: string; answer: string }[];
}

const cast = (spec: string): StoryThing[] =>
  spec.split(" ").filter(Boolean).map((p) => {
    const [type, text, picture] = p.split(":");
    return { text, picture, type: type as Ask };
  });

/** Three groups, one per level. The first: one of each kind of thing. Later: two of a kind, so details matter. */
export const STORIES: Story[][] = [
  [
    {
      lines: ["A dog ran to the park.", "He dug and dug.", "He found a bone!"],
      cast: cast("who:dog:🐶 where:park:🏞️ what:bone:🦴"),
      questions: [{ q: "Who ran to the park?", answer: "dog" }, { q: "Where did the dog run?", answer: "park" }, { q: "What did the dog dig up?", answer: "bone" }],
    },
    {
      lines: ["The hen has a red hat.", "She sat on her nest.", "The hat fell off!"],
      cast: cast("who:hen:🐔 what:hat:🎩 where:nest:🪺"),
      questions: [{ q: "Who has a red hat?", answer: "hen" }, { q: "Where did the hen sit?", answer: "nest" }, { q: "What fell off?", answer: "hat" }],
    },
    {
      lines: ["A cat sat in the van.", "The van went up a hill.", "The cat had fun."],
      cast: cast("who:cat:🐱 where:van:🚐"),
      questions: [{ q: "Who sat in the van?", answer: "cat" }, { q: "Where did the cat sit?", answer: "van" }],
    },
    {
      lines: ["A goat ate a coat.", "Then the goat had a nap on a rock.", "It was a big coat!"],
      cast: cast("who:goat:🐐 what:coat:🧥 where:rock:🪨"),
      questions: [{ q: "Who ate a coat?", answer: "goat" }, { q: "What did the goat eat?", answer: "coat" }, { q: "Where did the goat nap?", answer: "rock" }],
    },
    {
      lines: ["A bee sat on a rose.", "The bee hummed a song.", "Then it went home."],
      cast: cast("who:bee:🐝 where:rose:🌹 what:song:🎵"),
      questions: [{ q: "Who sat on a rose?", answer: "bee" }, { q: "What did the bee hum?", answer: "song" }],
    },
    {
      lines: ["A boy had a kite.", "The wind lifted it up, up, up!", "It got stuck in a tree."],
      cast: cast("who:boy:👦 what:kite:🪁 where:tree:🌳"),
      questions: [{ q: "Who had a kite?", answer: "boy" }, { q: "Where did the kite get stuck?", answer: "tree" }, { q: "What got stuck?", answer: "kite" }],
    },
    {
      lines: ["A snail went up a big rock.", "It was slow, slow, slow.", "At the top, it had a leaf."],
      cast: cast("who:snail:🐌 where:rock:🪨 what:leaf:🍃"),
      questions: [{ q: "Who went up the rock?", answer: "snail" }, { q: "What did the snail have at the top?", answer: "leaf" }],
    },
  ],
  [
    {
      lines: ["A frog sat on a log.", "A bug sat on a leaf.", "The frog jumped up.", "Now the frog has the bug!"],
      cast: cast("who:frog:🐸 who:bug:🐛 where:log:🪵 where:leaf:🍃"),
      questions: [{ q: "Where did the frog sit?", answer: "log" }, { q: "Who sat on a leaf?", answer: "bug" }],
    },
    {
      lines: ["The king lost his ring.", "A duck found it in a box.", "The duck gave it back to the king.", "The king gave the duck a cake."],
      cast: cast("who:king:🤴 who:duck:🦆 what:ring:💍 where:box:📦 what:cake:🎂"),
      questions: [
        { q: "Who found the ring?", answer: "duck" }, { q: "Where was the ring?", answer: "box" },
        { q: "What did the duck get?", answer: "cake" },
      ],
    },
    {
      lines: ["Meg and her dad went to the beach.", "Meg found a shell.", "Dad found a crab.", "The crab did not like Dad!"],
      cast: cast("who:Meg:👧 who:Dad:👨 where:beach:🏖️ what:shell:🐚 what:crab:🦀"),
      questions: [{ q: "What did Meg find?", answer: "shell" }, { q: "Who found a crab?", answer: "Dad" }, { q: "Where did they go?", answer: "beach" }],
    },
    {
      lines: ["The cat sat in a box.", "The dog sat on the bed.", "A rat ran past the box.", "The cat jumped out!"],
      cast: cast("who:cat:🐱 who:dog:🐶 who:rat:🐀 where:box:📦 where:bed:🛏️"),
      questions: [{ q: "Where did the dog sit?", answer: "bed" }, { q: "Who ran past the box?", answer: "rat" }],
    },
    {
      lines: ["Sam has a red bike.", "Pam has a kite.", "Sam rode to the park.", "Pam ran with her kite."],
      cast: cast("who:Sam:👦 who:Pam:👧 what:bike:🚲 what:kite:🪁 where:park:🏞️"),
      questions: [{ q: "What does Pam have?", answer: "kite" }, { q: "Who rode to the park?", answer: "Sam" }],
    },
    {
      lines: ["A seal swam in the sea.", "A shark swam past.", "The seal hid under a rock.", "The shark did not see it."],
      cast: cast("who:seal:🦭 who:shark:🦈 where:sea:🌊 where:rock:🪨"),
      questions: [{ q: "Who hid?", answer: "seal" }, { q: "Where did the seal hide?", answer: "rock" }],
    },
  ],
  [
    {
      lines: ["It was a hot day.", "Ben and his dog went to the lake.", "Ben swam, and the dog dug in the sand.", "Then they had a picnic under a tree."],
      cast: cast("who:Ben:👦 who:dog:🐶 where:lake:🏞️ where:tree:🌳"),
      questions: [
        { q: "Where did Ben and his dog go?", answer: "lake" }, { q: "Who dug in the sand?", answer: "dog" },
        { q: "Where did they have a picnic?", answer: "tree" },
      ],
    },
    {
      lines: ["Kim planted a seed in a pot.", "She put the pot in the sun.", "Each day, she gave it a drink.", "Soon a red rose came up!"],
      cast: cast("who:Kim:👧 what:seed:🌱 what:pot:🪴 what:rose:🌹 where:sun:☀️"),
      questions: [{ q: "What did Kim plant?", answer: "seed" }, { q: "What came up?", answer: "rose" }, { q: "Where did Kim put the pot?", answer: "sun" }],
    },
    {
      lines: ["Max lost his red sock.", "He hunted in his bed and in his box.", "At last, his cat came out.", "The cat had the sock!"],
      cast: cast("who:Max:👦 who:cat:🐱 what:sock:🧦 where:bed:🛏️ where:box:📦"),
      questions: [{ q: "Who had the sock?", answer: "cat" }, { q: "What was lost?", answer: "sock" }],
    },
    {
      lines: ["The owl sat in a tree at night.", "A rat ran on the path.", "The owl swooped down.", "But the rat hid in a hole!"],
      cast: cast("who:owl:🦉 who:rat:🐀 where:tree:🌳 where:hole:🕳️"),
      questions: [{ q: "Who sat in the tree?", answer: "owl" }, { q: "Where did the rat hide?", answer: "hole" }],
    },
    {
      lines: ["Dad made pancakes for lunch.", "Sam had three, and Meg had two.", "The dog got one that fell off the plate.", "Yum!"],
      cast: cast("who:Dad:👨 who:Sam:👦 who:Meg:👧 who:dog:🐶 what:pancakes:🥞 what:plate:🍽️"),
      questions: [{ q: "Who had three?", answer: "Sam" }, { q: "What did Dad make?", answer: "pancakes" }, { q: "Who got the one that fell?", answer: "dog" }],
    },
  ],
];

// ---------------------------------------------------------------------------
// Rhymes: words with their sounds, so "rhymes" means sounds the same at the end, not looks the same
// ---------------------------------------------------------------------------

/** Rhyming families, spelled the same way at the end (levels 1 and 2). */
export const RHYME_FAMILIES: string[][][] = [
  [
    ["cat", "hat", "bat", "mat", "sat", "rat"], ["pig", "dig", "big", "wig", "fig"], ["top", "hop", "mop", "pop", "shop", "stop"],
    ["sun", "run", "fun", "bun"], ["hen", "pen", "ten", "men"], ["ring", "king", "sing", "wing", "thing"],
    ["sock", "rock", "lock", "clock"], ["bug", "hug", "mug", "rug", "jug"], ["bed", "red", "fed", "sled"],
  ],
  [
    ["cake", "lake", "make", "bake", "snake"], ["nine", "line", "pine", "fine", "mine"], ["tree", "bee", "see", "free", "three"],
    ["rain", "train", "main", "pain", "chain"], ["night", "light", "right", "fight", "tight"], ["car", "star", "jar", "far"],
    ["goat", "coat", "boat", "float"], ["moon", "spoon", "soon", "noon"], ["bone", "cone", "stone"],
  ],
];
/**
 * Level 3: rhymes spelled differently (goat and note), and words that look like a rhyme but don't sound like one
 * (home and come). `looks` is that lookalike, when there is one.
 */
export const RHYME_TRICKY: { word: string; rhyme: string; looks?: string }[] = [
  { word: "goat", rhyme: "note" }, { word: "tree", rhyme: "sea" }, { word: "rain", rhyme: "lane" },
  { word: "night", rhyme: "kite" }, { word: "snail", rhyme: "whale" }, { word: "seed", rhyme: "bead" },
  { word: "home", rhyme: "foam", looks: "come" }, { word: "cave", rhyme: "wave", looks: "have" },
  { word: "cat", rhyme: "hat", looks: "what" }, { word: "bone", rhyme: "cone", looks: "one" },
  { word: "paid", rhyme: "made", looks: "said" }, { word: "go", rhyme: "no", looks: "do" },
  { word: "five", rhyme: "hive" }, { word: "hum", rhyme: "some" },
];

// ---------------------------------------------------------------------------
// Endings: -s, -ing, -ed in a sentence
// ---------------------------------------------------------------------------

export type Form = "s" | "ing" | "ed";
export interface Verb {
  base: string;
  /** Sounds and chunks of the base word. */
  sounds: string;
  graphemes: string;
  /** What follows the verb in the sentence. */
  rest: string;
  who: string[];
  /** Spelling changes: hop → hopping (double), bake → baking (drop the e). */
  change?: "double" | "drop-e";
  level: 1 | 3;
}
const verb = (base: string, sounds: string, graphemes: string, rest: string, who: string, level: 1 | 3 = 1, change?: Verb["change"]): Verb =>
  ({ base, sounds, graphemes, rest, who: who.split(","), level, ...(change ? { change } : {}) });

export const VERBS: Verb[] = [
  verb("jump", "j u m p", "j u m p", "on the bed", "the dog,the cat,Sam"),
  verb("kick", "k i k", "k i ck", "the box", "Sam,Meg,the boy"),
  verb("lick", "l i k", "l i ck", "the dish", "the dog,the cat"),
  verb("peck", "p e k", "p e ck", "at the seeds", "the hen"),
  verb("fish", "f i sh", "f i sh", "in the pond", "Dad,Sam,Gran"),
  verb("rest", "r e s t", "r e s t", "on a rock", "the seal,the frog,Gran"),
  verb("yell", "y e l", "y e ll", "at the fox", "the hen,Meg"),
  verb("help", "h e l p", "h e l p", "the hen", "Sam,Meg,the boy"),
  verb("pick", "p i k", "p i ck", "a plum", "Mum,Meg"),
  verb("hunt", "h u n t", "h u n t", "for bugs", "the frog,the bird"),
  verb("pack", "p a k", "p a ck", "a bag", "Mum,Dad"),
  verb("sniff", "s n i f", "s n i ff", "the cake", "the dog,the pig"),
  verb("fill", "f i l", "f i ll", "the cup", "Mum,Sam"),
  verb("mend", "m e n d", "m e n d", "the net", "Dad,Gran"),
  verb("splash", "s p l a sh", "s p l a sh", "in the pond", "the duck,Meg"),
  verb("play", "p l ai", "p l ay", "in the park", "Sam,Meg,the dog"),
  verb("hop", "h o p", "h o p", "on one leg", "Meg,the frog", 3, "double"),
  verb("nap", "n a p", "n a p", "in the sun", "the cat,the dog", 3, "double"),
  verb("skip", "s k i p", "s k i p", "to the shop", "Meg,Sam", 3, "double"),
  verb("hum", "h u m", "h u m", "a song", "Gran,Dad", 3, "double"),
  verb("drop", "d r o p", "d r o p", "the egg", "Sam,the boy", 3, "double"),
  verb("bake", "b ai k", "b a_e k", "a cake", "Mum,Gran", 3, "drop-e"),
  verb("skate", "s k ai t", "s k a_e t", "on the pond", "Meg,Sam", 3, "drop-e"),
  verb("smile", "s m ie l", "s m i_e l", "at Gran", "Mum,Dad", 3, "drop-e"),
  verb("wave", "w ai v", "w a_e v", "at the bus", "Meg,the boy", 3, "drop-e"),
];

const VOICELESS = new Set(["p", "t", "k", "f", "s", "sh", "ch", "th"]);
const HISSING = new Set(["s", "z", "sh", "ch"]);

/** A verb with an ending, as a word: its spelling, sounds and chunks. */
export function formOf(v: Verb, form: Form): Word & { graphemes: string[] } {
  const sounds = v.sounds.split(" ");
  const chunks = v.graphemes.split(" ");
  const last = sounds[sounds.length - 1];
  if (form === "s") {
    if (HISSING.has(last)) return { text: `${v.base}es`, picture: "", sounds: [...sounds, "uh", "z"], graphemes: [...chunks, "e", "s"] };
    const voiced = !VOICELESS.has(last);
    return { text: `${v.base}s`, picture: "", sounds: [...sounds, voiced ? "z" : "s"], graphemes: [...chunks, "s"] };
  }
  // Doubling (hop → hopp-) and dropping the e (bake → bak-) only happen before -ing and -ed.
  let stem = chunks;
  const stemSounds = sounds;
  if (v.change === "double") stem = [...chunks.slice(0, -1), chunks[chunks.length - 1].repeat(2)];
  // The split pair a_e becomes a plain a that still says its name: bake, baking.
  if (v.change === "drop-e") stem = chunks.map((g) => g.replace(/_e$/, ""));
  const text = spell(stem);
  if (form === "ing") return { text: `${text}ing`, picture: "", sounds: [...stemSounds, "i", "ng"], graphemes: [...stem, "i", "ng"] };
  // -ed says "id" after t and d (rested), t after a hissing or popping sound (jumped), and d after the rest (played).
  if (last === "t" || last === "d") return { text: `${text}ed`, picture: "", sounds: [...stemSounds, "uh", "d"], graphemes: [...stem, "e", "d"] };
  return { text: `${text}ed`, picture: "", sounds: [...stemSounds, VOICELESS.has(last) ? "t" : "d"], graphemes: [...stem, "ed"] };
}

/** The sentence a verb sits in, with a gap where the verb goes. The first words tell you which ending fits. */
export function frameOf(form: Form, v: Verb, who: string): { before: string; after: string } {
  const before = form === "s" ? `Every day, ${who}` : form === "ing" ? `Now ${who} is` : `Last week, ${who}`;
  return { before, after: `${v.rest}.` };
}

// ---------------------------------------------------------------------------
// Which sentence makes sense?
// ---------------------------------------------------------------------------

/** Someone, doing something, to something that can't do it back. Swapping them turns it into nonsense. */
export interface OrderSentence {
  who: string;
  does: string;
  what: string;
  /** Said after `what`, at level 2 and up: "in the park". */
  where?: string;
}
const os = (who: string, does: string, what: string, where?: string): OrderSentence => ({ who, does, what, ...(where ? { where } : {}) });
export const ORDER_SENTENCES: OrderSentence[] = [
  os("the dog", "digs up", "a bone", "in the park"),
  os("the cat", "naps on", "the bed", "at night"),
  os("the hen", "pecks", "the corn", "on the farm"),
  os("the pig", "eats", "the cake", "in the mud"),
  os("the goat", "eats", "the coat", "on the hill"),
  os("the boy", "kicks", "the can", "down the road"),
  os("the girl", "reads", "the note", "in bed"),
  os("the fish", "swims in", "the pond", "every day"),
  os("the bird", "sings in", "the tree", "in the spring"),
  os("Mum", "bakes", "a cake", "for lunch"),
  os("the cow", "eats", "the hay", "in the barn"),
  os("Dad", "drives", "the van", "to the shop"),
  os("the duck", "swims in", "the lake", "with her chicks"),
  os("the owl", "sleeps in", "the tree", "every day"),
  os("Sam", "rides", "his bike", "to the park"),
  os("the dog", "drinks", "the milk", "in the rain"),
  os("the cat", "licks", "the dish", "after lunch"),
];

// ---------------------------------------------------------------------------
// The word list: every other word the texts use, with its sounds, so decoding can be checked
// ---------------------------------------------------------------------------

const lex = (text: string, sounds: string, graphemes: string): Word & { graphemes: string[] } =>
  ({ text, picture: "", sounds: sounds.split(" "), graphemes: graphemes.split(" ").filter((g) => g !== "|") });

/**
 * Short words read one letter (or one sh, ch, th, ck or double letter) per sound, with short vowels.
 * Written out here so that nothing with a vowel team or a magic e can sneak in as "plain".
 */
export const PLAIN = (
  "ran dug and fun sat in on up fell off hot had got dig big wig fig hop mop pop shop stop run bun men hug mug rug " +
  "jug fed red mat bat rat hat cat pig top sun hen pen ten sock rock lock clock bug bed sled sing wing thing ring " +
  "king hill went it at an then that this with did not past hid his him can but much lost duck box fox van cup log " +
  "frog nest tent ship map flag gift drum crab bell net cap dog web pet ant chick fish nut bus sand swam swim dad " +
  "mum gran sam meg pam ben kim max jen lunch path pond plum dish rest jump kick lick peck yell help pick hunt pack " +
  "sniff fill mend splash hop nap skip hum drop bag egg leg can cash catch kit tick tag tug men let get set lap " +
  "lip chop back stick pump drag rob plan pan man glad last mud sit plant"
).split(" ").filter(Boolean);

function plainWord(text: string): Word & { graphemes: string[] } {
  const chunks = text.match(/tch|sh|ch|th|ck|ng|ll|ss|ff|zz|gg|[a-z]/g) ?? [];
  const sound: Record<string, string> = { c: "k", ck: "k", ll: "l", ss: "s", ff: "f", zz: "z", gg: "g", x: "k+s", tch: "ch" };
  return { text, picture: "", sounds: chunks.map((g) => sound[g] ?? g), graphemes: chunks };
}

/** Words that are not plain, written out by hand. */
const EXTRA = [
  lex("has", "h a z", "h a s"), lex("as", "a z", "a s"), lex("hers", "h er z", "h er s"),
  lex("her", "h er", "h er"), lex("under", "u n d er", "u n d er"), lex("hums", "h u m z", "h u m s"),
  lex("hummed", "h u m d", "h u mm ed"), lex("jumped", "j u m p t", "j u m p ed"), lex("lifted", "l i f t uh d", "l i f t e d"),
  lex("planted", "p l a n t uh d", "p l a n t e d"), lex("hunted", "h u n t uh d", "h u n t e d"),
  lex("swooped", "s w oo p t", "s w oo p ed"), lex("stuck", "s t u k", "s t u ck"),
  lex("found", "f ow n d", "f ou n d"), lex("down", "d ow n", "d ow n"), lex("now", "n ow", "n ow"),
  lex("out", "ow t", "ou t"), lex("slow", "s l oa", "s l ow"), lex("soon", "s oo n", "s oo n"),
  lex("night", "n ie t", "n igh t"), lex("day", "d ai", "d ay"), lex("each", "ee ch", "ea ch"), lex("sea", "s ee", "s ea"),
  lex("see", "s ee", "s ee"), lex("week", "w ee k", "w ee k"), lex("seeds", "s ee d z", "s ee d s"),
  lex("ate", "ai t", "a_e t"), lex("gave", "g ai v", "g a_e v"), lex("made", "m ai d", "m a_e d"),
  lex("came", "k ai m", "c a_e m"), lex("rode", "r oa d", "r o_e d"), lex("lake", "l ai k", "l a_e k"),
  lex("plate", "p l ai t", "p l a_e t"), lex("hole", "h oa l", "h o_e l"), lex("rose", "r oa z", "r o_e s"),
  lex("home", "h oa m", "h o_e m"), lex("kite", "k ie t", "k i_e t"), lex("bike", "b ie k", "b i_e k"),
  lex("cake", "k ai k", "c a_e k"), lex("bone", "b oa n", "b o_e n"), lex("note", "n oa t", "n o_e t"),
  lex("drives", "d r ie v z", "d r i_e v s"), lex("rides", "r ie d z", "r i_e d s"), lex("bakes", "b ai k s", "b a_e k s"),
   lex("tree", "t r ee", "t r ee"), lex("bee", "b ee", "b ee"), lex("sheep", "sh ee p", "sh ee p"),
  lex("seal", "s ee l", "s ea l"), lex("leaf", "l ee f", "l ea f"), lex("beach", "b ee ch", "b ea ch"),
  lex("goat", "g oa t", "g oa t"), lex("coat", "k oa t", "c oa t"), lex("boat", "b oa t", "b oa t"),
  lex("road", "r oa d", "r oa d"), lex("train", "t r ai n", "t r ai n"), lex("rain", "r ai n", "r ai n"),
  lex("snail", "s n ai l", "s n ai l"), lex("hay", "h ai", "h ay"), lex("eat", "ee t", "ea t"), lex("eats", "ee t s", "ea t s"),
  lex("reads", "r ee d z", "r ea d s"), lex("sleeps", "s l ee p s", "s l ee p s"), lex("owl", "ow l", "ow l"),
  lex("boy", "b oi", "b oy"), lex("cow", "k ow", "c ow"), lex("park", "p ar k", "p ar k"), lex("shark", "sh ar k", "sh ar k"),
  lex("farm", "f ar m", "f ar m"), lex("barn", "b ar n", "b ar n"), lex("corn", "k or n", "c or n"),
  lex("bird", "b er d", "b ir d"), lex("girl", "g er l", "g ir l"), lex("sings", "s i ng z", "s i ng s"),
  lex("digs", "d i g z", "d i g s"), lex("naps", "n a p s", "n a p s"), lex("pecks", "p e k s", "p e ck s"),
  lex("kicks", "k i k s", "k i ck s"), lex("swims", "s w i m z", "s w i m s"), lex("sits", "s i t s", "s i t s"),
  lex("chicks", "ch i k s", "ch i ck s"), lex("grass", "g r a s", "g r a ss"), lex("picnic", "p i k n i k", "p i c | n i c"),
  lex("pancakes", "p a n k ai k s", "p a n | c a_e k s"), lex("three", "th r ee", "th r ee"), lex("yum", "y u m", "y u m"),
  lex("drink", "d r i ng k", "d r i n k"), lex("after", "a f t er", "a f t er"), lex("drinks", "d r i ng k s", "d r i n k s"), lex("song", "s o ng", "s o ng"), lex("wind", "w i n d", "w i n d"),
  lex("pot", "p o t", "p o t"), lex("baby", "b ai b ee", "b a | b y"), lex("leg", "l e g", "l e g"),
  lex("hill", "h i l", "h i ll"), lex("dish", "d i sh", "d i sh"), lex("seed", "s ee d", "s ee d"),
  lex("ring", "r i ng", "r i ng"), lex("shell", "sh e l", "sh e ll"), lex("bugs", "b u g z", "b u g s"),
  lex("cats", "k a t s", "c a t s"), lex("find", "f ie n d", "f i n d"), lex("hide", "h ie d", "h i_e d"),
  lex("make", "m ai k", "m a_e k"), lex("spring", "s p r i ng", "s p r i ng"),
  // Rhymes
  lex("line", "l ie n", "l i_e n"), lex("fine", "f ie n", "f i_e n"), lex("mine", "m ie n", "m i_e n"),
  lex("free", "f r ee", "f r ee"), lex("main", "m ai n", "m ai n"), lex("pain", "p ai n", "p ai n"),
  lex("right", "r ie t", "r igh t"), lex("fight", "f ie t", "f igh t"), lex("tight", "t ie t", "t igh t"),
  lex("jar", "j ar", "j ar"), lex("far", "f ar", "f ar"), lex("float", "f l oa t", "f l oa t"), lex("noon", "n oo n", "n oo n"),
  lex("cone", "k oa n", "c o_e n"), lex("stone", "s t oa n", "s t o_e n"), lex("lane", "l ai n", "l a_e n"),
  lex("bead", "b ee d", "b ea d"), lex("foam", "f oa m", "f oa m"), lex("hive", "h ie v", "h i_e v"),
  lex("paid", "p ai d", "p ai d"), lex("cave", "k ai v", "c a_e v"),
];

/** How the little words used as rhyme lookalikes sound (they are read by sight, not sounded out). */
export const SIGHT_SOUNDS: Record<string, string[]> = {
  come: ["k", "u", "m"], have: ["h", "a", "v"], one: ["w", "u", "n"], said: ["s", "e", "d"], do: ["d", "oo"],
  no: ["n", "oa"], go: ["g", "oa"], what: ["w", "o", "t"], some: ["s", "u", "m"], see: ["s", "ee"],
};

/** Words that need no sounding out: sets 1 to 6, plus "I" in a sentence and the question words. */
export const NO_SOUNDING = new Set([...SIGHT_1_TO_3, ...SIGHT_4_TO_6]);

/** Every word with its sounds and chunks: decodable words, verb forms, the hand-written list and plain words. */
export function lexicon(): Map<string, Word & { graphemes: string[] }> {
  const out = new Map<string, Word & { graphemes: string[] }>();
  const put = (x: Word & { graphemes: string[] }) => {
    if (!out.has(x.text)) out.set(x.text, x);
  };
  for (const x of EXTRA) put(x);
  for (const x of [...READABLE_WORDS, ...FOUR_SOUND_WORDS, ...DIGRAPH_WORDS]) put({ ...x, graphemes: graphemesOf(x) });
  for (const x of Object.values(DECODE_WORDS).flat(2)) put(x);
  for (const v of VERBS) {
    put({ text: v.base, picture: "", sounds: v.sounds.split(" "), graphemes: v.graphemes.split(" ") });
    for (const f of ["s", "ing", "ed"] as Form[]) put(formOf(v, f));
  }
  for (const text of PLAIN) put(plainWord(text));
  // Phrases say "2 cats": the s says s after a quiet sound (cats) and z after the rest (dogs).
  for (const x of PHRASE_THINGS.filter((t) => t.plural)) {
    const one = out.get(x.text);
    if (!one) continue;
    const quiet = ["p", "t", "k", "f", "th"].includes(one.sounds[one.sounds.length - 1]);
    put({ text: `${x.text}s`, picture: "", sounds: [...one.sounds, quiet ? "s" : "z"], graphemes: [...one.graphemes, "s"] });
  }
  return out;
}

/** The lowercase words of a text, without punctuation. */
export const wordsOf = (text: string): string[] =>
  text.toLowerCase().replace(/[^a-z' ]+/g, " ").split(" ").filter(Boolean);
