// Which of Nora's friends a child was a bit like this week, from what their answers showed (session/engine.ts). It is for the
// parent page only: the app never says it to a child.
import type { HabitOf } from "../landing/friends.ts";
import type { Finding, Progress, SkillId } from "../session/engine.ts";

const HABIT: Record<HabitOf, { shows: Finding[]; where?: SkillId[]; often: number; does: string; did: string }> = {
  hank: {
    shows: ["count-all"],
    // Not in "count": there, one by one is how it's done.
    where: ["one-more", "add-see", "count-20", "make-ten", "doubles", "add-20"],
    often: 3,
    does: "Hank counts everything from one.",
    did: "counted everything from one",
  },
  viv: {
    shows: ["first-letter-only", "first-part-only"],
    often: 2,
    does: "Viv reads the first letter and guesses.",
    did: "read the first letter and guessed",
  },
  deb: {
    shows: ["mirror", "letter-reversal"],
    often: 2,
    does: "Deb turns letters round.",
    did: "turned letters round",
  },
  jeff: {
    shows: ["guess"],
    // Where the engine only calls it a guess if it was quick.
    where: ["count", "one-more", "one-less", "add-see", "add-cover", "count-20", "take-see", "take-cover", "doubles", "add-20"],
    often: 3,
    does: "Jeff answers before he counts.",
    did: "answered before counting",
  },
};
const FRIENDS = Object.keys(HABIT) as HabitOf[];

export interface Likeness {
  who: HabitOf;
  times: number;
  /** False: that was the week before, and this week they hardly did it. */
  still: boolean;
}

/** The friend they were most like in the last seven days, or in the seven before if it has stopped since. Or nobody. */
export function likeWhom(progress: Progress, today: number): Likeness | null {
  const seen = (who: HabitOf, from: number, to: number) => {
    const { shows, where } = HABIT[who];
    const found = Object.entries(progress)
      .filter(([skill]) => !where || where.includes(skill as SkillId))
      .map(([skill, state]) => {
        const then = (state?.recent ?? []).filter((e) => e.day > from && e.day <= to);
        return { skill, asked: then.length, times: then.filter((e) => shows.includes(e.finding)).length };
      });
    return { found, times: found.reduce((sum, f) => sum + f.times, 0) };
  };
  const most = (from: number, to: number) =>
    FRIENDS.map((who) => ({ who, times: seen(who, from, to).times }))
      .filter(({ who, times }) => times >= HABIT[who].often)
      .sort((a, b) => b.times / HABIT[b.who].often - a.times / HABIT[a.who].often)[0];

  const now = most(today - 7, today);
  if (now) return { ...now, still: true };
  const before = most(today - 14, today - 7);
  if (!before) return null;
  // Stopped only means something if they were asked the same again since.
  const where = new Set(seen(before.who, today - 14, today - 7).found.filter((f) => f.times).map((f) => f.skill));
  const since = seen(before.who, today - 7, today);
  const asked = since.found.filter((f) => where.has(f.skill)).reduce((sum, f) => sum + f.asked, 0);
  return since.times <= 1 && asked >= 4 ? { ...before, still: false } : null;
}

const often = (times: number) => (times === 2 ? "twice" : `${times}\u00a0times`);

/** What the page says about it, in two sentences. */
export function likeWords(name: string, { who, times, still }: Likeness): [string, string] {
  const { does, did } = HABIT[who];
  return still
    ? [does, `So did ${name}, ${often(times)} in the last 7\u00a0days.`]
    : [`The week before, ${name} ${did} ${often(times)}.`, "Hardly at all since."];
}
