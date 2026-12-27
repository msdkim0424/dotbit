// "How did you know? Tell me!": one big microphone where the answer keys were, and a way past it.
import React, { useLayoutEffect, useRef } from "react";
import { ArrowRight, Mic } from "lucide-react";

/** wait: the buddy is still asking. on: the microphone is on. read: working out what they said. */
export type Ear = "wait" | "on" | "read";

export function TalkTurn({ ear, ring, onMic, onSkip }: {
  ear: Ear;
  /** The key, so its ring can follow the voice without drawing the page again for every sound. */
  ring: React.RefObject<HTMLButtonElement | null>;
  /** While waiting: start talking now. While on: that's all. */
  onMic: () => void;
  onSkip: () => void;
}) {
  // It takes the place of the answer keys exactly, so nothing on the page moves.
  const box = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const keys = box.current!.previousElementSibling as HTMLElement | null;
    const fit = () => box.current?.style.setProperty("--h", `${keys?.offsetHeight ?? 0}px`);
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return (
    <div className="tell" ref={box}>
      <button ref={ring} type="button" className="key key-act mic" data-ear={ear} disabled={ear === "read"} onClick={onMic}
        aria-label={ear === "on" ? "I'm done talking" : "Talk"}>
        <Mic aria-hidden="true" />
      </button>
      <button type="button" className="key skip" aria-label="Skip" disabled={ear === "read"} onClick={onSkip}>
        <ArrowRight aria-hidden="true" />
      </button>
    </div>
  );
}
