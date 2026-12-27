// Writing with a finger: small letters, numbers, capitals, and the letter for a sound. A letter is a line of pegs,
// and running a finger along them in the order a pen would go puts a bead on each. The rules are in ../trace.ts.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { TraceBeads, TraceLines } from "../../beads/Trace";
import { playTapSound } from "../../lib/sfx";
import type { LetterForm } from "../content";
import type { Diagnosis } from "../engine";
import { diagnoseSoundLetter } from "../engineWrite2";
import { createPen, dotsAlong, type Point } from "../trace";
import { isMuted, pause, say, saySound } from "../voice";
import { Answers, Board, Choice, Frame, PictureKey, Speaker, Thing } from "./parts";
import { canAnswer, useFresh, useSayAfterAsk, useTogether, type Of, type TaskProps } from "./shared";

function TraceBoard({ form, level, phase, onAnswer, onShown, cue, label, capital, before }: Omit<TaskProps<never>, "item"> & {
  form: LetterForm;
  /** 1 shows every peg, 2 every third, 3 only where each stroke starts. */
  level: number;
  /** What says which letter it is. */
  cue: React.ReactNode;
  label: string;
  capital?: boolean;
  /** Said before the buddy writes it. */
  before?: () => Promise<unknown>;
}) {
  const strokes = useMemo(() => form.strokes.map(dotsAlong), [form]);
  const pen = useMemo(() => createPen(strokes), [strokes]);
  const svg = useRef<SVGSVGElement>(null);
  const [done, setDone] = useState({ stroke: 0, next: 0 });
  const [every, setEvery] = useState(level === 1 ? 1 : level === 2 ? 3 : Infinity);
  pen.onLit = (stroke, next, along) => {
    if (next > 0) playTapSound(Math.floor(along * 7));
    setDone({ stroke, next });
  };

  function reset() {
    pen.reset();
    setDone({ stroke: 0, next: 0 });
    setEvery(1);
  }
  useFresh(phase, reset);
  useTogether(phase, async (live) => {
    reset();
    await before?.();
    for (let stroke = 0; stroke < strokes.length && live(); stroke++) {
      for (let next = 1; next <= strokes[stroke].length && live(); next++) {
        setDone({ stroke, next });
        await pause(65);
      }
      await pause(350);
    }
  }, onShown);

  // Stuck for a while: every peg comes back.
  useEffect(() => {
    const id = setTimeout(() => setEvery(1), 9000);
    return () => clearTimeout(id);
  }, [done]);

  // iPad Safari scrolls the page under a drawing finger unless touchmove is refused outright.
  useLayoutEffect(() => {
    const el = svg.current;
    const stop = (e: TouchEvent) => e.preventDefault();
    el?.addEventListener("touchmove", stop, { passive: false });
    return () => el?.removeEventListener("touchmove", stop);
  }, []);

  function at(e: React.PointerEvent): Point {
    const m = svg.current!.getScreenCTM()!.inverse();
    return { x: e.clientX * m.a + m.e, y: e.clientY * m.d + m.f };
  }
  const judge = (d: Diagnosis | null) => {
    if (d) onAnswer(d);
  };

  return (
    <div className="board trace">
      <div className="trace-cue">{cue}</div>
      <svg ref={svg} data-write={form.letter} viewBox="-6 0 112 152" role="img" aria-label={label}
        onPointerDown={(e) => {
          if (!canAnswer(phase) || pen.finished) return;
          e.preventDefault();
          svg.current?.setPointerCapture(e.pointerId);
          judge(pen.down(at(e)));
        }}
        onPointerMove={(e) => judge(pen.move(at(e)))}
        onPointerUp={() => judge(pen.up())}
        onPointerCancel={() => judge(pen.up())}>
        <TraceLines half={capital ? 60 : 50} top={capital ? 12 : undefined} />
        <g data-right={phase === "done" || undefined}>
          <TraceBeads strokes={strokes} {...done} every={every} showNext={canAnswer(phase)} />
        </g>
      </svg>
    </div>
  );
}

/** Write a small letter or a number. The picture (or that many beads) says which one. */
export function WriteTask({ item, ...props }: TaskProps<Of<"write">>) {
  const { form, level } = item;
  const n = item.skill === "write-number" ? Number(form.letter) : null;
  return (
    <TraceBoard {...props} form={form} level={level} label={`Write the ${n === null ? "letter" : "number"} ${form.letter}`}
      cue={n === null ? (
        <PictureKey picture={form.picture} label={`Hear ${form.word}`} phase={props.phase} onTap={() => void say(form.word)} />
      ) : (
        <Frame size={n > 5 ? 10 : 5} label={n === 1 ? "1 bead" : `${n} beads`} cell={(i) => i < n && <Thing />} />
      )} />
  );
}

/** Write a capital. The picture and the small letter say which one. */
export function CapitalTask({ item, ...props }: TaskProps<Of<"capital">>) {
  const { form, level } = item;
  return (
    <TraceBoard {...props} form={form} level={level} capital label={`Write a capital ${form.letter}`}
      cue={
        <PictureKey picture={form.picture} label={`Capital of the first letter of ${form.word}`} phase={props.phase} onTap={() => void say(form.word)}>
          <span aria-hidden="true">{form.letter.toLowerCase()}</span>
        </PictureKey>
      } />
  );
}

/** Hear a sound, pick its letter, then write it. With the sound off, there is a picture of a word that starts with it. */
export function SoundLetterTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"sound-letter">>) {
  const { form, options, sound, level } = item;
  const [step, setStep] = useState<"pick" | "write">("pick");
  const [missed, setMissed] = useState(false);
  const muted = isMuted();
  const play = () => void saySound(sound, 0);
  useSayAfterAsk(item, phase, play, step === "write" || missed);
  useEffect(() => {
    if (phase === "together") setStep("write");
  }, [phase]);

  const cue = (
    <>
      <Speaker label="Hear the sound again" onTap={play} disabled={phase === "together"} />
      {muted && <PictureKey picture={form.picture} label={`Starts like ${form.word}`} phase={phase} onTap={() => void say(form.word)} />}
    </>
  );
  if (step === "write") {
    return (
      <TraceBoard form={form} level={level} phase={phase} onAnswer={onAnswer} onShown={onShown} cue={cue} label="Write the letter for the sound"
        before={async () => {
          await saySound(sound, 0);
          await pause(400);
        }} />
    );
  }
  return (
    <>
      <Board wide={[muted ? 2.2 : 1, 1]} most={190} least={96} row>{cue}</Board>
      <Answers count={options.length}>
        {options.map((letter) => (
          <Choice key={letter} value={letter} label={`Letter ${letter}`} phase={phase} judge={() => diagnoseSoundLetter(item, letter)}
            onAnswer={(d) => {
              if (!d.correct) {
                setMissed(true);
                onAnswer(d);
                return;
              }
              // Knowing the letter is half of it. Writing it is the answer.
              playTapSound(5);
              setStep("write");
            }}>
            {letter}
          </Choice>
        ))}
      </Answers>
    </>
  );
}
