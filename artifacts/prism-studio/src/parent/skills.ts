// What a child knows, in words a parent reads at a glance. No screen code, so it can be tested.
import { isRemembered, isSolid, LADDERS, type Progress, type SkillId, type SkillState, type Strand } from "../session/engine.ts";

export type Standing = "remembered" | "solid" | "learning" | "not-started";

export const STRANDS: { id: Strand; label: string; tone: string; tint: string }[] = [
  { id: "math", label: "Math", tone: "bg-sky", tint: "bg-sky-tint" },
  { id: "read", label: "Sounds & reading", tone: "bg-coral", tint: "bg-coral-tint" },
  { id: "write", label: "Writing", tone: "bg-sun", tint: "bg-sun-tint" },
];

const SKILL_WORDS: Partial<Record<string, string>> = {
  count: "Counting things one by one",
  "add-see": "Adding two groups they can see",
  "add-cover": "Adding when one group is hidden",
  "sounds-2": "Hearing the two sounds in a short word",
  "first-letter": "Matching a word's first sound to its letter",
  "sounds-3": "Hearing three or four sounds in a word",
  "read-word": "Reading short words on their own",
  "write-letter": "Writing letters the right way round",
};

/** A skill the dashboard has no words for yet still gets a readable name. */
export function skillWords(skill: SkillId | string): string {
  const known = SKILL_WORDS[skill];
  if (known) return known;
  const plain = skill.replace(/[-_]+/g, " ").trim();
  return plain.charAt(0).toUpperCase() + plain.slice(1);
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
  skills: { id: SkillId; words: string; standing: Standing; detail: string | null }[];
  /** Skills that are solid or remembered. */
  known: number;
}

export function summarize(progress: Progress, today: number): StrandSummary[] {
  return STRANDS.map(({ id }) => {
    const skills = LADDERS[id].map((skill) => {
      const s = progress[skill];
      return { id: skill, words: skillWords(skill), standing: standingOf(s), detail: nextCheck(s, today) };
    });
    return { strand: id, skills, known: skills.filter((k) => k.standing === "solid" || k.standing === "remembered").length };
  });
}

/** Nights played in the seven days ending today. */
export function nightsThisWeek(nights: number[], today: number): number {
  return new Set(nights.filter((n) => n > today - 7 && n <= today)).size;
}
