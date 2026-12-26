// What a child knows, in words a parent reads at a glance. No screen code, so it can be tested.
import { FIRST_SET, LETTERS, NUMBERS } from "../session/content.ts";
import { isRemembered, isSolid, LADDERS, type Progress, type SkillId, type SkillState, type Strand } from "../session/engine.ts";

export type Standing = "remembered" | "solid" | "learning" | "not-started";

export const STRANDS: { id: Strand; label: string; tone: string; tint: string }[] = [
  { id: "math", label: "Math", tone: "bg-sky", tint: "bg-sky-tint" },
  { id: "read", label: "Sounds & reading", tone: "bg-coral", tint: "bg-coral-tint" },
  { id: "write", label: "Writing", tone: "bg-sun", tint: "bg-sun-tint" },
];

export interface SkillWords {
  /** What it is, in a parent's words. */
  name: string;
  /** One line on what the child does. */
  about: string;
}

const letterList = (forms: { letter: string }[]) => forms.map((f) => f.letter).join(", ");

/** Every skill the tutor teaches. Typed by SkillId, so a skill added to the engine must be named here. */
export const SKILL_WORDS: Record<SkillId, SkillWords> = {
  // Math
  count: { name: "Counting things one by one", about: "Touching each thing once and saying how many, up to 10." },
  subitize: { name: "Seeing how many at a glance", about: "Dots flash up for a moment, like dice or a ten frame: how many, without counting?" },
  compare: { name: "Telling which group has more", about: "Which has more, or fewer, even when the smaller group is spread out. Later with numbers up to 20." },
  "one-more": { name: "One more than a number", about: "What comes next: with dots, then with the dots hidden, then just the number, up to 20." },
  "one-less": { name: "One less than a number", about: "What comes before, the same way: dots, then hidden, then just the number." },
  "add-see": { name: "Adding two groups they can see", about: "Putting two groups together, up to 10." },
  "count-20": { name: "Counting past ten", about: "A full ten and some more: the numbers 11 to 20." },
  "add-cover": { name: "Adding when one group is hidden", about: "One group is under a cup, so they count on from it instead of from one." },
  "take-see": { name: "Taking away", about: "Some go away while they watch: how many are left? Up to 10." },
  "bonds-5": { name: "Making five", about: "A frame of five is partly filled: how many more to fill it?" },
  "take-cover": { name: "Taking away when some are hidden", about: "Some hop out of a cup: how many are still inside? They count back." },
  "bonds-10": { name: "Making ten", about: "A frame of ten is partly filled: how many more to fill it?" },
  "make-ten": { name: "Adding past ten", about: "Sums like 8 + 5: fill a ten first, then add what's left." },
  // Sounds and reading
  "sounds-2": { name: "Hearing the two sounds in a short word", about: "One tap for each sound they hear in words like bee and shoe." },
  "first-sound": { name: "Hearing the first sound", about: "Which picture starts with the same sound? Listening only, no letters yet." },
  "first-letter": { name: "Matching a word's first sound to its letter", about: "Picking the letter a picture's word starts with." },
  "sounds-3": { name: "Hearing three or four sounds in a word", about: "One tap for each sound in words like cat, fish and frog." },
  "last-sound": { name: "Hearing the last sound", about: "Which picture ends with the same sound?" },
  "read-word": { name: "Reading short words on their own", about: "Sounding out words like cat, sun and dog, then finding the picture." },
  "sight-words": { name: "Knowing common words by sight", about: "Small words like the, said and was. They hear one and find it written." },
  digraph: { name: "Two letters, one sound", about: "Hearing sh, ch and th at the start of words like ship and chick, and picking those two letters." },
  "read-digraph": { name: "Reading words with sh, ch, th or ck", about: "Words like ship, fish, bath and duck." },
  "read-blend": { name: "Reading words with two consonants together", about: "Words like frog, drum, hand and stop." },
  // Writing
  "write-letter": { name: "Writing letters: set 1", about: `The letters ${letterList(LETTERS.slice(0, FIRST_SET))}, starting in the right place and going the right way.` },
  "write-letter-2": { name: "Writing letters: set 2", about: `The trickier letters: ${letterList(LETTERS.slice(FIRST_SET))}.` },
  "write-number": { name: "Writing numbers", about: `The numbers ${NUMBERS.map((f) => f.letter).sort().join(", ")}, the right way round.` },
  // Grade 1-2 writing
  "write-capital": { name: "Writing capital letters", about: "All 26 capitals from the top: first with dots to follow, then from memory with only a start dot." },
  "write-sound": { name: "Writing the letter for a sound", about: "They hear a sound, like mmm, find the letter that makes it, then write it." },
  "spell-cvc": { name: "Spelling short words", about: "Words like cat and sun: one sound in each box, then on a full alphabet." },
  "sentence-build": { name: "Building a sentence", about: "Putting word cards in order, with a capital letter first and a full stop at the end." },
  "spell-digraph": { name: "Spelling words with sh, ch, ck and blends", about: "Words like ship and duck, where two letters make one sound, and words like frog and drum." },
  "sentence-fix": { name: "Fixing capitals and full stops", about: "Spotting what's wrong in a sentence: a missing capital, a missing full stop, or a small i." },
  "spell-tricky": { name: "Spelling tricky words", about: "Common words that don't spell the way they sound, like said, was and they." },
  "look-cover-write": { name: "Look, cover, write", about: "They see a word for a few seconds, it is covered, and they spell it from memory." },
  "spell-long": { name: "Spelling long vowel sounds", about: "Choosing the right spelling of words like kite, snake, goat and sheep." },
  "missing-word": { name: "Choosing the missing word", about: "Which word fits the gap? First by meaning, then the right form, then words that sound alike." },
  // Grade 1-2 math
  doubles: { name: "Doubles and near doubles", about: "Sums like 6 + 6, then 6 + 7: a double and one more." },
  "add-20": { name: "Counting on from the bigger number", about: "Sums like 3 + 9: keep the bigger number in their head and count on from it." },
  "take-20": { name: "Taking away from the teens", about: "Like 14 take away 6, with two ten frames: count back, or take from the ten." },
  "missing-part": { name: "Finding the missing number", about: "Like 3 and how many more make 8? Finding the part that is missing." },
  "word-problem": { name: "Story problems", about: "They hear a short story, like 6 birds and 3 fly away, and work out if it adds or takes away." },
  "tens-ones": { name: "Tens and ones", about: "Reading and building numbers up to 99 with sticks of ten and loose ones." },
  "compare-100": { name: "Comparing bigger numbers", about: "Which is bigger, 38 or 52? The tens decide, not the ones." },
  "skip-count": { name: "Counting by 2s, 5s and 10s", about: "What comes next in 10, 20, 30, or 5, 10, 15? Later from numbers like 13." },
  "ten-more": { name: "Ten more and ten less", about: "What is 10 more than 47? Only the tens change." },
  shapes: { name: "Shapes and their sides", about: "Naming circles, triangles, squares and more, even turned around, and counting sides." },
  clock: { name: "Telling the time", about: "Reading and setting a clock to the hour and the half hour." },
  "add-2digit": { name: "Adding bigger numbers", about: "Sums like 34 + 25 and 38 + 25 with tens and ones, making a new ten when needed." },
  coins: { name: "Counting money", about: "Pennies, nickels and dimes: how many cents altogether?" },
  "take-2digit": { name: "Taking away bigger numbers", about: "Like 52 take away 17, breaking a ten into ones when there aren't enough." },
  // Grade 1-2 reading
  "read-ng-nk": { name: "Words ending in ng, nk, ll and ss", about: "Reading words like ring, think, bell and dress, and telling ng from nk." },
  "read-phrase": { name: "Reading short phrases", about: "Reading “2 cats and a hen” and finding the picture that shows it." },
  "read-magic-e": { name: "The magic e", about: "An e at the end changes the vowel: kit becomes kite, and cub becomes cube." },
  "sight-words-2": { name: "Knowing more words by sight: set 2", about: "Common words that don't sound out, like were, because, their and would." },
  "read-teams-1": { name: "Vowel teams: ee, ea, ai, ay, oa, ow", about: "Two letters making one long sound, in words like sheep, leaf, rain and goat." },
  "read-sentence": { name: "Reading a sentence for meaning", about: "Reading one sentence and answering who, what or where." },
  "read-teams-2": { name: "Vowel teams: igh, oo, ou, ow, oi, oy", about: "Words like night, moon, cloud, cow, coin and boy." },
  "read-r-vowels": { name: "Vowels with an r: ar, or, er, ir, ur", about: "Words like car, fork, fern, bird and surf, where the r changes the vowel." },
  "read-rhyme": { name: "Rhyming words", about: "Which word rhymes? By sound, not looks: home rhymes with foam, not come." },
  "read-suffix": { name: "Word endings: s, ing and ed", about: "Choosing jumps, jumping or jumped to fit a sentence, including hopping and baking." },
  "read-compound": { name: "Reading longer words in parts", about: "Words made of two parts, like cupcake and rainbow, and words like rocket and magnet." },
  "read-order": { name: "Sentences that make sense", about: "Three sentences with the same words: which one makes sense, and which is jumbled?" },
  "read-story": { name: "Reading a short story", about: "Reading three or four sentences and answering a question about what happened." },
};

