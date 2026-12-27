// What every puzzle shares that isn't drawn: the phases, and the small hooks that follow them.
import { useEffect, useRef, useState } from "react";
import { playTapSound } from "../../lib/sfx";
import type { Diagnosis, Item, Tap } from "../engine";
import { askLine } from "../lines";
import { isMuted, pause } from "../voice";

/**
 * ask: first go. retry: after a hint. show: "how did you know? Show me". tell: the same, said out loud (TalkTurn.tsx).
 * together: the buddy is showing. final: after that.
 */
export type Phase = "ask" | "retry" | "show" | "tell" | "together" | "final" | "done";

export type Of<K extends Item["kind"]> = Extract<Item, { kind: K }>;

export interface TaskProps<T> {
  item: T;
  phase: Phase;
  onAnswer: (d: Diagnosis) => void;
  /** The buddy finished showing how. */
  onShown: () => void;
}

export const canAnswer = (phase: Phase) => phase !== "together" && phase !== "done" && phase !== "tell";

/** Runs the buddy's show, then hands back. `live` turns false if the phase moves on before it is over. */
export function useTogether(phase: Phase, show: (live: () => boolean) => Promise<void>, onShown: () => void) {
  useEffect(() => {
    if (phase !== "together") return;
    let live = true;
    void (async () => {
      await show(() => live);
      await pause(500);
      if (live) onShown();
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
}

/** Clears the table whenever a new try starts. */
export function useFresh(phase: Phase, reset: () => void) {
  useEffect(() => {
    if (phase === "retry" || phase === "show" || phase === "final") reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
}

/** Milliseconds since the question was (re)asked. Call reset() when a new try starts. */
export function useClock() {
  const since = useRef(Date.now());
  return { ms: () => Date.now() - since.current, reset: () => (since.current = Date.now()) };
}

/** Touches on things, in order. Counting one twice is worth noticing, so it wiggles and is kept, not un-counted. */
export function useTaps(phase: Phase) {
  const [taps, setTaps] = useState<Tap[]>([]);
  const [again, setAgain] = useState<string | null>(null);
  const on = (group: "a" | "b", index: number) => taps.some((t) => t.group === group && t.index === index);
  const tap = (group: "a" | "b", index: number) => {
    if (!canAnswer(phase)) return;
    if (on(group, index)) {
      setAgain(`${group}${index}`);
      setTimeout(() => setAgain(null), 540);
    }
    playTapSound(taps.length);
    setTaps([...taps, { group, index }]);
  };
  return { taps, setTaps, tap, on, again };
}

/** After a moment: things that arrive or leave at the start of a question. */
export function useSoon(ms = 1100) {
  const [soon, setSoon] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSoon(true), ms);
    return () => clearTimeout(id);
  }, [ms]);
  return [soon, setSoon] as const;
}

/**
 * Says something once the buddy has had time to ask the question (a line can't be queued behind another), and
 * again after the buddy has shown how. Nothing is said once the child has started.
 */
export function useSayAfterAsk(item: Item, phase: Phase, speak: () => void, started: boolean) {
  const begun = useRef(started);
  begun.current = started;
  useEffect(() => {
    if (phase !== "ask" && phase !== "final") return;
    const id = setTimeout(() => {
      if (!begun.current && !isMuted()) speak();
    }, 500 + askLine(item).length * 52);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
}
