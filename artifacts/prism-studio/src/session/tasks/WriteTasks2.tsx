// Grade 1-2 writing screens: capitals, the letter for a sound, spelling (boxes, an open line, look and cover),
// the right spelling, building a sentence, fixing one, and the missing word.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, Delete, Eye, Volume2 } from "lucide-react";
import { playTapSound } from "../../lib/sfx";
import { DotPicture } from "../DotPicture";
import type { Diagnosis, Item } from "../engine";
import type { LetterForm } from "../content";
import { spokenWord } from "../contentWrite2";
import {
  diagnoseCloze,
  diagnoseFix,
  diagnoseSentence,
  diagnoseSoundLetter,
  diagnoseSpelling,
  fixTarget,
  type WriteItem2,
} from "../engineWrite2";
import { askLine } from "../lines";
import { createPen, dotsAlong, type Point } from "../trace";
import { isMuted, pause, say, saySound } from "../voice";
import { canAnswer, type Phase, type TaskProps } from "./shared";

type Of<K extends WriteItem2["kind"]> = Extract<Item, { kind: K }>;

/**
 * Says something once the buddy has had time to ask the question (a line can't be queued behind another),
 * and again after the buddy has shown how. Nothing is said once the child has started.
 */
function useSayAfterAsk(item: Item, phase: Phase, speak: () => void, started: boolean) {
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

/** A big round speaker key. */
function Speaker({ label, onTap, disabled, small }: { label: string; onTap: () => void; disabled: boolean; small?: boolean }) {
  return (
    <button type="button" onClick={onTap} disabled={disabled} aria-label={label}
      className={`key key-sun session-still rounded-full shrink-0 ${small ? "w-16 h-16 sm:w-20 sm:h-20" : "w-24 h-24 sm:w-32 sm:h-32"}`}>
      <Volume2 className={small ? "w-8 h-8 sm:w-10 sm:h-10" : "w-12 h-12 sm:w-16 sm:h-16"} />
    </button>
  );
}

// ---------------------------------------------------------------------------
// Tracing (capitals, and the letter for a sound)
// ---------------------------------------------------------------------------

/** Run a finger through the dots in pen order. Fewer dots at higher levels; at the top, only the start dot. */
function TraceBoard({ form, level, phase, onAnswer, onShown, cue, label, capital, before }: {
  form: LetterForm;
  level: number;
  phase: Phase;
  onAnswer: (d: Diagnosis) => void;
  onShown: () => void;
  cue: React.ReactNode;
  label: string;
  capital?: boolean;
  /** Said or shown before the buddy writes it. */
  before?: () => Promise<void>;
}) {
  const strokes = useMemo(() => form.strokes.map(dotsAlong), [form]);
  const pen = useMemo(() => createPen(strokes), [strokes]);
  const svg = useRef<SVGSVGElement | null>(null);
  const [done, setDone] = useState({ stroke: 0, next: 0 });
  const [reveal, setReveal] = useState(false);
  pen.onLit = (stroke, next, along) => {
    if (next > 0) playTapSound(Math.floor(along * 7));
    setDone({ stroke, next });
  };

  function reset() {
    pen.reset();
    setDone({ stroke: 0, next: 0 });
  }

  useEffect(() => {
    if (phase === "retry" || phase === "final") {
      reset();
      setReveal(true);
    }
    if (phase !== "together") return;
    let live = true;
    void (async () => {
      reset();
      setReveal(true);
      if (before) await before();
      for (let s = 0; s < strokes.length && live; s++) {
        for (let n = 1; n <= strokes[s].length && live; n++) {
          setDone({ stroke: s, next: n });
          await pause(65);
        }
        await pause(350);
      }
      await pause(500);
      if (live) onShown();
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // If they get stuck, the dots come back.
  useEffect(() => {
    if (reveal) return;
    const id = setTimeout(() => setReveal(true), 9000);
    return () => clearTimeout(id);
  }, [reveal, done]);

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

  const next = strokes[done.stroke]?.[done.next];
  const every = reveal || level === 1 ? 1 : level === 2 ? 3 : Infinity;
  return (
    <div className="tray flex-1 min-h-[360px] p-3 flex items-center justify-center relative">
      <div className="absolute top-3 left-3 flex flex-col items-center gap-2 z-10">{cue}</div>
      <svg ref={svg} data-write={form.letter} viewBox="-12 0 124 152" className="h-[min(60dvh,760px)] w-full touch-none select-none"
        role="img" aria-label={label}
        onPointerDown={(e) => {
          if (!canAnswer(phase) || pen.finished) return;
          e.preventDefault();
          svg.current?.setPointerCapture(e.pointerId);
          judge(pen.down(at(e)));
        }}
        onPointerMove={(e) => judge(pen.move(at(e)))}
        onPointerUp={() => judge(pen.up())}
        onPointerCancel={() => judge(pen.up())}>
        {capital && <line x1="-4" x2="104" y1="12" y2="12" stroke="white" strokeWidth="1.2" strokeDasharray="4 4" />}
        <line x1="-4" x2="104" y1={capital ? 60 : 50} y2={capital ? 60 : 50} stroke="white" strokeWidth="1.2" strokeDasharray="4 4" />
        <line x1="-4" x2="104" y1="110" y2="110" stroke="white" strokeWidth="1.8" />
        {strokes.map((dots, s) =>
          dots.map((d, i) => {
            const isLit = s < done.stroke || (s === done.stroke && i < done.next);
            if (!isLit && i % every !== 0) return null;
            return (
              <circle key={`${s}-${i}`} cx={d.x} cy={d.y} r={isLit ? 4.4 : 2.7}
                fill={isLit ? "var(--buddy)" : s === done.stroke ? "var(--color-ink-3)" : "var(--color-key-edge)"} />
            );
          })
        )}
        {next && canAnswer(phase) && <circle cx={next.x} cy={next.y} r={6} className="session-next" fill="var(--color-ink)" />}
      </svg>
    </div>
  );
}

/** Write a capital. The picture and the small letter say which one. */
export function CapitalTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"capital">>) {
  const { form } = item;
  const small = form.letter.toLowerCase();
  return (
    <TraceBoard form={form} level={item.level} phase={phase} onAnswer={onAnswer} onShown={onShown} capital
      label={`Write a capital ${form.letter}`}
      cue={
        <button type="button" onClick={() => void say(form.word)} disabled={phase === "together"} aria-label={`Capital of the first letter of ${form.word}`}
          className="key key-white session-still p-2 rounded-[1.25rem] flex-col gap-1">
          <DotPicture picture={form.picture} className="w-[64px] h-[64px] sm:w-[96px] sm:h-[96px]" />
          <span className="text-[30px] sm:text-[40px] font-black leading-none pb-1" aria-hidden="true">{small}</span>
        </button>
      } />
  );
}

/** Hear a sound, pick its letter, then write it. Sound off: the picture of a word that starts with it. */
export function SoundLetterTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"sound-letter">>) {
  const { form, options, sound } = item;
  const [step, setStep] = useState<"pick" | "write">("pick");
  const [tried, setTried] = useState<string[]>([]);
  const muted = isMuted();
  const play = () => void saySound(sound, 0);
  useSayAfterAsk(item, phase, play, step === "write" || tried.length > 0);

  useEffect(() => {
    if (phase === "together" && step === "pick") setStep("write");
  }, [phase, step]);

  const cue = (
    <>
      <Speaker small label="Hear the sound again" onTap={play} disabled={phase === "together"} />
      {muted && <DotPicture picture={form.picture} className="w-[56px] h-[56px] sm:w-[80px] sm:h-[80px]" />}
    </>
  );

  if (step === "write") {
    return (
      <TraceBoard form={form} level={item.level} phase={phase} onAnswer={onAnswer} onShown={onShown} cue={cue}
        label="Write the letter for the sound"
        before={async () => {
          await saySound(sound, 0);
          await pause(400);
        }} />
    );
  }
  return (
    <>
      <div className="tray flex-1 min-h-[200px] p-4 flex items-center justify-center gap-4">
        <Speaker label="Hear the sound again" onTap={play} disabled={phase === "together"} />
        {muted && <DotPicture picture={form.picture} label={`Starts like ${form.word}`} className="session-choice" />}
      </div>
      <div className={`grid gap-3 pb-1 ${options.length > 3 ? "grid-cols-4" : "grid-cols-3"}`}>
        {options.map((letter) => {
          const out = tried.includes(letter);
          return (
            <button key={letter} type="button" data-answer={letter} disabled={!canAnswer(phase) || out} aria-label={`Letter ${letter}`}
              onClick={() => {
                const d = diagnoseSoundLetter(item, letter);
                if (!d.correct) {
                  setTried([...tried, letter]);
                  onAnswer(d);
                  return;
                }
                playTapSound(5);
                setStep("write");
              }}
              className={`key h-28 sm:h-36 text-[64px] sm:text-[84px] font-black pb-3 ${out ? "key-wrong anim-shake" : "key-white"}`}>
              {letter}
            </button>
          );
        })}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Spelling
// ---------------------------------------------------------------------------

const ALPHABET = "abcdefghijklmnopqrstuvwxyz".split("");
const LONGEST = 9;

/**
 * Spell a word. Boxes: one box per sound, filled from tiles. Line: letters on a line, then the tick.
 * Look, cover, write: the word shows for a moment first.
 */
export function SpellTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"spell">>) {
  const { word, boxes, tiles, lookMs } = item;
  const chunks = word.graphemes ?? word.text.split("");
  const slots = boxes ? chunks.length : 0;
  const [placed, setPlaced] = useState<(string | null)[]>(boxes ? Array(slots).fill(null) : []);
  const [looking, setLooking] = useState(lookMs > 0);
  const [showing, setShowing] = useState(-1);
  const [shake, setShake] = useState(false);
  const keys = tiles ?? ALPHABET;
  const hear = () => void say(spokenWord(word));
  useSayAfterAsk(item, phase, hear, lookMs > 0 || placed.some(Boolean));

  // Look, cover, write: the word is covered after a moment.
  useEffect(() => {
    if (!looking) return;
    const id = setTimeout(() => setLooking(false), lookMs);
    return () => clearTimeout(id);
  }, [looking, lookMs]);

  useEffect(() => {
    if (phase === "final") setPlaced(boxes ? Array(slots).fill(null) : []);
    if (phase !== "together") return;
    let live = true;
    void (async () => {
      setPlaced(boxes ? Array(slots).fill(null) : []);
      if (lookMs > 0) {
        setLooking(true);
        await pause(600);
      }
      const shown: string[] = [];
      for (let i = 0; i < chunks.length && live; i++) {
        setShowing(i);
        shown.push(chunks[i]);
        setPlaced(boxes ? [...shown, ...Array(slots - shown.length).fill(null)] : [...shown]);
        // Words built one chunk per sound are said sound by sound; others letter by letter.
        if (word.graphemes) await saySound(word.sounds[i], i);
        else {
          playTapSound(i);
          await pause(420);
        }
      }
      setShowing(-1);
      if (live) await say(word.text, { rate: 0.8 });
      await pause(400);
      if (lookMs > 0) setLooking(false);
      if (live) onShown();
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const open = canAnswer(phase) && !looking;
  const attempt = placed.filter((x): x is string => !!x).join("");

  function check(text: string) {
    const d = diagnoseSpelling(word, text);
    if (!d.correct) {
      setShake(true);
      setTimeout(() => setShake(false), 700);
    }
    onAnswer(d);
  }

  function put(tile: string) {
    if (!open) return;
    playTapSound(placed.filter(Boolean).length);
    if (boxes) {
      const at = placed.indexOf(null);
      if (at === -1) return;
      const next = placed.map((x, i) => (i === at ? tile : x));
      setPlaced(next);
      if (!next.includes(null)) check(next.join(""));
    } else if (placed.length < LONGEST) {
      setPlaced([...placed, tile]);
    }
  }

  const phraseShown = word.phrase && lookMs === 0 ? word.phrase.replace(new RegExp(`\\b${word.text}\\b`), "___") : null;
  const big = keys.length <= 8;
  return (
    <>
      <div className="tray flex-1 min-h-[220px] p-3 sm:p-4 flex flex-col items-center justify-center gap-3 sm:gap-5">
        {lookMs > 0 ? (
          <div className="flex items-center gap-3">
            <div aria-live="polite" data-look={looking ? "showing" : "covered"}
              className="rounded-[1.5rem] bg-white px-6 sm:px-10 min-w-[12rem] h-24 sm:h-32 flex items-center justify-center shadow-[inset_0_0_0_2.5px_var(--color-key-edge)]">
              {looking ? (
                <span className="text-[52px] sm:text-[76px] font-black leading-none pb-1">{word.text}</span>
              ) : (
                <Eye className="w-12 h-12 text-ink-3" aria-label="The word is covered" />
              )}
            </div>
            {(phase === "retry" || phase === "final") && !looking && (
              <button type="button" onClick={() => setLooking(true)} aria-label="Look again" className="key key-white w-16 h-16 rounded-full">
                <Eye className="w-8 h-8" />
              </button>
            )}
          </div>
        ) : word.picture ? (
          <button type="button" onClick={hear} disabled={phase === "together"} aria-label="Hear the word again"
            className="key key-white session-still p-3 rounded-[1.5rem]">
            <DotPicture picture={word.picture} className="w-[clamp(6rem,17dvh,11rem)] h-[clamp(6rem,17dvh,11rem)]" />
          </button>
        ) : (
          <div className="flex items-center gap-4">
            <Speaker label="Hear the word again" onTap={hear} disabled={phase === "together"} />
            {phraseShown && <span className="text-[26px] sm:text-[34px] font-extrabold">{phraseShown}</span>}
          </div>
        )}

        {boxes ? (
          <div className={`flex gap-2 sm:gap-3 ${shake ? "anim-shake" : ""}`} role="group" aria-label="One box for each sound">
            {placed.map((x, i) => (
              <button key={i} type="button" data-box={i} disabled={!open || !x}
                aria-label={x ? `Box ${i + 1}: ${x}. Tap to take it out` : `Box ${i + 1}, empty`}
                onClick={() => setPlaced(placed.map((y, j) => (j === i ? null : y)))}
                className={`key session-still w-[clamp(3.75rem,18vw,6.5rem)] h-[clamp(4.25rem,11dvh,6.5rem)] rounded-[1.1rem] text-[40px] sm:text-[60px] font-black pb-1 ${showing === i ? "key-buddy" : "key-white"}`}>
                {x ?? ""}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-2 sm:gap-3 w-full max-w-[40rem]">
            <div data-line={attempt} aria-label={attempt ? `You wrote ${attempt}` : "Nothing written yet"}
              className={`flex-1 min-w-0 h-[clamp(4rem,10dvh,5.5rem)] border-b-[5px] border-white flex items-end justify-center pb-1 overflow-hidden ${shake ? "anim-shake" : ""}`}>
              <span className="text-[44px] sm:text-[64px] font-black leading-none tracking-wide">{attempt}</span>
              {open && <span className="w-1 h-[0.8em] text-[44px] sm:text-[64px] bg-ink ml-1 mb-1 animate-pulse" aria-hidden="true" />}
            </div>
            <button type="button" aria-label="Take the last letter out" disabled={!open || !placed.length}
              onClick={() => setPlaced(placed.slice(0, -1))} className="key key-white w-14 h-14 sm:w-16 sm:h-16 shrink-0">
              <Delete className="w-7 h-7" />
            </button>
            <button type="button" data-done aria-label="Done" disabled={!open || !placed.length}
              onClick={() => check(attempt)} className="key key-buddy w-14 h-14 sm:w-16 sm:h-16 shrink-0">
              <Check className="w-8 h-8" />
            </button>
          </div>
        )}
      </div>

      <div className={`grid gap-1.5 sm:gap-2.5 pb-1 ${big ? (keys.length > 4 ? "grid-cols-4" : "grid-cols-4") : "grid-cols-6 sm:grid-cols-9"}`}>
        {keys.map((tile) => (
          <button key={tile} type="button" data-tile={tile} disabled={!open} aria-label={tile.length > 1 ? `Letters ${tile}` : `Letter ${tile}`}
            onClick={() => put(tile)}
            className={`key key-white font-black pb-1 ${big ? "h-[clamp(3.5rem,9dvh,5.25rem)] text-[36px] sm:text-[48px]" : "h-[clamp(3rem,6.6dvh,4rem)] text-[26px] sm:text-[32px]"}`}>
            {tile}
          </button>
        ))}
      </div>
    </>
  );
}

/** Which of these is spelled right? Each wrong one is a real slip: the short vowel, or a spelling that sounds right. */
export function PickSpellingTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"pick-spelling">>) {
  const { word, options } = item;
  const [tried, setTried] = useState<string[]>([]);
  const [at, setAt] = useState(-1);
  const hear = () => void say(word.text);
  useSayAfterAsk(item, phase, hear, tried.length > 0);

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
      <div className="tray flex-1 min-h-[200px] p-4 flex items-center justify-center">
        <button type="button" onClick={hear} disabled={phase === "together"} aria-label="Hear the word again"
          className="key key-white session-still p-4 rounded-[1.75rem]">
          <DotPicture picture={word.picture!} className="session-picture" />
        </button>
      </div>
      <div className={`grid gap-3 pb-1 ${options.length > 3 ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-3"}`}>
        {options.map((o) => {
          const out = tried.includes(o);
          const showing = phase === "together" && o === word.text;
          return (
            <button key={o} type="button" data-answer={o} disabled={!canAnswer(phase) || out} aria-label={`Spelled ${[...o].join(" ")}`}
              onClick={() => {
                const d = diagnoseSpelling(word, o);
                if (!d.correct) setTried([...tried, o]);
                onAnswer(d);
              }}
              className={`key session-still h-20 sm:h-32 rounded-[1.5rem] text-[44px] sm:text-[60px] font-black pb-2 ${out ? "key-wrong anim-shake" : showing ? "key-buddy" : "key-white"}`}>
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

// ---------------------------------------------------------------------------
// Sentences
// ---------------------------------------------------------------------------

const wordClass = "text-[26px] sm:text-[36px] font-black pb-1";

/** Build a sentence from word tiles: tap a tile to add it, tap it on the line to take it back. */
export function SentenceTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"build-sentence">>) {
  const { words, tiles } = item;
  const [line, setLine] = useState<number[]>([]);
  const [shake, setShake] = useState(false);

  useEffect(() => {
    if (phase === "final") setLine([]);
    if (phase !== "together") return;
    let live = true;
    void (async () => {
      setLine([]);
      const used = new Set<number>();
      const order: number[] = [];
      for (const w of words) {
        const i = tiles.findIndex((t, j) => t === w && !used.has(j));
        used.add(i);
        order.push(i);
      }
      for (let n = 1; n <= order.length && live; n++) {
        setLine(order.slice(0, n));
        playTapSound(n);
        await pause(550);
      }
      await pause(700);
      if (live) onShown();
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const open = canAnswer(phase);
  function add(i: number) {
    if (!open || line.includes(i)) return;
    playTapSound(line.length);
    const next = [...line, i];
    setLine(next);
    if (next.length === words.length) {
      const d = diagnoseSentence(item, next.map((j) => tiles[j]));
      if (!d.correct) {
        setShake(true);
        setTimeout(() => setShake(false), 700);
      }
      onAnswer(d);
    }
  }

  return (
    <>
      <div className="tray flex-1 min-h-[200px] p-3 sm:p-5 flex items-center justify-center">
        <div data-line={line.map((j) => tiles[j]).join(" ")} role="group" aria-label="Your sentence"
          className={`w-full min-h-[clamp(5rem,14dvh,8rem)] rounded-[1.25rem] bg-white/70 p-2 sm:p-3 flex flex-wrap content-center items-center justify-center gap-2 sm:gap-3 ${shake ? "anim-shake" : ""}`}>
          {line.length === 0 && <span className="text-[22px] sm:text-[28px] font-extrabold text-ink-3">Tap the words in order</span>}
          {line.map((j) => (
            <button key={j} type="button" disabled={!open} onClick={() => setLine(line.filter((x) => x !== j))}
              aria-label={`${tiles[j] === "." ? "full stop" : tiles[j]}: tap to take it back`}
              className={`key key-buddy session-still h-14 sm:h-[4.5rem] ${tiles[j] === "." ? "w-12 sm:w-14" : "min-w-[3.25rem] px-3 sm:px-5"} ${wordClass}`}>
              {tiles[j]}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-2 sm:gap-3 pb-1">
        {tiles.map((t, i) => (
          <button key={i} type="button" data-tile={t} disabled={!open || line.includes(i)} onClick={() => add(i)}
            aria-label={t === "." ? "Full stop" : `The word ${t}`}
            className={`key key-white h-14 sm:h-[4.5rem] ${t === "." ? "w-14 sm:w-16" : "min-w-[3.5rem] px-4 sm:px-6"} ${wordClass} ${line.includes(i) ? "opacity-30" : ""}`}>
            {t}
          </button>
        ))}
      </div>
    </>
  );
}

const capitalised = (w: string) => w[0].toUpperCase() + w.slice(1);

/** One thing in the sentence is wrong. Tap it, or tap the end if it needs a full stop. */
export function FixSentenceTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"fix-sentence">>) {
  const { words, at } = item;
  const [fixed, setFixed] = useState(false);
  const [tried, setTried] = useState<string[]>([]);
  const end = words.length;

  useEffect(() => {
    if (phase === "final") setFixed(false);
    if (phase !== "together") return;
    let live = true;
    void (async () => {
      await pause(500);
      if (!live) return;
      setFixed(true);
      playTapSound(4);
      await pause(1600);
      if (live) onShown();
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const open = canAnswer(phase) && !fixed;
  function tap(target: string) {
    if (!open) return;
    const d = diagnoseFix(item, target);
    if (d.correct) setFixed(true);
    else setTried([...tried, target]);
    onAnswer(d);
  }
  const shown = (i: number) => (fixed && i === at ? capitalised(words[i]) : words[i]);
  const body = words.filter((w) => !/^[.?!]$/.test(w));
  const stop = words.length > body.length ? words[words.length - 1] : fixed ? "." : "";

  return (
    <div className="tray flex-1 min-h-[300px] p-3 sm:p-6 flex items-center justify-center">
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3" role="group" aria-label="The sentence">
        {body.map((_, i) => {
          const target = fixTarget(i, words);
          const out = tried.includes(target);
          return (
            <button key={i} type="button" data-answer={target} disabled={!open || out} onClick={() => tap(target)}
              aria-label={`The word ${shown(i)}`}
              className={`key session-still h-16 sm:h-24 min-w-[3.5rem] px-3 sm:px-5 text-[30px] sm:text-[46px] font-black pb-1 ${out ? "key-wrong anim-shake" : fixed && i === at ? "key-buddy" : "key-white"}`}>
              {shown(i)}
            </button>
          );
        })}
        <button type="button" data-answer={fixTarget(end, words)} disabled={!open || tried.includes("end")} onClick={() => tap("end")}
          aria-label={stop ? "The end of the sentence" : "The end of the sentence: nothing here"}
          className={`key session-still h-16 sm:h-24 w-14 sm:w-20 text-[40px] sm:text-[56px] font-black pb-2 ${tried.includes("end") ? "key-wrong anim-shake" : fixed && at === end ? "key-buddy" : "key-white"}`}>
          {stop || <span className="block w-7 h-1.5 rounded-full bg-line mt-6" aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}

/** Pick the word that fills the gap. */
export function ClozeTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"cloze">>) {
  const { text, answer, options } = item;
  const [tried, setTried] = useState<string[]>([]);
  const [filled, setFilled] = useState<string | null>(null);
  const [before, after] = text.split("___");

  useEffect(() => {
    if (phase === "final") setFilled(null);
    if (phase !== "together") return;
    let live = true;
    void (async () => {
      await pause(500);
      if (!live) return;
      setFilled(answer);
      playTapSound(4);
      await pause(1600);
      if (live) onShown();
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  return (
    <>
      <div className="tray flex-1 min-h-[200px] p-4 sm:p-6 flex items-center justify-center">
        <p className="text-center text-[32px] sm:text-[48px] font-black leading-[1.5]">
          {before}
          <span data-gap className={`inline-block align-middle min-w-[4.5rem] sm:min-w-[7rem] mx-1 px-2 rounded-[0.9rem] leading-[1.3] pb-1 ${filled ? "bg-buddy text-white" : "bg-white shadow-[inset_0_0_0_2.5px_var(--color-key-edge)]"}`}>
            {filled ?? "\u00a0"}
          </span>
          {after}
        </p>
      </div>
      <div className="grid grid-cols-3 gap-3 pb-1">
        {options.map((o) => {
          const out = tried.includes(o);
          return (
            <button key={o} type="button" data-answer={o} disabled={!canAnswer(phase) || out || !!filled} aria-label={`The word ${o}`}
              onClick={() => {
                const d = diagnoseCloze(item, o);
                if (d.correct) setFilled(o);
                else setTried([...tried, o]);
                onAnswer(d);
              }}
              className={`key session-still h-20 sm:h-28 rounded-[1.5rem] text-[30px] sm:text-[44px] font-black pb-1 ${out ? "key-wrong anim-shake" : "key-white"}`}>
              {o}
            </button>
          );
        })}
      </div>
    </>
  );
}
