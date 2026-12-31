// What a night is made of. By itself, so the landing page can show it without loading every puzzle.
export type Strand = "math" | "read" | "write";

/** Numbers and words take turns, with writing as a change of pace. About ten minutes. */
export const SESSION_PLAN: Strand[] = [
  "math", "read", "math", "read", "write", "math", "read", "math", "read", "write", "math", "read",
];
