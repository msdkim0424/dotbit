// Grade 1-2 reading screens: a picture and its word, a phrase, a sentence or story with a question, rhymes,
// word endings, and which sentence makes sense. Everything to read is on screen, so they work with sound off.
// The buddy never reads the words a child is meant to read, except while showing how.
import React, { useEffect, useState } from "react";
import { DotPicture } from "../DotPicture";
import {
  diagnoseDecode, diagnoseFit, diagnoseOrder, diagnosePhrase, diagnoseQuestion, diagnoseRhyme,
  type Item, type PhrasePart,
} from "../engine";
import { pause, say, saySound } from "../voice";
import { canAnswer, type Phase, type TaskProps } from "./shared";

type Of<K extends Item["kind"]> = Extract<Item, { kind: K }>;

/** Runs the buddy's "let me show you" once per together phase, then hands back. */
function useShowing(phase: Phase, onShown: () => void, show: (live: () => boolean) => Promise<void>) {
  useEffect(() => {
    if (phase !== "together") return;
    let on = true;
    void (async () => {
      await show(() => on);
      await pause(300);
      if (on) onShown();
    })();
    return () => {
      on = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
}

/** Wrong choices stay shaken and out of play until the next question. */
function useTried() {
  const [tried, setTried] = useState<string[]>([]);
  return { out: (x: string) => tried.includes(x), miss: (x: string) => setTried((t) => [...t, x]) };
}

/** Big letters for short words, smaller ones so long words still fit on one line. */
function wordSize(longest: number): string {
  if (longest <= 4) return "text-[42px] sm:text-[54px]";
  if (longest <= 6) return "text-[36px] sm:text-[46px]";
  return "text-[30px] sm:text-[38px]";
}

/** Which letter chunk each letter belongs to: in "cake" (c a_e k) the a and the final e are one chunk. */
function lettersOf(graphemes: string[]): { ch: string; chunk: number }[] {
  const out: { ch: string; chunk: number }[] = [];
  let hold: { ch: string; chunk: number } | null = null;
  graphemes.forEach((g, i) => {
    const split = /^([a-z]+)_([a-z]+)$/.exec(g);
    if (split) {
      for (const ch of split[1]) out.push({ ch, chunk: i });
      hold = { ch: split[2], chunk: i };
      return;
    }
    for (const ch of g) out.push({ ch, chunk: i });
    if (hold) {
      out.push(hold);
      hold = null;
    }
  });
  if (hold) out.push(hold);
  return out;
}

const keyLook = (out: boolean, lit: boolean) => (out ? "key-wrong anim-shake" : lit ? "key-buddy" : "key-white");

// ---------------------------------------------------------------------------

/** See a picture, read three near-miss words, choose the one that names it. */
export function DecodeTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"decode">>) {
  const { word, options } = item;
  const { out, miss } = useTried();
  const [at, setAt] = useState(-1);
  const showing = phase === "together" || at >= 0;
  const letters = lettersOf(word.graphemes);

  useShowing(phase, onShown, async (live) => {
    // Sound by sound under the right word, twice. Putting the sounds together is still the child's part.
    for (let round = 0; round < 2 && live(); round++) {
      for (let i = 0; i < word.sounds.length && live(); i++) {
        setAt(i);
        await saySound(word.sounds[i], i);
      }
      await pause(300);
    }
    setAt(-1);
  });

  const longest = Math.max(...options.map((o) => o.length));
  return (
    <>
      <div className="tray flex-1 min-h-[180px] p-4 flex items-center justify-center">
        <div className="key key-white session-still p-4 rounded-[1.75rem]" role="img" aria-label="The picture">
          <DotPicture picture={word.picture} className="session-picture" />
        </div>
      </div>
      <div className={`grid gap-3 pb-1 ${longest > 6 ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-3"}`}>
        {options.map((o) => {
          const right = o === word.text;
          return (
            <button key={o} type="button" data-answer={o} disabled={!canAnswer(phase) || out(o)} aria-label={`The word ${o}`}
              onClick={() => {
                const d = diagnoseDecode(word, o);
                if (!d.correct) miss(o);
                onAnswer(d);
              }}
              className={`key session-still min-h-[72px] sm:min-h-[104px] px-2 rounded-[1.5rem] ${wordSize(longest)} font-black pb-2 ${keyLook(out(o), showing && right)}`}>
              {showing && right ? (
                <span>
                  {letters.map((l, i) => (
                    <span key={i} className={`rounded-md ${l.chunk === at ? "bg-ink text-white" : ""}`}>{l.ch}</span>
                  ))}
                </span>
              ) : o}
            </button>
          );
        })}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------

function Pictures({ parts, size }: { parts: PhrasePart[]; size: string }) {
  const pics = parts.flatMap((p) => Array.from({ length: p.n }, () => p.thing.picture));
  return (
    <span className="flex items-center justify-center gap-1">
      {pics.map((pic, i) => <DotPicture key={i} picture={pic} className={size} />)}
    </span>
  );
}
const partsLabel = (parts: PhrasePart[]) => parts.map((p) => `${p.n} ${p.thing.text}`).join(" and ");
const partsSaid = (parts: PhrasePart[]) => parts.map((p) => (p.n === 1 ? `one ${p.thing.text}` : `${p.n} ${p.thing.text}s`)).join(" and ");

/** Read a phrase ("2 cats and a hen"), choose the picture that shows it. */
export function PhraseTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"phrase">>) {
  const words = item.text.split(" ");
  const { out, miss } = useTried();
  const [at, setAt] = useState(-1);

  useShowing(phase, onShown, async (live) => {
    for (let i = 0; i < words.length && live(); i++) {
      setAt(i);
      await say(words[i], { rate: 0.75 });
      await pause(120);
    }
    setAt(-1);
  });

  // One size for every option, so a picture of more things doesn't look like a bigger answer.
  const many = Math.max(...item.options.map((o) => o.reduce((n, p) => n + p.n, 0))) > 2;
  return (
    <>
      <div className="tray flex-1 min-h-[150px] p-4 flex items-center justify-center">
        <p className="text-center text-[40px] sm:text-[60px] font-black leading-tight" data-text>
          {words.map((x, i) => (
            <React.Fragment key={i}>
              <span className={`rounded-xl px-1 ${i === at ? "bg-ink text-white" : ""}`}>{x}</span>{" "}
            </React.Fragment>
          ))}
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pb-1">
        {item.options.map((o) => {
          const key = partsLabel(o);
          // The right picture carries the phrase itself, the same key answerOf gives (the test driver uses it).
          const answerKey = diagnosePhrase(item, o).correct ? item.text : key;
          return (
            <button key={key} type="button" data-answer={answerKey} disabled={!canAnswer(phase) || out(key)} aria-label={`Picture of ${partsSaid(o)}`}
              onClick={() => {
                const d = diagnosePhrase(item, o);
                if (!d.correct) miss(key);
                onAnswer(d);
              }}
              className={`key session-still min-h-[84px] py-2 px-2 rounded-[1.5rem] ${keyLook(out(key), false)}`}>
              <Pictures parts={o} size={many ? "w-14 h-14 sm:w-[clamp(2.75rem,6vw,3.1rem)] sm:h-[clamp(2.75rem,6vw,3.1rem)]" : "w-[clamp(3.75rem,13vw,5.5rem)] h-[clamp(3.75rem,13vw,5.5rem)]"} />
            </button>
          );
        })}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------

/** Read a sentence or a little story, then answer who, what or where with a picture. */
export function QuestionTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"question">>) {
  const { out, miss } = useTried();
  const [at, setAt] = useState(-1);
  const story = item.lines.length > 1;

  useShowing(phase, onShown, async (live) => {
    for (let i = 0; i < item.lines.length && live(); i++) {
      setAt(i);
      await say(item.lines[i], { rate: 0.8 });
      await pause(200);
    }
    setAt(item.lines.length);
    if (live()) await say(item.question, { rate: 0.85 });
    setAt(-1);
  });

  return (
    <>
      <div className="tray flex-1 min-h-0 p-4 sm:p-6 flex flex-col justify-center gap-3 sm:gap-4 overflow-y-auto">
        <div className={`rounded-[1.25rem] bg-white px-4 py-3 sm:px-6 sm:py-4 font-extrabold leading-snug ${story ? "text-[23px] sm:text-[30px]" : "text-[30px] sm:text-[40px]"}`} data-text>
          {item.lines.map((x, i) => (
            <React.Fragment key={i}>
              <span className={`rounded-lg ${i === at ? "bg-ink text-white" : ""}`}>{x}</span>{" "}
            </React.Fragment>
          ))}
        </div>
        <p className={`text-[24px] sm:text-[32px] font-black leading-snug px-1 ${at === item.lines.length ? "text-buddy" : ""}`} data-question>
          {item.question}
        </p>
      </div>
      <div className="grid grid-cols-3 gap-3 pb-1">
        {item.options.map((o) => (
          <button key={o.text} type="button" data-answer={o.text} disabled={!canAnswer(phase) || out(o.text)} aria-label={o.text}
            onClick={() => {
              const d = diagnoseQuestion(item, o);
              if (!d.correct) miss(o.text);
              onAnswer(d);
            }}
            className={`key session-still flex-col gap-1 py-2 px-1 rounded-[1.5rem] ${keyLook(out(o.text), false)}`}>
            <DotPicture picture={o.picture} className="w-[clamp(3.75rem,18vw,6.5rem)] h-[clamp(3.75rem,18vw,6.5rem)]" />
            <span className="text-[20px] sm:text-[24px] font-black">{o.text}</span>
          </button>
        ))}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------

/** Read the word in the box, choose the one that rhymes with it. */
export function RhymeTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"rhyme">>) {
  const { out, miss } = useTried();
  const [lit, setLit] = useState<string | null>(null);

  useShowing(phase, onShown, async (live) => {
    for (const x of [item.word, ...item.options]) {
      if (!live()) return;
      setLit(x.text);
      await say(x.text, { rate: 0.7 });
      await pause(250);
    }
    setLit(null);
  });

  const longest = Math.max(...item.options.map((o) => o.text.length));
  return (
    <>
      <div className="tray flex-1 min-h-[160px] p-4 flex items-center justify-center">
        <div className={`key session-still px-8 sm:px-12 h-28 sm:h-40 rounded-[1.75rem] text-[56px] sm:text-[84px] font-black pb-2 ${lit === item.word.text ? "key-buddy" : "key-sun"}`}
          data-word>
          {item.word.text}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3 pb-1">
        {item.options.map((o) => (
          <button key={o.text} type="button" data-answer={o.text} disabled={!canAnswer(phase) || out(o.text)} aria-label={`The word ${o.text}`}
            onClick={() => {
              const d = diagnoseRhyme(item.word, o);
              if (!d.correct) miss(o.text);
              onAnswer(d);
            }}
            className={`key session-still min-h-[80px] sm:min-h-[112px] px-1 rounded-[1.5rem] ${wordSize(longest)} font-black pb-2 ${keyLook(out(o.text), lit === o.text)}`}>
            {o.text}
          </button>
        ))}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------

/** A sentence with a gap: which form of the word fits? */
export function FitTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"fit">>) {
  const { out, miss } = useTried();
  const [trying, setTrying] = useState<string | null>(null);

  useShowing(phase, onShown, async (live) => {
    for (const o of item.options) {
      if (!live()) return;
      setTrying(o);
      await say(`${item.before} ${o} ${item.after}`, { rate: 0.8 });
      await pause(300);
    }
    setTrying(null);
  });

  const longest = Math.max(...item.options.map((o) => o.length));
  return (
    <>
      <div className="tray flex-1 min-h-[150px] p-4 sm:p-6 flex items-center justify-center">
        <p className="text-center text-[30px] sm:text-[44px] font-extrabold leading-[1.6]" data-text>
          {item.before}{" "}
          <span className={`inline-block min-w-[4.5em] px-2 rounded-xl border-b-[5px] border-dashed text-center ${trying ? "border-buddy text-buddy" : "border-ink-2 text-transparent"}`}
            aria-label="gap">
            {trying ?? "gap"}
          </span>{" "}
          {item.after}
        </p>
      </div>
      <div className={`grid gap-3 pb-1 ${longest > 7 ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-3"}`}>
        {item.options.map((o) => (
          <button key={o} type="button" data-answer={o} disabled={!canAnswer(phase) || out(o)} aria-label={`The word ${o}`}
            onClick={() => {
              const d = diagnoseFit(item, o);
              if (!d.correct) miss(o);
              onAnswer(d);
            }}
            className={`key session-still min-h-[72px] sm:min-h-[104px] px-1 rounded-[1.5rem] ${wordSize(Math.max(longest, 5))} font-black pb-2 ${keyLook(out(o), trying === o)}`}>
            {o}
          </button>
        ))}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------

/** Three sentences made of the same words. Only one makes sense. */
export function OrderTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"order">>) {
  const { out, miss } = useTried();
  const [lit, setLit] = useState<string | null>(null);

  useShowing(phase, onShown, async (live) => {
    for (const o of item.options) {
      if (!live()) return;
      setLit(o);
      await say(o, { rate: 0.8 });
      await pause(300);
    }
    setLit(null);
  });

  return (
    <div className="tray flex-1 min-h-0 p-3 sm:p-5 flex flex-col justify-center gap-3 sm:gap-4">
      {item.options.map((o) => (
        <button key={o} type="button" data-answer={o} disabled={!canAnswer(phase) || out(o)} aria-label={o}
          onClick={() => {
            const d = diagnoseOrder(item, o);
            if (!d.correct) miss(o);
            onAnswer(d);
          }}
          className={`key session-still justify-start text-left min-h-[76px] sm:min-h-[104px] px-5 sm:px-7 py-3 rounded-[1.5rem] text-[24px] sm:text-[34px] font-extrabold leading-snug ${keyLook(out(o), lit === o)}`}>
          {o}
        </button>
      ))}
    </div>
  );
}
