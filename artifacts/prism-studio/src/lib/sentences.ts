/** A line's sentences: "Ten. How many?" → ["Ten.", "How many?"]. (No lookbehind in the pattern: older iPads can't read it.) */
export const sentencesOf = (text: string): string[] => text.match(/\S.*?[.!?](?=\s|$)|\S.*$/g)?.map((s) => s.trim()) ?? [];
