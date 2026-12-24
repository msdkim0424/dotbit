import React, { useEffect, useState } from "react";
import { playTapSound } from "../../lib/sfx";
import { DotPicture } from "../DotPicture";
import { diagnoseDigraph, diagnoseLetter, diagnoseRead, type Item } from "../engine";
import { graphemesOf } from "../content";
import { pause, say, saySound } from "../voice";
import { canAnswer, type TaskProps } from "./shared";

/** Hear a word, choose its first letter (or, for sh, ch and th, its first two letters). */
export function LetterTask({ item, phase, onAnswer, onShown }: TaskProps<Extract<Item, { kind: "letter" }>>) {
  const { word, options } = item;
  const [tried, setTried] = useState<string[]>([]);

  useEffect(() => {
    if (phase !== "together") return;
    let live = true;
    void (async () => {
      await say(word.text, { rate: 0.5 });
      if (live) await saySound(word.sounds[0], 0);
      if (live) await say(word.text, { rate: 0.8 });
      if (live) onShown();
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  return (
    <>
      <div className="tray flex-1 min-h-[210px] p-4 flex items-center justify-center">
        <button type="button" onClick={() => void say(word.text)} disabled={phase === "together"} aria-label={`Hear ${word.text} again`}
          className="key key-white session-still p-4 rounded-[1.75rem]">
          <DotPicture picture={word.picture} className="session-picture" />
        </button>
      </div>
      <div className="grid grid-cols-3 gap-3 pb-1">
        {options.map((letter) => {
          const out = tried.includes(letter);
          return (
            <button key={letter} type="button" data-answer={letter} disabled={!canAnswer(phase) || out}
              onClick={() => {
                const d = item.skill === "digraph" ? diagnoseDigraph(word, letter) : diagnoseLetter(word, letter);
                if (!d.correct) setTried([...tried, letter]);
                onAnswer(d);
              }}
              className={`key h-28 sm:h-36 ${letter.length > 1 ? "text-[54px] sm:text-[72px]" : "text-[64px] sm:text-[84px]"} font-black pb-3 ${out ? "key-wrong anim-shake" : "key-white"}`}>
              {letter}
            </button>
          );
        })}
      </div>
    </>
  );
}

/** Read a word with nobody saying it, choose its picture. */
export function ReadTask({ item, phase, onAnswer, onShown }: TaskProps<Extract<Item, { kind: "read" }>>) {
  const { word, options } = item;
  const chunks = graphemesOf(word);
  const [tried, setTried] = useState<string[]>([]);
  const [at, setAt] = useState(-1);
  const [touched, setTouched] = useState<number[]>([]);

  useEffect(() => {
    if (phase !== "together") return;
    let live = true;
    void (async () => {
      // Sound by sound, but never the whole word: putting it together is the child's part.
      for (let round = 0; round < 2 && live; round++) {
        for (let i = 0; i < word.sounds.length && live; i++) {
          setAt(i);
          await saySound(word.sounds[i], i);
        }
        await pause(300);
      }
      setAt(-1);
      if (live) onShown();
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  return (
    <>
      <div className="tray flex-1 min-h-[190px] p-4 flex items-center justify-center gap-1.5 sm:gap-4">
        {chunks.map((letter, i) => (
          <button key={i} type="button" disabled={phase === "together"} aria-label={letter.length > 1 ? `Letters ${letter}` : `Letter ${letter}`}
            onClick={() => {
              setTouched([...touched, i]);
              playTapSound(i);
            }}
            style={letter.length > 1 ? { width: "auto", paddingInline: "0.9rem" } : chunks.length > 3 ? { width: "clamp(3.9rem, 19vw, 8.5rem)" } : undefined}
            className={`key session-still session-letter ${at === i ? "key-buddy" : "key-white"}`}>
            <span className={`${chunks.length > 3 ? "text-[56px] sm:text-[96px]" : "text-[72px] sm:text-[112px]"} font-black leading-[1.25]`}>{letter}</span>
            <span aria-hidden="true" className={`w-4 h-4 rounded-full ${at === i || touched.includes(i) ? "bg-ink" : "bg-line"}`} />
          </button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-3 pb-1">
        {options.map((o) => {
          const out = tried.includes(o.text);
          return (
            <button key={o.text} type="button" data-answer={o.text} disabled={!canAnswer(phase) || out} aria-label={`Picture of ${o.text}`}
              onClick={() => {
                const d = diagnoseRead(word, o);
                if (!d.correct) setTried([...tried, o.text]);
                onAnswer(d);
              }}
              className={`key py-3 rounded-[1.5rem] ${out ? "key-wrong anim-shake" : "key-white"}`}>
              <DotPicture picture={o.picture} className="session-choice" />
            </button>
          );
        })}
      </div>
    </>
  );
}
