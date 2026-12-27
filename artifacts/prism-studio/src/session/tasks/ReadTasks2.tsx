// Grade 1-2 reading screens: a picture and its word, a phrase, a sentence or story with a question, rhymes,
// word endings, and which sentence makes sense. Everything to read is on screen, so they work with sound off.
// The buddy never reads the words a child is meant to read, except while showing how.
import React, { useState } from "react";
import { DotPicture } from "../DotPicture";
import {
  diagnoseDecode, diagnoseFit, diagnoseOrder, diagnosePhrase, diagnoseQuestion, diagnoseRhyme, type PhrasePart,
} from "../engine";
import { pause, say, saySound } from "../voice";
import { Answers, Board, Choice, Gap, Passage, Said, Spelling } from "./parts";
import { useTogether, type Of, type TaskProps } from "./shared";

/** Which sound each letter of a word belongs to: in "cake" (c a_e k) the a and the final e are one sound. */
function soundsOf(graphemes: string[]): { letter: string; sound: number }[] {
  const out: { letter: string; sound: number }[] = [];
  let hold: { letter: string; sound: number } | null = null;
  graphemes.forEach((g, sound) => {
    const split = /^([a-z]+)_([a-z]+)$/.exec(g);
    for (const letter of split?.[1] ?? g) out.push({ letter, sound });
    if (split) hold = { letter: split[2], sound };
    else if (hold) {
      out.push(hold);
      hold = null;
    }
  });
  if (hold) out.push(hold);
  return out;
}

const longestOf = (words: string[]) => Math.max(...words.map((w) => w.length));

/** See a picture, read three near-miss words, choose the one that names it. */
export function DecodeTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"decode">>) {
  const { word, options } = item;
  const [at, setAt] = useState(-1);
  const letters = soundsOf(word.graphemes);
  const showing = phase === "together";

  useTogether(phase, async (live) => {
    // Sound by sound under the right word, twice. Putting the sounds together is still the child's part.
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
      <Board wide={[1, 1]} most={280} least={96}>
        {/* Not something to touch: hearing the word would give it away. */}
        <div className="picture-card" role="img" aria-label="The picture"><DotPicture picture={word.picture} className="picture" /></div>
      </Board>
      <Answers count={options.length} longest={longestOf(options)}>
        {options.map((o) => {
          const right = showing && o === word.text;
          return (
            <Choice key={o} value={o} label={`The word ${o}`} phase={phase} lit={right} judge={() => diagnoseDecode(word, o)} onAnswer={onAnswer}>
              {right ? <Spelling letters={letters.map((l) => l.letter)} pale={(i) => at >= 0 && letters[i].sound !== at} /> : o}
            </Choice>
          );
        })}
      </Answers>
    </>
  );
}

const partsLabel = (parts: PhrasePart[]) => parts.map((p) => `${p.n} ${p.thing.text}`).join(" and ");
const partsSaid = (parts: PhrasePart[]) => parts.map((p) => (p.n === 1 ? `one ${p.thing.text}` : `${p.n} ${p.thing.text}s`)).join(" and ");
const picturesOf = (parts: PhrasePart[]) => parts.flatMap((p) => Array.from({ length: p.n }, () => p.thing.picture));

/** Read a phrase ("2 cats and a hen"), choose the picture that shows it. */
export function PhraseTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"phrase">>) {
  const words = item.text.split(" ");
  const [at, setAt] = useState(-1);

  useTogether(phase, async (live) => {
    for (let i = 0; i < words.length && live(); i++) {
      setAt(i);
      await say(words[i], { rate: 0.75 });
      await pause(120);
    }
    setAt(-1);
  }, onShown);

  return (
    <>
      <Passage length={item.text.length} lines={1}>
        {words.map((x, i) => <React.Fragment key={i}><Said now={i === at}>{x}</Said>{" "}</React.Fragment>)}
      </Passage>
      {/* A picture is one size in every choice, so more things don't look like a bigger answer. */}
      <Answers count={item.options.length} pictures={Math.max(...item.options.map((o) => picturesOf(o).length))}>
        {item.options.map((o) => {
          const right = diagnosePhrase(item, o).correct;
          return (
            // The right one carries the phrase itself: the same key answerOf gives, which the tests use.
            <Choice key={partsLabel(o)} value={right ? item.text : partsLabel(o)} label={`Picture of ${partsSaid(o)}`} phase={phase}
              judge={() => diagnosePhrase(item, o)} onAnswer={onAnswer}>
              {picturesOf(o).map((picture, i) => <DotPicture key={i} picture={picture} className="picture" />)}
            </Choice>
          );
        })}
      </Answers>
    </>
  );
}

