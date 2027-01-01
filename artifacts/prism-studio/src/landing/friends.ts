// Nora's friends: who they are, and what a parent can read about the habit each of them has: why children do it, what helps at
// home, and when to ask someone. Every sentence of the advice comes from the pages listed with it. Checked January 1, 2027.
import { GROUND } from "../lib/ground.ts";
import type { SpeciesKey } from "../lib/types.ts";

export type HabitOf = "hank" | "viv" | "deb" | "jeff";
export const NAMES: HabitOf[] = ["hank", "viv", "deb", "jeff"];
/** The ground of their stripe, and their name in a save (beads/species.ts). */
export const LOOK: Record<HabitOf, { ground: string; who: SpeciesKey }> = {
  hank: { ground: GROUND.sun, who: "bibo" },
  viv: { ground: GROUND.pink, who: "lumi" },
  deb: { ground: GROUND.sky, who: "mochi" },
  jeff: { ground: GROUND.green, who: "pip" },
};

/** What each of them always does. */
export const DOES: Record<HabitOf, string> = {
  hank: "Hank counts everything from\u00a0one.",
  viv: "Viv reads the first letter and\u00a0guesses.",
  deb: "Deb mixes up b\u00a0and\u00a0d.",
  jeff: "Jeff answers before he counts.",
};

export interface Advice {
  /** Why children do this. */
  why: string;
  /** Three things to try. */
  helps: [title: string, text: string][];
  /** When to talk to the teacher, for the habits where the sources say so. */
  ask?: string;
  from: [name: string, url: string][];
}

export const ADVICE: Record<HabitOf, Advice> = {
  deb: {
    why: "They are the same shape, turned around. Most children write some letters backwards while they learn, and most have stopped by the end of second grade.",
    helps: [
      ["One letter at a time", "Start with b. Leave d alone until b is easy."],
      ["Write it big", "In sand, on a steamed-up window, in the air. Say its sound while you write."],
      ["The bat, then the ball", "For b, the straight line comes first and the round part after it: the bat, then the ball."],
    ],
    ask: "Still happening a lot at the end of second grade? Talk to the teacher. On its own it doesn't mean dyslexia.",
    from: [["Understood", "https://www.understood.org/articles/faqs-about-reversing-letters-writing-letters-backwards-and-dyslexia"]],
  },
  viv: {
    why: "Frog starts like fish, so she says fish. Many beginning readers do this: they know some of the letters, and guess the rest.",
    helps: [
      ["Read all the way through", "“You're right, it starts like fish. Now say every sound: f,\u00a0r,\u00a0o,\u00a0g.”"],
      ["Look at the picture last", "Cover it while your child reads. Then use it to check."],
      ["Change one letter", "Write mat. Make it sat, then sag, then sap, and read each one."],
    ],
    ask: "Most children sound out whole words by the end of first grade. If yours doesn't yet, ask the school for help.",
    from: [
      ["Reading Rockets", "https://www.readingrockets.org/topics/activities/articles/reading-tips-parents-first-graders"],
      ["Tennessee Center for Dyslexia", "https://dyslexia.mtsu.edu/wp-content/uploads/sites/25/2024/08/decoding_tips.pdf"],
      ["Linnea Ehri, American Educator", "https://files.eric.ed.gov/fulltext/EJ1394529.pdf"],
    ],
  },
  hank: {
    why: "Five and three more, and he starts again at one. Every child adds like this at first. Going on from five is quicker, but he has to keep the five in his head. Many children manage that at about six.",
    helps: [
      ["Hide the five", "Put five under your hand and three next to it. Say “five”, and count on together: six, seven, eight."],
      ["Play a board game", "On square three, roll a four: four, five, six, seven. That is counting on."],
      ["Start somewhere else", "On the stairs or in the car, start at six instead of one. What comes next?"],
    ],
    from: [
      ["Education Endowment Foundation", "https://educationendowmentfoundation.org.uk/early-years/counting-on"],
      ["Learning Trajectories", "https://www.learningtrajectories.org/documents/1580164968393.pdf"],
      ["State of Victoria, Australia", "https://www.vic.gov.au/how-build-your-childs-numeracy-skills-birth-grade-2"],
    ],
  },
  jeff: {
    why: "“Nine!” There are six. Young children don't know yet that the last number they count is the answer. So when you ask how many, some count again, and some just guess.",
    helps: [
      ["Touch each one", "One touch, one number. Children count better when they point, or move each thing to the side."],
      ["Say the last number again", "Count six grapes together, draw a ring around them with your finger, and say it: “Six.”"],
      ["Guess, then count", "“I say seven. What do you say? Let's count.” Now the guess is part of the game."],
    ],
    from: [
      ["US Department of Education", "https://ies.ed.gov/ncee/wwc/Docs/practiceguide/early_math_pg_111313.pdf"],
      ["Alibali and DiRusso, 1999", "https://sciencedirect.com/science/article/pii/S0885201499800173"],
      ["Education Endowment Foundation", "https://educationendowmentfoundation.org.uk/early-years/evidence-store/early-mathematics/teaching-association-between-number-and-quantity"],
    ],
  },
};