/** A skill the dashboard has no words for (an old save, say) still gets a readable name. */
export function skillWords(skill: SkillId | string): string {
  const known = (SKILL_WORDS as Record<string, SkillWords | undefined>)[skill];
  if (known) return known.name;
  const plain = skill.replace(/[-_]+/g, " ").replace(/\s*\d+$/, "").trim();
  return plain.charAt(0).toUpperCase() + plain.slice(1);
}

export function skillAbout(skill: SkillId | string): string | null {
  return (SKILL_WORDS as Record<string, SkillWords | undefined>)[skill]?.about ?? null;
}

export function standingOf(s: SkillState | undefined): Standing {
  if (!s || s.recent.length === 0) return "not-started";
  if (isRemembered(s)) return "remembered";
  if (isSolid(s)) return "solid";
  return "learning";
}

export const STANDING_WORDS: Record<Standing, { label: string; chip: string }> = {
  remembered: { label: "Remembered", chip: "bg-mint text-ink" },
  solid: { label: "Got it", chip: "bg-mint-tint text-ink" },
  learning: { label: "Still learning", chip: "bg-sun-tint text-ink" },
  "not-started": { label: "Not started", chip: "bg-mist text-ink-2" },
};

/** One line under the skill: what happens next, in days. */
export function nextCheck(s: SkillState | undefined, today: number): string | null {
  if (!s || s.recent.length === 0) return null;
  if (s.step >= 1) {
    const later = s.step === 1 ? "once" : `${s.step} times`;
    return `Remembered ${later} on a later day.${dueWords(s.due, today, " Next check")}`;
  }
  if (s.step === 0) return `Right on their own a few times.${dueWords(s.due, today, " Checking it again")}`;
  const tries = s.recent.length;
  const right = s.recent.filter((e) => e.ok).length;
  return `${right} of the last ${tries} right on the first try.`;
}

function dueWords(due: number | null, today: number, lead: string): string {
  if (due === null) return "";
  const days = due - today;
  if (days <= 0) return `${lead} tonight.`;
  if (days === 1) return `${lead} tomorrow.`;
  return `${lead} in ${days} days.`;
}

export interface StrandSummary {
  strand: Strand;
  skills: { id: SkillId; words: string; about: string | null; standing: Standing; detail: string | null }[];
  /** Skills that are solid or remembered. */
  known: number;
}

export function summarize(progress: Progress, today: number): StrandSummary[] {
  return STRANDS.map(({ id }) => {
    const skills = LADDERS[id].map((skill) => {
      const s = progress[skill];
      return { id: skill, words: skillWords(skill), about: skillAbout(skill), standing: standingOf(s), detail: nextCheck(s, today) };
    });
    return { strand: id, skills, known: skills.filter((k) => k.standing === "solid" || k.standing === "remembered").length };
  });
}

/** Nights played in the seven days ending today. */
export function nightsThisWeek(nights: number[], today: number): number {
  return new Set(nights.filter((n) => n > today - 7 && n <= today)).size;
}
