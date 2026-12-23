import type { Diagnosis } from "../engine";

/** ask: first go. retry: after a hint. show: "how did you know?". together: the buddy is showing. final: after that. */
export type Phase = "ask" | "retry" | "show" | "together" | "final" | "done";

export interface TaskProps<T> {
  item: T;
  phase: Phase;
  onAnswer: (d: Diagnosis) => void;
  /** The buddy finished showing how. */
  onShown: () => void;
}

export const canAnswer = (phase: Phase) => phase !== "together" && phase !== "done";
