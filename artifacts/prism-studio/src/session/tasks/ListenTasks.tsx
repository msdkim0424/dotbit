// Listening puzzles: which picture starts (or ends) like this one, how many sounds are in a word, and finding a
// word you hear.
import React, { useState } from "react";
import { Snail } from "lucide-react";
import { playTapSound } from "../../lib/sfx";
import { DotPicture } from "../DotPicture";
import { answerOf, diagnoseMatch, diagnoseSight, diagnoseSounds } from "../engine";
import { pause, say, saySound } from "../voice";
import { Answers, Board, Choice, Done, PictureKey, Speaker, Spelling } from "./parts";
import { canAnswer, useFresh, useTogether, type Of, type TaskProps } from "./shared";

/** Which picture starts, or ends, with the same sound? */
export function MatchTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"match">>) {
  const { word, options } = item;
  const right = String(answerOf(item));
  const [saying, setSaying] = useState<string | null>(null);
  // Three beads for a word, with the first or the last one lit: where in it to listen.
  const listen = item.skill === "first-sound" ? 0 : 2;

  useTogether(phase, async (live) => {
    setSaying(word.text);
    await say(word.text, { rate: 0.55 });
    for (const o of options) {
      if (!live()) return;
      setSaying(o.text);
      await say(o.text, { rate: 0.6 });
      await pause(150);
    }
    if (!live()) return;
    setSaying(right);
    await say(`${word.text}, ${right}.`, { rate: 0.6 });
  }, () => {
    setSaying(null);
    onShown();
  });

  return (
    <>
      <Board wide={[1, 1.2]} most={280} least={96}>
        <PictureKey picture={word.picture} label={`Hear ${word.text} again`} phase={phase} lit={saying === word.text} onTap={() => void say(word.text)}>
          <span className="where" aria-hidden="true">
            {[0, 1, 2].map((i) => <i key={i} className="well" data-lit={i === listen || undefined} />)}
          </span>
        </PictureKey>
      </Board>
      <Answers count={options.length} pictures>
        {options.map((o) => (
          <Choice key={o.text} value={o.text} phase={phase} lit={saying === o.text} judge={() => diagnoseMatch(item, o)} onAnswer={onAnswer}>
            <DotPicture picture={o.picture} className="picture" />
          </Choice>
        ))}
      </Answers>
    </>
  );
}

/** One bead for each sound. Reading teachers do this with counters on a table. */
export function SoundsTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"sounds">>) {
  const { word } = item;
  const [lit, setLit] = useState([false, false, false, false, false]);
  const count = lit.filter(Boolean).length;
  const clear = () => setLit(lit.map(() => false));

  useFresh(phase, clear);
  useTogether(phase, async (live) => {
    clear();
    await say(word.text, { rate: 0.5 });
    for (let i = 0; i < word.sounds.length && live(); i++) {
      setLit((row) => row.map((on, j) => on || j === i));
      await saySound(word.sounds[i], i);
    }
    if (live()) await say(word.text, { rate: 0.8 });
  }, onShown);

  const open = canAnswer(phase);
  return (
    <>
      <Board wide={[1.46, 1]} most={280} least={96} row>
        <PictureKey picture={word.picture} label={`Hear ${word.text} again`} phase={phase} onTap={() => void say(word.text)} />
        <button type="button" className="key key-act slowly" aria-label={`Hear ${word.text} slowly`} disabled={phase === "together"}
          onClick={() => void say(word.text, { rate: 0.45 })}>
          <Snail aria-hidden="true" />
        </button>
      </Board>
      <div className="sound-line">
        {lit.map((on, i) => (
          <button key={i} type="button" className="well" data-dot={i} data-lit={on || undefined} aria-pressed={on} aria-label={`Sound dot ${i + 1}`}
            onClick={() => {
              if (!open) return;
              playTapSound(i);
              setLit(lit.map((was, j) => (j === i ? !was : was)));
            }} />
        ))}
        <Done label="That's all the sounds" disabled={!open || count === 0} onTap={() => onAnswer(diagnoseSounds(word, count))} />
      </div>
    </>
  );
}

/** Hear a little word ("the", "was") and find it written. These are learned by sight, so there is no picture. */
export function SightTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"sight">>) {
  const { word, options } = item;
  const [at, setAt] = useState(-1);
  const showing = phase === "together" && at >= 0;

  useTogether(phase, async (live) => {
    for (let i = 0; i < word.text.length && live(); i++) {
      setAt(i);
      playTapSound(i);
      await pause(420);
    }
    if (live()) await say(word.text, { rate: 0.8 });
  }, () => {
    setAt(-1);
    onShown();
  });

  return (
    <>
      <Board wide={[1, 1]} most={190} least={96}>
        <Speaker label="Hear the word again" disabled={phase === "together"} onTap={() => void say(`${word.text}. As in: ${word.phrase}.`)} />
      </Board>
      <Answers count={options.length} longest={Math.max(...options.map((o) => o.length))}>
        {options.map((o) => (
          <Choice key={o} value={o} label={`The word ${o}`} phase={phase} lit={showing && o === word.text} judge={() => diagnoseSight(word, o)} onAnswer={onAnswer}>
            <Spelling letters={[...o]} pale={(i) => showing && o === word.text && i > at} />
          </Choice>
        ))}
      </Answers>
    </>
  );
}