/** Read a sentence or a little story, then answer who, what or where with a picture. */
export function QuestionTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"question">>) {
  const [at, setAt] = useState(-1);
  const { lines, question, options } = item;

  useTogether(phase, async (live) => {
    for (let i = 0; i < lines.length && live(); i++) {
      setAt(i);
      await say(lines[i], { rate: 0.8 });
      await pause(200);
    }
    setAt(lines.length);
    if (live()) await say(question, { rate: 0.85 });
    setAt(-1);
  }, onShown);

  return (
    <>
      <Passage length={lines.join(" ").length + question.length} lines={lines.length > 1 ? "story" : 2} page
        question={<Said now={at === lines.length}>{question}</Said>}>
        {lines.map((x, i) => <React.Fragment key={i}><Said now={i === at}>{x}</Said>{" "}</React.Fragment>)}
      </Passage>
      <Answers count={options.length} longest={longestOf(options.map((o) => o.text))} pictures>
        {options.map((o) => (
          <Choice key={o.text} value={o.text} label={o.text} phase={phase} judge={() => diagnoseQuestion(item, o)} onAnswer={onAnswer}>
            <DotPicture picture={o.picture} className="picture" />
            <span className="caption">{o.text}</span>
          </Choice>
        ))}
      </Answers>
    </>
  );
}

/** Read a word, choose the one that rhymes with it. */
export function RhymeTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"rhyme">>) {
  const { word, options } = item;
  const [saying, setSaying] = useState<string | null>(null);

  useTogether(phase, async (live) => {
    for (const x of [word, ...options]) {
      if (!live()) return;
      setSaying(x.text);
      await say(x.text, { rate: 0.7 });
      await pause(250);
    }
  }, () => {
    setSaying(null);
    onShown();
  });

  return (
    <>
      <Passage length={Math.max(word.text.length, 5)} lines={1} page><Said now={saying === word.text}>{word.text}</Said></Passage>
      <Answers count={options.length} longest={longestOf(options.map((o) => o.text))}>
        {options.map((o) => (
          <Choice key={o.text} value={o.text} label={`The word ${o.text}`} phase={phase} lit={saying === o.text} judge={() => diagnoseRhyme(word, o)} onAnswer={onAnswer}>
            {o.text}
          </Choice>
        ))}
      </Answers>
    </>
  );
}

/** A sentence with a gap: which form of the word fits? */
export function FitTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"fit">>) {
  const { before, after, options } = item;
  const [trying, setTrying] = useState<string | null>(null);

  useTogether(phase, async (live) => {
    for (const o of options) {
      if (!live()) return;
      setTrying(o);
      await say(`${before} ${o} ${after}`, { rate: 0.8 });
      await pause(300);
    }
  }, () => {
    setTrying(null);
    onShown();
  });

  const longest = longestOf(options);
  return (
    <>
      <Passage length={before.length + after.length + longest + 2} lines={2}>{before} <Gap room={longest}>{trying}</Gap> {after}</Passage>
      <Answers count={options.length} longest={longest}>
        {options.map((o) => (
          <Choice key={o} value={o} label={`The word ${o}`} phase={phase} lit={trying === o} judge={() => diagnoseFit(item, o)} onAnswer={onAnswer}>{o}</Choice>
        ))}
      </Answers>
    </>
  );
}

/** Three sentences made of the same words. Only one makes sense. */
export function OrderTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"order">>) {
  const [saying, setSaying] = useState<string | null>(null);

  useTogether(phase, async (live) => {
    for (const o of item.options) {
      if (!live()) return;
      setSaying(o);
      await say(o, { rate: 0.8 });
      await pause(300);
    }
  }, () => {
    setSaying(null);
    onShown();
  });

  return (
    <div className="lines">
      {item.options.map((o) => (
        <Choice key={o} value={o} label={o} phase={phase} lit={saying === o} judge={() => diagnoseOrder(item, o)} onAnswer={onAnswer}>{o}</Choice>
      ))}
    </div>
  );
}
