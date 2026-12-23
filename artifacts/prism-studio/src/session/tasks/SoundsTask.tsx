import React, { useEffect, useState } from "react";
import { Check, Snail } from "lucide-react";
import { playTapSound } from "../../lib/sfx";
import { DotPicture } from "../DotPicture";
import { diagnoseSounds, type Item } from "../engine";
import { pause, say, saySound } from "../voice";
import { canAnswer, type TaskProps } from "./shared";

const ROW = 5;

/** One dot for each sound. Reading teachers do this with counters on a table. */
export function SoundsTask({ item, phase, onAnswer, onShown }: TaskProps<Extract<Item, { kind: "sounds" }>>) {
  const { word } = item;
  const [lit, setLit] = useState<boolean[]>(() => Array(ROW).fill(false));
  const count = lit.filter(Boolean).length;

  useEffect(() => {
    if (phase === "retry" || phase === "final") setLit(Array(ROW).fill(false));
    if (phase !== "together") return;
    let live = true;
    void (async () => {
      setLit(Array(ROW).fill(false));
      await say(word.text, { rate: 0.5 });
      for (let i = 0; i < word.sounds.length && live; i++) {
        setLit((row) => row.map((on, j) => on || j === i));
        await saySound(word.sounds[i], i);
      }
      if (live) await say(word.text, { rate: 0.8 });
      await pause(600);
      if (live) onShown();
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  function toggle(i: number) {
    if (!canAnswer(phase)) return;
    playTapSound(i);
    setLit(lit.map((on, j) => (j === i ? !on : on)));
  }

  return (
    <>
      <div className="tray flex-1 min-h-[210px] p-4 flex items-center justify-center gap-4">
        <button type="button" onClick={() => void say(word.text)} disabled={phase === "together"} aria-label={`Hear ${word.text} again`}
          className="key key-white session-still p-4 rounded-[1.75rem]">
          <DotPicture picture={word.picture} className="session-picture" />
        </button>
        <button type="button" onClick={() => void say(word.text, { rate: 0.45 })} disabled={phase === "together"}
          aria-label={`Hear ${word.text} slowly`} className="key key-sun session-still w-16 h-16 sm:w-20 sm:h-20 rounded-full">
          <Snail className="w-8 h-8 sm:w-10 sm:h-10" />
        </button>
      </div>
      <div className="flex items-center justify-between gap-2 sm:gap-4 pb-1">
        <div className="flex gap-2 sm:gap-3.5">
          {lit.map((on, i) => (
            <button key={i} type="button" data-dot={i} aria-pressed={on} aria-label={`Sound dot ${i + 1}`} onClick={() => toggle(i)}
              className={`session-dot ${on ? "session-dot-on" : ""}`} />
          ))}
        </div>
        <button type="button" data-done onClick={() => canAnswer(phase) && onAnswer(diagnoseSounds(word, count))}
          disabled={!canAnswer(phase) || count === 0} aria-label="That's all the sounds"
          className="key key-buddy w-[68px] h-[68px] sm:w-20 sm:h-20 rounded-[1.5rem] shrink-0">
          <Check className="w-10 h-10" strokeWidth={4} />
        </button>
      </div>
    </>
  );
}
