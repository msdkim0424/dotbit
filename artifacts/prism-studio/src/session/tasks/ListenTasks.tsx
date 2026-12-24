// Listening and little-word tasks: which picture starts (or ends) like this one, and find the word you hear.
import React, { useEffect, useState } from "react";
import { Volume2 } from "lucide-react";
import { playTapSound } from "../../lib/sfx";
import { DotPicture } from "../DotPicture";
import { answerOf, diagnoseMatch, diagnoseSight, type Item } from "../engine";
import { pause, say } from "../voice";
import { canAnswer, type TaskProps } from "./shared";

/** Three dots under the picture, with the first or last one lit: where in the word to listen. */
function Where({ first }: { first: boolean }) {
  return (
    <span className="flex gap-2" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <i key={i} className={`block w-4 h-4 rounded-full ${(first ? i === 0 : i === 2) ? "bg-buddy" : "bg-white shadow-[inset_0_0_0_2px_var(--color-key-edge)]"}`} />
      ))}
    </span>
  );
}

export function MatchTask({ item, phase, onAnswer, onShown }: TaskProps<Extract<Item, { kind: "match" }>>) {
  const { word, options } = item;
  const first = item.skill === "first-sound";
  const right = answerOf(item);
  const [tried, setTried] = useState<string[]>([]);
  const [lit, setLit] = useState<string | null>(null);

  useEffect(() => {
    if (phase !== "together") setLit(null);
    if (phase !== "together") return;
    let live = true;
    void (async () => {
      setLit(word.text);
      await say(word.text, { rate: 0.55 });
      for (const o of options) {
        if (!live) return;
        setLit(o.text);
        await say(o.text, { rate: 0.6 });
        await pause(150);
      }
      if (!live) return;
      setLit(String(right));
      await say(`${word.text}, ${right}.`, { rate: 0.6 });
      await pause(400);
      if (live) onShown();
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  return (
    <>
      <div className="tray flex-1 min-h-[200px] p-4 flex flex-col items-center justify-center gap-3">
        <button type="button" onClick={() => void say(word.text)} disabled={phase === "together"} aria-label={`Hear ${word.text} again`}
          className={`key ${lit === word.text ? "key-buddy" : "key-white"} session-still p-4 rounded-[1.75rem]`}>
          <DotPicture picture={word.picture} className="session-picture" />
        </button>
        <Where first={first} />
      </div>
      <div className="grid grid-cols-3 gap-3 pb-1">
        {options.map((o) => {
          const out = tried.includes(o.text);
          return (
            <button key={o.text} type="button" data-answer={o.text} disabled={!canAnswer(phase) || out} aria-label={o.text}
              onClick={() => {
                const d = diagnoseMatch(item, o);
                if (!d.correct) setTried([...tried, o.text]);
                onAnswer(d);
              }}
              className={`key py-3 rounded-[1.5rem] session-still ${out ? "key-wrong anim-shake" : lit === o.text ? "key-buddy" : "key-white"}`}>
              <DotPicture picture={o.picture} className="session-choice" />
            </button>
          );
        })}
      </div>
    </>
  );
}

/** Hear a little word ("the", "was"), find it written. These are learned by sight, so no pictures. */
export function SightTask({ item, phase, onAnswer, onShown }: TaskProps<Extract<Item, { kind: "sight" }>>) {
  const { word, options } = item;
  const [tried, setTried] = useState<string[]>([]);
  const [at, setAt] = useState<number>(-1);

  useEffect(() => {
    if (phase !== "together") return;
    let live = true;
    void (async () => {
      for (let i = 0; i < word.text.length && live; i++) {
        setAt(i);
        playTapSound(i);
        await pause(420);
      }
      if (live) await say(word.text, { rate: 0.8 });
      setAt(-1);
      await pause(300);
      if (live) onShown();
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  return (
    <>
      <div className="tray flex-1 min-h-[170px] p-4 flex items-center justify-center">
        <button type="button" onClick={() => void say(`${word.text}. As in: ${word.phrase}.`)} disabled={phase === "together"}
          aria-label={`Hear the word again`} className="key key-sun session-still w-32 h-32 sm:w-40 sm:h-40 rounded-full">
          <Volume2 className="w-16 h-16 sm:w-20 sm:h-20" />
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pb-1">
        {options.map((o) => {
          const out = tried.includes(o);
          const showing = phase === "together" && o === word.text;
          return (
            <button key={o} type="button" data-answer={o} disabled={!canAnswer(phase) || out} aria-label={`The word ${o}`}
              onClick={() => {
                const d = diagnoseSight(word, o);
                if (!d.correct) setTried([...tried, o]);
                onAnswer(d);
              }}
              className={`key session-still h-24 sm:h-36 rounded-[1.5rem] text-[52px] sm:text-[68px] font-black pb-2 ${out ? "key-wrong anim-shake" : showing ? "key-buddy" : "key-white"}`}>
              <span>
                {[...o].map((ch, i) => (
                  <span key={i} className={showing && i <= at ? "text-white" : ""}>{ch}</span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}
