// The first letters and words: hear a word and choose its letter, or read a word and choose its picture.
import React, { useState } from "react";
import { playTapSound } from "../../lib/sfx";
import { graphemesOf } from "../content";
import { DotPicture } from "../DotPicture";
import { diagnoseDigraph, diagnoseLetter, diagnoseRead } from "../engine";
import { pause, say, saySound } from "../voice";
import { Answers, Board, Choice, PictureKey } from "./parts";
import { useFresh, useTogether, type Of, type TaskProps } from "./shared";

/** Hear a word, choose its first letter (or, for sh, ch and th, its first two). */
export function LetterTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"letter">>) {
  const { word, options } = item;

  useTogether(phase, async (live) => {
    await say(word.text, { rate: 0.5 });
    if (live()) await saySound(word.sounds[0], 0);
    if (live()) await say(word.text, { rate: 0.8 });
  }, onShown);

  return (
    <>
      <Board wide={[1, 1]} most={280} least={96}>
        <PictureKey picture={word.picture} label={`Hear ${word.text} again`} phase={phase} onTap={() => void say(word.text)} />
      </Board>
      <Answers count={options.length} longest={Math.max(...options.map((o) => o.length))}>
        {options.map((letter) => (
          <Choice key={letter} value={letter} phase={phase} onAnswer={onAnswer}
            judge={() => (item.skill === "digraph" ? diagnoseDigraph(word, letter) : diagnoseLetter(word, letter))}>
            {letter}
          </Choice>
        ))}
      </Answers>
    </>
  );
}

/** Read a word with nobody saying it, then choose its picture. A bead goes under each letter as its sound is said. */
export function ReadTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"read">>) {
  const { word, options } = item;
  const chunks = graphemesOf(word);
  const [at, setAt] = useState(-1);
  const [touched, setTouched] = useState<number[]>([]);

  useFresh(phase, () => setTouched([]));
  useTogether(phase, async (live) => {
    setTouched([]);
    // Sound by sound, but never the whole word: putting it together is the child's part.
    for (let round = 0; round < 2 && live(); round++) {
      for (let i = 0; i < word.sounds.length && live(); i++) {
        setAt(i);
        await saySound(word.sounds[i], i);
      }
      await pause(300);
    }
    setAt(-1);
  }, onShown);

  return (
    <>
      <Board wide={[word.text.length * 0.62 + chunks.length * 0.16, 1.5]} most={200} least={60} row>
        {chunks.map((letters, i) => (
          <button key={i} type="button" className="chunk" disabled={phase === "together"} aria-label={letters.length > 1 ? `Letters ${letters}` : `Letter ${letters}`}
            onClick={() => {
              setTouched([...touched, i]);
              playTapSound(i);
            }}>
            {letters}
            <i className="well" data-lit={at === i || touched.includes(i) || undefined} />
          </button>
        ))}
      </Board>
      <Answers count={options.length} pictures>
        {options.map((o) => (
          <Choice key={o.text} value={o.text} label={`Picture of ${o.text}`} phase={phase} judge={() => diagnoseRead(word, o)} onAnswer={onAnswer}>
            <DotPicture picture={o.picture} className="picture" />
          </Choice>
        ))}
      </Answers>
    </>
  );
}
