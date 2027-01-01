// The pages to print on /b-and-d. tools/sheets draws them and saves them in public/sheets, by these names.
export interface Sheet {
  file: string;
  /** What a parent calls it. */
  name: string;
  /** What is on it. */
  alt: string;
}

/** In the order a child gets them, after the one for the wall. */
export const B_AND_D: Sheet[] = [
  { file: "b-and-d-poster", name: "For the wall", alt: "A b and d poster. The word bed is a bed: b is its first post and d is its last, and Deb the cat is asleep in between." },
  { file: "trace-b-worksheet", name: "Trace b", alt: "A page to trace the letter b. First the bat, then the ball, in 20 numbered beads. Then b in bat, ball and bed." },
  { file: "find-b-worksheet", name: "Find b", alt: "A page full of beads with b and d. The b's are the way to bed for Deb." },
  { file: "trace-d-worksheet", name: "Trace d", alt: "A page to trace the letter d. First the drum, then the stick, in 20 numbered beads. Then d in dog, duck and dad." },
  { file: "b-or-d-worksheet", name: "b or d?", alt: "Is it b or d? Eight pictures and their words without the first letter: bus, dog, duck, bee, drum, ball, bat and door." },
  { file: "color-b-and-d-worksheet", name: "Color", alt: "A page to color by letter: b is red and d stays white, and then there is a cat in Nora's dream." },
];
export const PDF = "b-and-d-worksheets.pdf";

/** Where what they do comes from. Checked January 1, 2027. */
export const B_AND_D_FROM: [name: string, url: string][] = [
  ["Understood", "https://www.understood.org/articles/faqs-about-reversing-letters-writing-letters-backwards-and-dyslexia"],
  ["Old Dominion University", "http://ttac.odu.edu/Articles/reversing.html"],
  ["Lexia", "https://www.lexialearningresources.com/athome/core5/ll/phonics/LL_P_Reversible_Letters_b_d_p.pdf"],
];
