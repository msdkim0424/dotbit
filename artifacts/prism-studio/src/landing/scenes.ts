// /which: what a parent says every day, and what each of Nora's friends would do then. They do at home what they do with
// letters and numbers: Hank starts again, Viv goes by how it begins, Deb turns it round, and Jeff is first.
import { SITE } from "../pages.ts";
import type { HabitOf } from "./friends.ts";

export const SCENES: { say: string; then: [who: HabitOf, does: string][] }[] = [
  {
    say: "Shoes on, please.",
    then: [
      ["jeff", "Already outside. In socks."],
      ["hank", "The sock feels funny. Start again."],
      ["deb", "On the wrong feet."],
      ["viv", "“Shop!” Gets a bag."],
    ],
  },
  {
    say: "How many grapes would you like?",
    then: [
      ["viv", "“Green ones!”"],
      ["deb", "“How many would you like?”"],
      ["jeff", "“Nine!” There are six."],
      ["hank", "Counts, eats one, counts again."],
    ],
  },
  {
    say: "Write Grandma a birthday card.",
    then: [
      ["hank", "One wrong letter. New card."],
      ["jeff", "Signs it. Done."],
      ["viv", "Reads out “Happy bananas!”"],
      ["deb", "Writes “Bear Grandma”."],
    ],
  },
  {
    say: "One story, then sleep.",
    then: [
      ["deb", "Starts on the last page."],
      ["viv", "“It's about fish!” It says frogs."],
      ["hank", "“Again. From the beginning.”"],
      ["jeff", "Tells you how it ends. It doesn't."],
    ],
  },
];

/** What it is like to have one. */
export const LINES: Record<HabitOf, [string, string]> = {
  hank: ["From the beginning, every time.", "He gets there."],
  viv: ["One look is enough for her.", "Sometimes she's right."],
  deb: ["It's all there.", "It's just the other way around."],
  jeff: ["He has the answer already.", "What was the question?"],
};

/** Under what they got. */
export const about = (who: HabitOf[]): string[] =>
  who.length === 1 ? LINES[who[0]] : [who.length === 2 ? "Two for the price of one." : "One of each. Good luck."];

/** Who was picked most often: one of them, two, or all four. */
export function yours(picks: HabitOf[]): HabitOf[] {
  const times = (who: HabitOf) => picks.filter((p) => p === who).length;
  const most = Math.max(...picks.map(times));
  return [...new Set(picks)].filter((who) => times(who) === most);
}

export const named = (who: HabitOf) => who[0].toUpperCase() + who.slice(1);

/** In two lines, for a parent to read or to send. `whose` is "You" or "We". */
export const result = (who: HabitOf[], whose: "You" | "We"): [string, string] =>
  who.length === 2 ? [`Half ${named(who[0])},`, `half ${named(who[1])}.`] : [`${whose} have`, who.length === 1 ? `a ${named(who[0])}.` : "all four."];

/** What a parent sends to someone, and where it leads: to the same questions, with who they got in the picture of the link. */
export const weHave = (who: HabitOf[]): [text: string, url: string] =>
  [`${result(who, "We").join(" ")} Which one is yours?`, SITE + (who.length === 1 ? `a-${who[0]}/` : "which/")];
