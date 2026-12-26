// Grade 1-2 math screens: doubles, adding and taking away within 20, missing numbers, story problems, tens and
// ones, comparing, counting by 2s 5s and 10s, ten more and less, adding and taking away bigger numbers, clocks,
// coins and shapes. Every screen has something to touch, and records what was touched, because that is how the
// engine tells counting from knowing.
import React, { useEffect, useRef, useState } from "react";
import { Check, Merge, RotateCcw, RotateCw, Scissors } from "lucide-react";
import type { TokenKey } from "../../lib/supabase";
import { PixelToken } from "../../components/DotBitCreature";
import { playTapSound } from "../../lib/sfx";
import {
  diagnoseAdd20, diagnoseAdd2d, diagnoseClock, diagnoseCoins, diagnoseCompare2d, diagnoseDouble, diagnoseMissing,
  diagnosePlace, diagnoseShape, diagnoseSkip, diagnoseStory, diagnoseTake20, diagnoseTake2d, diagnoseTenMore,
  onesOf, tensOf, type Diagnosis, type Item, type Tap,
} from "../engine";
import { STORIES, shapePoints, SIDES, timeText, type ShapeLook } from "../contentMath2";
import { DotPicture } from "../DotPicture";
import { pause, say } from "../voice";
import { Cup, Keypad, tokenFor, useBig, useClock } from "./parts";
import { canAnswer, type Phase, type TaskProps } from "./shared";

type Of<K extends Item["kind"]> = Extract<Item, { kind: K }>;

/** Runs a little show while the phase is "together"; stops if the phase moves on. */
function useTogether(phase: Phase, show: (live: () => boolean) => Promise<void>, onShown: () => void) {
  useEffect(() => {
    if (phase !== "together") return;
    let live = true;
    void (async () => {
      await show(() => live);
      await pause(500);
      if (live) onShown();
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
}

const isFresh = (phase: Phase) => phase === "retry" || phase === "show" || phase === "final";

/** Runs `reset` whenever a new try starts. */
function useFresh(phase: Phase, reset: () => void) {
  useEffect(() => {
    if (isFresh(phase)) reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
}

/** Touches on things, in order, with a wiggle for a second touch on the same one. */
function useTaps(phase: Phase) {
  const [taps, setTaps] = useState<Tap[]>([]);
  const [again, setAgain] = useState<string | null>(null);
  const tap = (group: "a" | "b", index: number) => {
    if (!canAnswer(phase)) return;
    if (taps.some((t) => t.group === group && t.index === index)) {
      setAgain(`${group}${index}`);
      setTimeout(() => setAgain(null), 540);
    }
    playTapSound(taps.length);
    setTaps([...taps, { group, index }]);
  };
  const on = (group: "a" | "b", index: number) => taps.some((t) => t.group === group && t.index === index);
  return { taps, setTaps, tap, on, again };
}

/** After a moment: things arriving or leaving at the start of a question. */
function useSoon(ms = 1100) {
  const [soon, setSoon] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSoon(true), ms);
    return () => clearTimeout(id);
  }, [ms]);
  return [soon, setSoon] as const;
}

function Badge({ n, small }: { n: number | string; small?: boolean }) {
  return (
    <span className={`anim-pop absolute -top-2 -right-2 z-10 ${small ? "min-w-7 h-7 text-[14px]" : "min-w-8 h-8 text-[16px]"} px-1.5 rounded-full bg-ink text-white font-black flex items-center justify-center tabular-nums pointer-events-none`}>
      {n}
    </span>
  );
}

/** Big answer buttons. A wrong one shakes and stays out, like the more-or-fewer cards. */
function Choices<T extends string | number>({ options, phase, onPick, render, label }: {
  options: T[];
  phase: Phase;
  onPick: (x: T) => Diagnosis;
  render?: (x: T) => React.ReactNode;
  label?: (x: T) => string;
}) {
  const [tried, setTried] = useState<T[]>([]);
  return (
    <div className="grid grid-cols-3 gap-2.5 sm:gap-3 pb-1">
      {options.map((x) => {
        const out = tried.includes(x);
        return (
          <button key={String(x)} type="button" data-answer={String(x)} disabled={!canAnswer(phase) || out}
            aria-label={label?.(x) ?? String(x)}
            onClick={() => {
              const d = onPick(x);
              if (!d.correct) setTried([...tried, x]);
            }}
            className={`key min-h-[5rem] h-[clamp(5rem,11dvh,7rem)] text-[clamp(2rem,5dvh,3.25rem)] font-black tabular-nums ${out ? "key-wrong anim-shake" : "key-white"}`}>
            {render ? render(x) : x}
          </button>
        );
      })}
    </div>
  );
}

/** A thing in a square: fills the square and can be touched. */
function CellThing({ token, on, gone, badge, onTap, label, data }: {
  token: TokenKey; on: boolean; gone?: boolean; badge?: number | null; onTap?: () => void; label: string; data?: string;
}) {
  return (
    <button type="button" data-thing={data} aria-pressed={on} aria-label={label} onClick={onTap} tabIndex={onTap ? 0 : -1}
      className={`relative w-full h-full rounded-[0.9rem] flex items-center justify-center transition-colors ${gone ? "bg-coral-tint shadow-[inset_0_0_0_2px_var(--color-coral)]" : on ? "bg-buddy-tint shadow-[inset_0_0_0_2.5px_var(--buddy)]" : "bg-white shadow-[inset_0_0_0_1.5px_var(--color-line)]"}`}>
      <span className={gone ? "opacity-25" : ""}><PixelToken token={token} size={34} /></span>
      {gone && <span aria-hidden="true" className="absolute inset-x-2 top-1/2 h-1 -rotate-45 rounded-full bg-coral" />}
      {badge != null && <Badge n={badge} small />}
    </button>
  );
}

/** Rows of five squares, `size` of them: frames that hold up to 20. */
function Slots({ size, cell, label, glow }: { size: number; cell: (i: number) => React.ReactNode; label: string; glow?: boolean }) {
  return (
    <div role="group" aria-label={label}
      className="grid grid-cols-5 gap-1.5 sm:gap-2 p-2 sm:p-2.5 w-full max-w-[22rem] rounded-[1.25rem] bg-white shadow-[inset_0_0_0_2.5px_var(--color-key-edge)]"
      style={glow ? { boxShadow: "inset 0 0 0 3.5px var(--buddy)" } : undefined}>
      {Array.from({ length: size }, (_, i) => (
        <div key={i} className="aspect-square w-full flex items-center justify-center rounded-[0.9rem] bg-mist">{cell(i)}</div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tens and ones blocks
// ---------------------------------------------------------------------------

type BlockState = "plain" | "on" | "gone" | "new";
const blockColor = (s: BlockState) =>
  s === "gone" ? "bg-coral/30" : s === "on" ? "bg-buddy" : s === "new" ? "bg-sun" : "bg-sky";

/** A stick of ten little squares. `cell` is the size of one square. */
function TenStick({ cell, state = "plain" }: { cell: number; state?: BlockState }) {
  return (
    <span aria-hidden="true" className="relative inline-flex flex-col gap-px p-px rounded-[4px] bg-sky-edge" style={{ width: cell + 2 }}>
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} className={`block rounded-[2px] ${blockColor(state)}`} style={{ width: cell, height: cell }} />
      ))}
      {state === "gone" && <span className="absolute left-1/2 top-1 bottom-1 w-1 -translate-x-1/2 rotate-12 rounded-full bg-coral" />}
    </span>
  );
}

function OneCube({ cell, state = "plain" }: { cell: number; state?: BlockState }) {
  return (
    <span aria-hidden="true" className="relative inline-block p-px rounded-[4px] bg-sky-edge">
      <span className={`block rounded-[3px] ${blockColor(state)}`} style={{ width: cell, height: cell }} />
      {state === "gone" && <span className="absolute inset-x-0 top-1/2 h-1 -rotate-45 rounded-full bg-coral" />}
    </span>
  );
}

/**
 * Sticks of ten, then loose ones in rows of five (ones first when `jumbled`). With `onTen`/`onOne` each block is a
 * button at least 48px wide. Without, the blocks are a picture and can be small.
 */
function Blocks({ tens, ones, big, jumbled, stateOf, badgeOf, onTen, onOne, label }: {
  tens: number;
  ones: number;
  big?: boolean;
  jumbled?: boolean;
  stateOf?: (kind: "ten" | "one", i: number) => BlockState;
  badgeOf?: (kind: "ten" | "one", i: number) => number | null;
  onTen?: (i: number) => void;
  onOne?: (i: number) => void;
  label: string;
}) {
  const touchable = !!(onTen || onOne);
  const cell = touchable ? (big ? 12 : 10) : big ? 11 : 8;
  const stick = (i: number) => {
    const state = stateOf?.("ten", i) ?? "plain";
    const badge = badgeOf?.("ten", i) ?? null;
    const body = <TenStick cell={cell} state={state} />;
    return onTen ? (
      <button key={`t${i}`} type="button" data-ten={i} aria-label={state === "gone" ? "A ten, taken away" : "A ten"}
        onClick={() => onTen(i)} className="relative w-12 flex justify-center py-1 rounded-xl active:bg-mist">
        {body}
        {badge != null && <Badge n={badge} small />}
      </button>
    ) : (
      <span key={`t${i}`} className="relative">{body}{badge != null && <Badge n={badge} small />}</span>
    );
  };
  const cube = (i: number) => {
    const state = stateOf?.("one", i) ?? "plain";
    const badge = badgeOf?.("one", i) ?? null;
    const body = <OneCube cell={touchable ? (big ? 26 : 22) : cell * 1.6} state={state} />;
    return onOne ? (
      <button key={`o${i}`} type="button" data-one={i} aria-label={state === "gone" ? "A one, taken away" : "A one"}
        onClick={() => onOne(i)} className="relative w-12 h-12 flex items-center justify-center rounded-xl active:bg-mist">
        {body}
        {badge != null && <Badge n={badge} small />}
      </button>
    ) : (
      <span key={`o${i}`} className="relative">{body}{badge != null && <Badge n={badge} small />}</span>
    );
  };
  const rows: number[][] = [];
  for (let i = 0; i < ones; i += 5) rows.push(Array.from({ length: Math.min(5, ones - i) }, (_, j) => i + j));
  const tenPart = tens > 0 && (
    <div className={`flex flex-wrap justify-center ${touchable ? "gap-0.5 max-w-[30rem]" : "gap-1.5 max-w-[20rem]"}`}>{Array.from({ length: tens }, (_, i) => stick(i))}</div>
  );
  const onePart = ones > 0 && (
    <div className={`flex ${ones > 10 ? "flex-row flex-wrap max-w-[16rem]" : "flex-col"} ${touchable ? "gap-0" : "gap-1"} justify-center`}>
      {rows.map((r, k) => (
        <div key={k} className={`flex ${touchable ? "gap-0" : "gap-1"}`}>{r.map(cube)}</div>
      ))}
    </div>
  );
  return (
    <div role="img" aria-label={label} className="flex flex-wrap items-end justify-center gap-3 sm:gap-5">
      {jumbled ? <>{onePart}{tenPart}</> : <>{tenPart}{onePart}</>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Doubles: two rows that line up
// ---------------------------------------------------------------------------

export function DoubleTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"double">>) {
  const { a, b } = item;
  const { taps, setTaps, tap, on } = useTaps(phase);
  const [badges, setBadges] = useState(0);
  const [paired, setPaired] = useState(false);
  const clock = useClock();
  const token = tokenFor(a + 2);

  useFresh(phase, () => {
    setTaps([]);
    setBadges(0);
    setPaired(false);
    clock.reset();
  });

  useTogether(phase, async (live) => {
    setTaps([]);
    setPaired(true);
    for (let i = 1; i <= a + b && live(); i++) {
      setBadges(i);
      playTapSound(i - 1);
      await say(String(i), { rate: 1 });
      await pause(80);
    }
  }, onShown);

  const frame = (group: "a" | "b", n: number, offset: number) => (
    <Slots size={10} label={`${n} in this frame`} glow={paired && group === "b" && a === b} cell={(i) => i < n ? (
      <CellThing token={token} on={on(group, i)} data={`${group}${i}`} label="Touch to count" onTap={() => tap(group, i)}
        badge={phase === "together" && offset + i < badges ? offset + i + 1 : null} />
    ) : null} />
  );

  return (
    <>
      <div className="tray flex-1 min-h-[230px] p-3 sm:p-5 flex flex-col md:flex-row items-center justify-center gap-3 sm:gap-4">
        {frame("a", a, 0)}
        <span aria-hidden="true" className="text-[32px] sm:text-[44px] font-black leading-none">+</span>
        {frame("b", b, a)}
      </div>
      <Keypad max={20} phase={phase} onPick={(answer) => {
        const d = diagnoseDouble(item, taps, answer, clock.ms());
        onAnswer(d);
        return d.correct;
      }} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Adding within 20: keep one number in your head, count on the other
// ---------------------------------------------------------------------------

export function Add20Task({ item, phase, onAnswer, onShown }: TaskProps<Of<"add-20">>) {
  const { a, b } = item;
  const [held, setHeld] = useState<"a" | "b" | null>(null);
  const { taps, setTaps, tap, on } = useTaps(phase);
  const [badges, setBadges] = useState<Record<string, number>>({});
  const clock = useClock();
  const token = tokenFor(a * 2 + b);

  useFresh(phase, () => {
    setHeld(null);
    setTaps([]);
    setBadges({});
    clock.reset();
  });

  useTogether(phase, async (live) => {
    const big = a >= b ? "a" : "b";
    const other = big === "a" ? "b" : "a";
    const start = Math.max(a, b);
    setTaps([]);
    setHeld(big);
    await say(String(start), { rate: 0.9 });
    for (let i = 0; i < Math.min(a, b) && live(); i++) {
      setBadges((x) => ({ ...x, [`${other}${i}`]: start + i + 1 }));
      playTapSound(i);
      await say(String(start + i + 1), { rate: 1 });
    }
  }, onShown);

  const side = (group: "a" | "b", n: number) => {
    const covered = held === group;
    return (
      <div className="flex flex-col items-center gap-2 w-full max-w-[22rem]">
        <button type="button" data-hold={group} disabled={!canAnswer(phase)} aria-pressed={covered}
          aria-label={covered ? `${n} is in your head. Touch to let it out.` : `Keep ${n} in your head`}
          onClick={() => {
            playTapSound(2);
            setHeld(covered ? null : group);
          }}
          className={`key session-still h-14 sm:h-16 px-6 rounded-[1.25rem] text-[34px] sm:text-[40px] font-black tabular-nums ${covered ? "key-buddy" : "key-white"}`}>
          {n}
        </button>
        {covered ? (
          <div className="h-[clamp(5.5rem,14dvh,8rem)] flex items-center"><Cup n={n} label={`${n} in your head`} /></div>
        ) : (
          <Slots size={10} label={`${n} to count`} cell={(i) => i < n ? (
            <CellThing token={token} on={on(group, i)} data={`${group}${i}`} label="Touch to count" onTap={() => tap(group, i)}
              badge={badges[`${group}${i}`] ?? null} />
          ) : null} />
        )}
      </div>
    );
  };

  return (
    <>
      <div className="tray flex-1 min-h-[230px] p-3 sm:p-5 flex flex-col md:flex-row items-center justify-center gap-2 sm:gap-4">
        {side("a", a)}
        <span aria-hidden="true" className="text-[32px] sm:text-[44px] font-black leading-none">+</span>
        {side("b", b)}
      </div>
      <Keypad max={20} phase={phase} onPick={(answer) => {
        const d = diagnoseAdd20(item, held, taps.filter((t) => t.group !== held), answer, clock.ms());
        onAnswer(d);
        return d.correct;
      }} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Taking away within 20: touch the ones that go
// ---------------------------------------------------------------------------

export function Take20Task({ item, phase, onAnswer, onShown }: TaskProps<Of<"take-20">>) {
  const { n, k } = item;
  const [crossed, setCrossed] = useState<number[]>([]);
  const [badges, setBadges] = useState<Record<number, number>>({});
  const clock = useClock();
  const token = tokenFor(n * 3 + k);

  useFresh(phase, () => {
    setCrossed([]);
    setBadges({});
    clock.reset();
  });

  useTogether(phase, async (live) => {
    setCrossed([]);
    await say(String(n), { rate: 0.9 });
    // Take from the loose ones first, then from the ten: the last ones in the frames go first.
    for (let i = 0; i < k && live(); i++) {
      const at = n - 1 - i;
      setCrossed((x) => [...x, at]);
      setBadges((x) => ({ ...x, [at]: n - 1 - i }));
      playTapSound(k - i);
      await say(String(n - 1 - i), { rate: 1 });
    }
  }, onShown);

  const cell = (at: number) => (
    <CellThing token={token} on={false} gone={crossed.includes(at)} data={`c${at}`}
      label={crossed.includes(at) ? "Taken away. Touch to put it back." : "Touch to take away"}
      badge={phase === "together" ? badges[at] ?? null : null}
      onTap={() => {
        if (!canAnswer(phase)) return;
        playTapSound(crossed.length);
        setCrossed(crossed.includes(at) ? crossed.filter((x) => x !== at) : [...crossed, at]);
      }} />
  );

  return (
    <>
      <div className="tray flex-1 min-h-[230px] p-3 sm:p-5 flex flex-col md:flex-row items-center justify-center gap-3 sm:gap-4">
        <Slots size={10} label="A full ten" cell={(i) => cell(i)} />
        <Slots size={10} label={`${n - 10} more`} cell={(i) => (i < n - 10 ? cell(10 + i) : null)} />
      </div>
      <Keypad max={20} phase={phase} onPick={(answer) => {
        const d = diagnoseTake20(item, crossed.length, answer, clock.ms());
        onAnswer(d);
        return d.correct;
      }} />
    </>
  );
}

// ---------------------------------------------------------------------------
// The missing number: 3 + ? = 8
// ---------------------------------------------------------------------------

export function MissingTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"missing">>) {
  const { a, whole, first } = item;
  const [filled, setFilled] = useState<number[]>([]);
  const [badges, setBadges] = useState(0);
  const clock = useClock();
  const token = tokenFor(a + whole);

  useFresh(phase, () => {
    setFilled([]);
    setBadges(0);
    clock.reset();
  });

  useTogether(phase, async (live) => {
    setFilled([]);
    for (let i = 1; i <= whole - a && live(); i++) {
      setFilled(Array.from({ length: i }, (_, j) => a + j));
      setBadges(i);
      playTapSound(i);
      await say(String(i), { rate: 1 });
    }
  }, onShown);

  const box = <span className="inline-flex items-center justify-center w-[1.5em] h-[1.2em] rounded-[0.3em] bg-white shadow-[inset_0_0_0_3px_var(--buddy)] text-buddy">?</span>;
  return (
    <>
      <div className="tray flex-1 min-h-[230px] p-3 sm:p-5 flex flex-col items-center justify-center gap-3 sm:gap-4">
        <p className="text-[40px] sm:text-[56px] font-black tabular-nums leading-none flex items-center gap-3" aria-label={first ? `${a} plus what makes ${whole}` : `What plus ${a} makes ${whole}`}>
          {first ? <>{a} + {box}</> : <>{box} + {a}</>} = {whole}
        </p>
        <Slots size={whole} label={`${whole} spaces, ${a} filled`} glow={filled.length === whole - a} cell={(i) => {
          if (i < a) return <CellThing token={token} on={false} label="Already here" />;
          const isFilled = filled.includes(i);
          return (
            <button type="button" data-empty={i} aria-pressed={isFilled} aria-label={isFilled ? "Filled" : "Empty space"}
              onClick={() => {
                if (!canAnswer(phase)) return;
                playTapSound(filled.length);
                setFilled(isFilled ? filled.filter((x) => x !== i) : [...filled, i]);
              }}
              className={`relative w-full h-full rounded-[0.9rem] flex items-center justify-center ${isFilled ? "bg-buddy-tint shadow-[inset_0_0_0_2.5px_var(--buddy)]" : "shadow-[inset_0_0_0_2px_var(--color-key-edge)]"}`}>
              {isFilled && <span className="opacity-70"><PixelToken token={token} size={34} /></span>}
              {phase === "together" && isFilled && i - a < badges && <Badge n={i - a + 1} small />}
            </button>
          );
        }} />
      </div>
      <Keypad max={20} phase={phase} onPick={(answer) => {
        const d = diagnoseMissing(item, filled.length, answer, clock.ms());
        onAnswer(d);
        return d.correct;
      }} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Story problems, read aloud
// ---------------------------------------------------------------------------

export function StoryTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"story">>) {
  const { a, b } = item;
  const st = STORIES[item.story];
  const { taps, setTaps, tap, on, again } = useTaps(phase);
  const [moved, setMoved] = useSoon(st.kind === "join" || st.kind === "separate" ? 2600 : 0);
  const [badges, setBadges] = useState<Record<string, number>>({});
  const [matched, setMatched] = useState(0);
  const clock = useClock();
  const big = useBig();
  const size = big ? 64 : 46;

  useFresh(phase, () => {
    setTaps([]);
    setBadges({});
    setMatched(0);
    clock.reset();
  });

  useTogether(phase, async (live) => {
    setMoved(true);
    setTaps([]);
    let keys: string[];
    if (st.kind === "separate") keys = Array.from({ length: a - b }, (_, i) => `a${i}`);
    else if (st.kind === "compare") {
      for (let p = 1; p <= b && live(); p++) {
        setMatched(p);
        playTapSound(p - 1);
        await pause(300);
      }
      keys = Array.from({ length: a - b }, (_, i) => `a${b + i}`);
    } else keys = [...Array.from({ length: a }, (_, i) => `a${i}`), ...Array.from({ length: b }, (_, i) => `b${i}`)];
    for (let i = 0; i < keys.length && live(); i++) {
      setBadges((x) => ({ ...x, [keys[i]]: i + 1 }));
      playTapSound(i);
      await say(String(i + 1), { rate: 1 });
    }
  }, onShown);

  const thing = (group: "a" | "b", i: number, picture: string, gone = false) => {
    const lit = on(group, i);
    const pairedUp = st.kind === "compare" && phase === "together" && i < matched && (group === "b" || i < b);
    return (
      <button key={`${group}${i}`} type="button" data-thing={`${group}${i}`} aria-pressed={lit}
        aria-label={gone ? "Gone away" : lit ? "Counted" : "Touch to count"}
        onClick={() => tap(group, i)}
        className={`key relative rounded-2xl p-1 ${gone ? "counter-gone" : lit || pairedUp ? "counter-on" : "key-white"} ${again === `${group}${i}` ? "anim-shake" : ""}`}
        style={{ width: size + 8, height: size + 8 }}>
        <span className={`block ${gone ? "opacity-25" : ""}`} style={{ width: size, height: size }}>
          <DotPicture picture={picture} className="w-full h-full" />
        </span>
        {badges[`${group}${i}`] != null && <Badge n={badges[`${group}${i}`]} small />}
      </button>
    );
  };

  const row = (children: React.ReactNode, wide = true) => (
    <div className={`flex flex-wrap justify-center content-center gap-1.5 sm:gap-2.5 ${wide ? "max-w-[40rem]" : ""}`}>{children}</div>
  );
  let board: React.ReactNode;
  if (st.kind === "compare") {
    // Two rows that start at the same place, so the extra ones stick out.
    const line = (group: "a" | "b", n: number, who: string) => (
      <div className="flex items-center gap-2 sm:gap-3 w-full">
        <span className="w-12 sm:w-16 shrink-0 text-[16px] sm:text-[20px] font-extrabold text-ink-2">{who}</span>
        <div className="flex flex-wrap gap-1 sm:gap-2">{Array.from({ length: n }, (_, i) => thing(group, i, group === "a" ? st.picture : st.other!))}</div>
      </div>
    );
    board = <div className="flex flex-col gap-3 sm:gap-5 w-full max-w-[44rem]">{line("a", a, "Mia")}{line("b", b, "Leo")}</div>;
  } else if (st.kind === "parts") {
    board = (
      <div className="flex flex-col items-center gap-3 sm:gap-4">
        {row(Array.from({ length: a }, (_, i) => thing("a", i, st.picture)))}
        {row(Array.from({ length: b }, (_, i) => thing("b", i, st.other!)))}
      </div>
    );
  } else if (st.kind === "join") {
    board = (
      <div className="flex flex-col items-center gap-3 sm:gap-4">
        {row(Array.from({ length: a }, (_, i) => thing("a", i, st.picture)))}
        <div className={`${moved ? "anim-pop" : "opacity-0"}`}>{row(Array.from({ length: b }, (_, i) => thing("b", i, st.picture)))}</div>
      </div>
    );
  } else {
    board = row([
      ...Array.from({ length: a - b }, (_, i) => thing("a", i, st.picture)),
      ...Array.from({ length: b }, (_, i) => thing("b", i, st.picture, moved)),
    ]);
  }

  return (
    <>
      <div className="tray flex-1 min-h-[230px] p-3 sm:p-5 flex items-center justify-center">{board}</div>
      <Keypad max={20} phase={phase} onPick={(answer) => {
        const d = diagnoseStory(item, taps, answer, clock.ms());
        onAnswer(d);
        return d.correct;
      }} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Tens and ones: how many, or build it
// ---------------------------------------------------------------------------

export function PlaceTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"place">>) {
  return item.build
    ? <BuildPlace item={item} phase={phase} onAnswer={onAnswer} onShown={onShown} />
    : <ReadPlace item={item} phase={phase} onAnswer={onAnswer} onShown={onShown} />;
}

function ReadPlace({ item, phase, onAnswer, onShown }: TaskProps<Of<"place">>) {
  const { n, jumbled, options } = item;
  const T = tensOf(n), O = onesOf(n);
  const [lit, setLit] = useState<string[]>([]);
  const [badges, setBadges] = useState<Record<string, number>>({});
  const clock = useClock();
  const big = useBig();

  useFresh(phase, () => {
    setLit([]);
    setBadges({});
    clock.reset();
  });

  useTogether(phase, async (live) => {
    setLit([]);
    for (let i = 0; i < T && live(); i++) {
      setBadges((x) => ({ ...x, [`ten${i}`]: (i + 1) * 10 }));
      playTapSound(i);
      await say(String((i + 1) * 10), { rate: 1 });
    }
    for (let i = 0; i < O && live(); i++) {
      setBadges((x) => ({ ...x, [`one${i}`]: T * 10 + i + 1 }));
      playTapSound(T + i);
      await say(String(T * 10 + i + 1), { rate: 1 });
    }
  }, onShown);

  const touch = (key: string) => {
    if (!canAnswer(phase)) return;
    playTapSound(lit.length);
    setLit(lit.includes(key) ? lit : [...lit, key]);
  };

  return (
    <>
      <div className="tray flex-1 min-h-[230px] p-3 sm:p-5 flex items-center justify-center">
        <Blocks tens={T} ones={O} big={big} jumbled={jumbled} label={`${T} tens and ${O} ones`}
          stateOf={(kind, i) => (lit.includes(`${kind}${i}`) ? "on" : "plain")}
          badgeOf={(kind, i) => (phase === "together" ? badges[`${kind}${i}`] ?? null : null)}
          onTen={(i) => touch(`ten${i}`)} onOne={(i) => touch(`one${i}`)} />
      </div>
      <Choices options={options} phase={phase} onPick={(x) => {
        const d = diagnosePlace(item, x, lit.length, clock.ms());
        onAnswer(d);
        return d;
      }} />
    </>
  );
}

function BuildPlace({ item, phase, onAnswer, onShown }: TaskProps<Of<"place">>) {
  const { n } = item;
  const [tens, setTens] = useState(0);
  const [ones, setOnes] = useState(0);
  const clock = useClock();
  const big = useBig();

  useFresh(phase, () => {
    setTens(0);
    setOnes(0);
    clock.reset();
  });

  useTogether(phase, async (live) => {
    setTens(0);
    setOnes(0);
    for (let i = 1; i <= tensOf(n) && live(); i++) {
      setTens(i);
      playTapSound(i);
      await say(String(i * 10), { rate: 1 });
    }
    for (let i = 1; i <= onesOf(n) && live(); i++) {
      setOnes(i);
      playTapSound(tensOf(n) + i);
      await say(String(tensOf(n) * 10 + i), { rate: 1 });
    }
    if (live()) await pause(900);
    if (live()) {
      setTens(0);
      setOnes(0);
    }
  }, onShown);

  const add = (kind: "ten" | "one") => {
    if (!canAnswer(phase)) return;
    playTapSound(tens + ones);
    if (kind === "ten") setTens(Math.min(9, tens + 1));
    else setOnes(Math.min(19, ones + 1));
  };

  return (
    <>
      <div className="tray flex-1 min-h-[230px] p-3 sm:p-5 flex flex-col items-center justify-between gap-3">
        <span className="key key-white session-still px-6 h-16 sm:h-20 rounded-[1.5rem] text-[44px] sm:text-[56px] font-black tabular-nums" aria-label={`Make ${n}`}>{n}</span>
        <div className="flex-1 w-full flex items-center justify-center min-h-[8rem]">
          {tens + ones === 0 ? (
            <span className="text-[17px] font-bold text-ink-3">Touch a ten or a one</span>
          ) : (
            <Blocks tens={tens} ones={ones} big={big} label={`${tens} tens and ${ones} ones`}
              onTen={() => canAnswer(phase) && setTens(tens - 1)} onOne={() => canAnswer(phase) && setOnes(ones - 1)} />
          )}
        </div>
        <div className="w-full grid grid-cols-3 gap-2.5 sm:gap-3">
          <button type="button" data-add="ten" disabled={!canAnswer(phase)} onClick={() => add("ten")} aria-label="Add a ten"
            className="key key-sky-soft h-20 sm:h-24 rounded-[1.25rem] flex items-center justify-center gap-2">
            <span className="scale-[0.55] sm:scale-75 origin-center"><TenStick cell={11} /></span>
            <span className="text-[22px] font-black">10</span>
          </button>
          <button type="button" data-add="one" disabled={!canAnswer(phase)} onClick={() => add("one")} aria-label="Add a one"
            className="key key-sky-soft h-20 sm:h-24 rounded-[1.25rem] flex items-center justify-center gap-2">
            <OneCube cell={22} />
            <span className="text-[22px] font-black">1</span>
          </button>
          <button type="button" data-answer="done" disabled={!canAnswer(phase) || tens + ones === 0} aria-label="Done"
            onClick={() => onAnswer(diagnosePlace(item, { tens, ones }, tens + ones, clock.ms()))}
            className="key key-buddy h-20 sm:h-24 rounded-[1.25rem] flex items-center justify-center">
            <Check className="w-10 h-10" strokeWidth={3.5} />
          </button>
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Comparing two-digit numbers
// ---------------------------------------------------------------------------

export function Compare2dTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"compare-2d">>) {
  const { a, b, blocks } = item;
  const [tried, setTried] = useState<("a" | "b")[]>([]);
  const [tensLit, setTensLit] = useState(false);

  useTogether(phase, async (live) => {
    setTensLit(true);
    await say("Look at the tens first.", { rate: 0.95 });
    if (!live()) return;
    await pause(400);
    if (tensOf(a) === tensOf(b)) await say("The tens are the same, so look at the ones.", { rate: 0.95 });
  }, () => {
    setTensLit(false);
    onShown();
  });

  const side = (key: "a" | "b", n: number) => {
    const out = tried.includes(key);
    return (
      <button key={key} type="button" data-answer={key} disabled={!canAnswer(phase) || out} aria-label={`The number ${n}`}
        onClick={() => {
          const d = diagnoseCompare2d(item, key);
          if (!d.correct) setTried([...tried, key]);
          onAnswer(d);
        }}
        className={`key session-still flex-1 min-w-0 min-h-[180px] sm:min-h-[240px] rounded-[1.75rem] px-3 py-5 flex flex-col items-center justify-center gap-4 ${out ? "key-wrong anim-shake" : "key-white"}`}>
        <span className="text-[88px] sm:text-[128px] font-black leading-none tabular-nums">
          <span className={tensLit ? "text-buddy" : ""}>{tensOf(n)}</span>{onesOf(n)}
        </span>
        {blocks && <Blocks tens={tensOf(n)} ones={onesOf(n)} label={`${tensOf(n)} tens and ${onesOf(n)} ones`} />}
      </button>
    );
  };

  return (
    <div className="tray flex-1 min-h-[260px] p-3 sm:p-5 flex items-center justify-center">
      <div className="w-full max-w-[46rem] flex items-stretch gap-3 sm:gap-5">
        {side("a", a)}
        {side("b", b)}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Counting by 2s, 5s and 10s: hops along stepping stones
// ---------------------------------------------------------------------------

export function SkipTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"skip">>) {
  const { step, shown, options } = item;
  const [at, setAt] = useState(-1);
  const [reveal, setReveal] = useState(false);

  useTogether(phase, async (live) => {
    for (let i = 0; i < shown.length && live(); i++) {
      setAt(i);
      playTapSound(i * 2);
      await say(String(shown[i]), { rate: 0.95 });
    }
    if (!live()) return;
    setAt(shown.length);
    setReveal(true);
    playTapSound(8);
    await say(String(shown[shown.length - 1] + step), { rate: 0.95 });
  }, () => {
    setAt(-1);
    setReveal(false);
    onShown();
  });

  const stones = [...shown, null];
  return (
    <>
      <div className="tray flex-1 min-h-[230px] p-3 sm:p-5 flex items-center justify-center">
        <div className="flex items-end justify-center gap-1 sm:gap-2" role="img" aria-label={`Counting by ${step}: ${shown.join(", ")}, and then?`}>
          {stones.map((x, i) => (
            <React.Fragment key={i}>
              {i > 0 && (
                <span aria-hidden="true" className="flex flex-col items-center -mx-1 mb-14 sm:mb-20">
                  <span className={`text-[15px] sm:text-[20px] font-black ${at >= i ? "text-buddy" : "text-ink-3"}`}>+{step}</span>
                  <svg width="44" height="18" viewBox="0 0 44 18" className="w-9 sm:w-12"><path d="M3 16 Q22 -6 41 16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className={at >= i ? "text-buddy" : "text-key-edge"} /></svg>
                </span>
              )}
              <span className={`relative flex items-center justify-center rounded-full w-[4.25rem] h-[4.25rem] sm:w-28 sm:h-28 text-[28px] sm:text-[44px] font-black tabular-nums ${x === null ? "bg-white shadow-[inset_0_0_0_3px_var(--buddy)] text-buddy" : at === i ? "bg-buddy text-ink" : "bg-white shadow-[inset_0_0_0_2px_var(--color-key-edge)]"}`}>
                {x ?? (reveal ? shown[shown.length - 1] + step : "?")}
              </span>
            </React.Fragment>
          ))}
        </div>
      </div>
      <Choices options={options} phase={phase} onPick={(x) => {
        const d = diagnoseSkip(item, x);
        onAnswer(d);
        return d;
      }} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Ten more, ten less
// ---------------------------------------------------------------------------

export function TenMoreTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"ten-more">>) {
  const { n, dir, blocks, options } = item;
  const [moved, setMoved] = useSoon();
  const [glow, setGlow] = useState(false);
  const T = tensOf(n), O = onesOf(n);
  const big = useBig();

  useTogether(phase, async (live) => {
    setMoved(true);
    setGlow(true);
    await say(String(n), { rate: 0.95 });
    if (!live()) return;
    playTapSound(5);
    await say(String(n + 10 * dir), { rate: 0.95 });
  }, () => {
    setGlow(false);
    onShown();
  });

  const tens = dir > 0 ? T + (moved ? 1 : 0) : T;
  return (
    <>
      <div className="tray flex-1 min-h-[230px] p-3 sm:p-5 flex flex-col items-center justify-center gap-3 sm:gap-5">
        <div className="flex items-center gap-3 sm:gap-5">
          <span className="key key-white session-still px-5 h-20 sm:h-28 rounded-[1.5rem] text-[52px] sm:text-[80px] font-black tabular-nums">
            <span className={glow ? "text-buddy" : ""}>{T}</span>{O}
          </span>
          <span className={`key ${dir > 0 ? "key-sun" : "key-coral"} session-still h-16 sm:h-20 px-4 rounded-full text-[28px] sm:text-[36px] font-black`}>
            {dir > 0 ? "+" : "−"}10
          </span>
        </div>
        {blocks && (
          <Blocks tens={tens} ones={O} big={big} label={`${T} tens and ${O} ones`}
            stateOf={(kind, i) => {
              if (kind !== "ten") return "plain";
              if (dir > 0 && moved && i === T) return "new";
              if (dir < 0 && moved && i === T - 1) return "gone";
              return glow ? "on" : "plain";
            }} />
        )}
      </div>
      <Choices options={options} phase={phase} onPick={(x) => {
        const d = diagnoseTenMore(item, x);
        onAnswer(d);
        return d;
      }} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Adding bigger numbers: push the piles together, make a ten from ten ones
// ---------------------------------------------------------------------------

export function Add2dTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"add-2d">>) {
  const { a, b, options } = item;
  const [combined, setCombined] = useState(false);
  const [traded, setTraded] = useState(false);
  const [badges, setBadges] = useState<Record<string, number>>({});
  const clock = useClock();
  const big = useBig();
  const ever = useRef({ combined: false, traded: false });
  const onesAll = onesOf(a) + onesOf(b);
  const tensAll = tensOf(a) + tensOf(b);

  useFresh(phase, () => {
    setCombined(false);
    setTraded(false);
    setBadges({});
    ever.current = { combined: false, traded: false };
    clock.reset();
  });

  useTogether(phase, async (live) => {
    setCombined(true);
    await pause(600);
    if (onesAll >= 10 && live()) {
      await say("Ten ones make a ten.", { rate: 0.95 });
      setTraded(true);
      playTapSound(6);
      await pause(500);
    }
    const tens = tensAll + (onesAll >= 10 ? 1 : 0);
    const ones = onesAll % 10;
    for (let i = 0; i < tens && live(); i++) {
      setBadges((x) => ({ ...x, [`ten${i}`]: (i + 1) * 10 }));
      playTapSound(i);
      await say(String((i + 1) * 10), { rate: 1 });
    }
    for (let i = 0; i < ones && live(); i++) {
      setBadges((x) => ({ ...x, [`one${i}`]: tens * 10 + i + 1 }));
      playTapSound(tens + i);
      await say(String(tens * 10 + i + 1), { rate: 1 });
    }
  }, onShown);

  const pile = (n: number) => <Blocks tens={tensOf(n)} ones={onesOf(n)} big={big} label={`${n}: ${tensOf(n)} tens and ${onesOf(n)} ones`} />;
  const tens = tensAll + (traded ? 1 : 0);
  const ones = traded ? onesAll - 10 : onesAll;

  return (
    <>
      <div className="tray flex-1 min-h-[230px] p-3 sm:p-5 flex flex-col items-center justify-center gap-3 sm:gap-4">
        <p className="text-[34px] sm:text-[48px] font-black tabular-nums leading-none">{a} + {b}</p>
        {combined ? (
          <Blocks tens={tens} ones={ones} big={big} label={`${tens} tens and ${ones} ones`}
            stateOf={(kind, i) => (kind === "ten" && traded && i === tens - 1 ? "new" : "plain")}
            badgeOf={(kind, i) => (phase === "together" ? badges[`${kind}${i}`] ?? null : null)} />
        ) : (
          <div className="flex flex-wrap items-end justify-center gap-x-5 gap-y-3">
            {pile(a)}
            <span aria-hidden="true" className="text-[32px] font-black leading-none self-center">+</span>
            {pile(b)}
          </div>
        )}
        <div className="flex gap-2.5">
          {!combined && (
            <button type="button" data-act="together" disabled={!canAnswer(phase)} aria-label="Push them together"
              onClick={() => {
                playTapSound(3);
                setCombined(true);
                ever.current.combined = true;
              }}
              className="key key-sky-soft h-14 sm:h-16 px-5 rounded-full flex items-center gap-2 text-[18px] font-extrabold">
              <Merge className="w-7 h-7" strokeWidth={3} /> Together
            </button>
          )}
          {combined && onesAll >= 10 && !traded && (
            <button type="button" data-act="trade" disabled={!canAnswer(phase)} aria-label="Make a ten from ten ones"
              onClick={() => {
                playTapSound(6);
                setTraded(true);
                ever.current.traded = true;
              }}
              className="key key-sun h-14 sm:h-16 px-5 rounded-full flex items-center gap-2 text-[18px] font-extrabold">
              <span className="scale-[0.4] -my-6 -mx-1.5"><TenStick cell={11} /></span> Make a ten
            </button>
          )}
        </div>
      </div>
      <Choices options={options} phase={phase} onPick={(x) => {
        const d = diagnoseAdd2d(item, x, ever.current, clock.ms());
        onAnswer(d);
        return d;
      }} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Taking away bigger numbers: touch blocks to take them, break a ten when the ones run out
// ---------------------------------------------------------------------------

export function Take2dTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"take-2d">>) {
  const { a, b, options } = item;
  const [broken, setBroken] = useState(0);
  const [goneTens, setGoneTens] = useState<number[]>([]);
  const [goneOnes, setGoneOnes] = useState<number[]>([]);
  const clock = useClock();
  const big = useBig();
  const ever = useRef({ broke: false, crossed: 0 });
  const tens = tensOf(a) - broken;
  const ones = onesOf(a) + 10 * broken;

  useFresh(phase, () => {
    setBroken(0);
    setGoneTens([]);
    setGoneOnes([]);
    ever.current = { broke: false, crossed: 0 };
    clock.reset();
  });

  useTogether(phase, async (live) => {
    setGoneTens([]);
    setGoneOnes([]);
    const needBreak = onesOf(b) > onesOf(a);
    setBroken(needBreak ? 1 : 0);
    if (needBreak) {
      await say("Let's swap a ten for ten ones.", { rate: 0.95 });
      playTapSound(6);
    }
    const nowOnes = onesOf(a) + (needBreak ? 10 : 0);
    const nowTens = tensOf(a) - (needBreak ? 1 : 0);
    for (let i = 0; i < onesOf(b) && live(); i++) {
      setGoneOnes((x) => [...x, nowOnes - 1 - i]);
      playTapSound(i);
      await pause(250);
    }
    for (let i = 0; i < tensOf(b) && live(); i++) {
      setGoneTens((x) => [...x, nowTens - 1 - i]);
      playTapSound(i + 4);
      await pause(350);
    }
    if (live()) await say(String(a - b), { rate: 0.95 });
  }, onShown);

  const toggle = (list: number[], set: (x: number[]) => void, i: number) => {
    if (!canAnswer(phase)) return;
    playTapSound(list.length);
    if (!list.includes(i)) ever.current.crossed += 1;
    set(list.includes(i) ? list.filter((x) => x !== i) : [...list, i]);
  };

  return (
    <>
      <div className="tray flex-1 min-h-[230px] p-3 sm:p-5 flex flex-col items-center justify-center gap-3">
        <p className="text-[34px] sm:text-[48px] font-black tabular-nums leading-none">{a} − {b}</p>
        <Blocks tens={tens} ones={ones} big={big} label={`${tens} tens and ${ones} ones`}
          stateOf={(kind, i) => ((kind === "ten" ? goneTens : goneOnes).includes(i) ? "gone" : kind === "one" && i >= onesOf(a) ? "new" : "plain")}
          onTen={(i) => toggle(goneTens, setGoneTens, i)} onOne={(i) => toggle(goneOnes, setGoneOnes, i)} />
        <button type="button" data-act="break" disabled={!canAnswer(phase) || tens - goneTens.filter((i) => i < tens).length === 0}
          aria-label="Swap a ten for ten ones"
          onClick={() => {
            playTapSound(6);
            // The ten that breaks is the last one standing.
            const standing = Array.from({ length: tens }, (_, i) => i).filter((i) => !goneTens.includes(i));
            const last = standing[standing.length - 1];
            setGoneTens(goneTens.filter((i) => i < last).concat(goneTens.filter((i) => i > last).map((i) => i - 1)));
            setBroken(broken + 1);
            ever.current.broke = true;
          }}
          className="key key-sun h-14 sm:h-16 px-5 rounded-full flex items-center gap-2 text-[18px] font-extrabold">
          <Scissors className="w-6 h-6" strokeWidth={3} /> Break a ten
        </button>
      </div>
      <Choices options={options} phase={phase} onPick={(x) => {
        const d = diagnoseTake2d(item, x, ever.current, clock.ms());
        onAnswer(d);
        return d;
      }} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Clocks: read the time, or turn the knob to set it
// ---------------------------------------------------------------------------

/** `minutes` since 12:00, in half hours. */
function ClockFace({ minutes, glowShort, size }: { minutes: number; glowShort?: boolean; size: number }) {
  const hourAngle = ((minutes % 720) / 720) * 360;
  const minuteAngle = ((minutes % 60) / 60) * 360;
  const hand = (angle: number, length: number, width: number, color: string, glow?: boolean) => (
    <line x1="50" y1="50" x2={50 + length * Math.sin((angle * Math.PI) / 180)} y2={50 - length * Math.cos((angle * Math.PI) / 180)}
      stroke={color} strokeWidth={width} strokeLinecap="round" className={glow ? "anim-pulse-ring" : ""}
      style={{ transition: "all 300ms ease" }} />
  );
  const h = Math.floor((minutes % 720) / 60) || 12;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img"
      aria-label={`A clock showing ${minutes % 60 === 30 ? `half past ${h}` : `${h} o'clock`}`}>
      <circle cx="50" cy="50" r="47" fill="#fff" stroke="var(--color-ink)" strokeWidth="3" />
      {Array.from({ length: 60 }, (_, i) => {
        const t = (i * 6 * Math.PI) / 180, r0 = i % 5 === 0 ? 40 : 42.5;
        return <line key={i} x1={50 + r0 * Math.sin(t)} y1={50 - r0 * Math.cos(t)} x2={50 + 44.5 * Math.sin(t)} y2={50 - 44.5 * Math.cos(t)}
          stroke="var(--color-ink-3)" strokeWidth={i % 5 === 0 ? 1.4 : 0.6} />;
      })}
      {Array.from({ length: 12 }, (_, i) => {
        const t = ((i + 1) * 30 * Math.PI) / 180;
        return <text key={i} x={50 + 32 * Math.sin(t)} y={50 - 32 * Math.cos(t) + 4} textAnchor="middle" fontSize="11" fontWeight="900" fill="var(--color-ink)">{i + 1}</text>;
      })}
      {hand(minuteAngle, 38, 3, "var(--color-ink-2)")}
      {hand(hourAngle, 23, 6, glowShort ? "var(--buddy-edge)" : "var(--color-ink)", glowShort)}
      <circle cx="50" cy="50" r="3.5" fill="var(--color-ink)" />
    </svg>
  );
}

export function ClockTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"clock">>) {
  const { hour, half, set, options } = item;
  const target = (hour % 12) * 60 + (half ? 30 : 0);
  const [minutes, setMinutes] = useState(set ? 0 : target);
  const [glow, setGlow] = useState(false);
  const big = useBig();
  const size = big ? 300 : 210;

  useFresh(phase, () => {
    if (set) setMinutes(0);
  });

  useTogether(phase, async (live) => {
    if (set) {
      setMinutes(0);
      for (let m = 30; m <= (target || 720) && live(); m += 30) {
        setMinutes(m);
        playTapSound((m / 30) % 8);
        await pause(260);
      }
    }
    setGlow(true);
    await say("The short hand points to the hour.", { rate: 0.95 });
    if (!live()) return;
    await say(half ? "The long hand at the bottom means half past." : "The long hand at the top means o'clock.", { rate: 0.95 });
    if (set && live()) {
      await pause(600);
      setMinutes(0);
    }
  }, () => {
    setGlow(false);
    onShown();
  });

  const turn = (by: number) => {
    if (!canAnswer(phase)) return;
    playTapSound((minutes / 30) % 8);
    setMinutes((minutes + by + 1440) % 1440);
  };
  const shown = timeText(Math.floor((minutes % 720) / 60) || 12, minutes % 60 === 30);

  return (
    <>
      <div className="tray flex-1 min-h-[230px] p-3 sm:p-5 flex flex-col items-center justify-center gap-3">
        <ClockFace minutes={minutes} glowShort={glow} size={size} />
      </div>
      {set ? (
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 pb-1">
          <button type="button" data-turn="back" disabled={!canAnswer(phase)} onClick={() => turn(-30)} aria-label="Turn back"
            className="key key-white h-20 sm:h-24 rounded-[1.25rem] flex items-center justify-center"><RotateCcw className="w-10 h-10" strokeWidth={3} /></button>
          <button type="button" data-turn="forward" disabled={!canAnswer(phase)} onClick={() => turn(30)} aria-label="Turn forward"
            className="key key-white h-20 sm:h-24 rounded-[1.25rem] flex items-center justify-center"><RotateCw className="w-10 h-10" strokeWidth={3} /></button>
          <button type="button" data-answer="done" disabled={!canAnswer(phase)} aria-label="Done"
            onClick={() => onAnswer(diagnoseClock(item, shown))}
            className="key key-buddy h-20 sm:h-24 rounded-[1.25rem] flex items-center justify-center"><Check className="w-10 h-10" strokeWidth={3.5} /></button>
        </div>
      ) : (
        <Choices options={options} phase={phase} onPick={(x) => {
          const d = diagnoseClock(item, x);
          onAnswer(d);
          return d;
        }} />
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Coins
// ---------------------------------------------------------------------------

const COIN_LOOK: Record<number, { size: number; size2: number; face: string; edge: string }> = {
  1: { size: 58, size2: 76, face: "#d98b52", edge: "#a85d2a" },
  5: { size: 66, size2: 86, face: "#d4d7e0", edge: "#9aa0b2" },
  10: { size: 52, size2: 68, face: "#e6e8ef", edge: "#a7adbf" },
};

export function CoinsTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"coins">>) {
  const { coins, options } = item;
  const [lit, setLit] = useState<number[]>([]);
  const [badges, setBadges] = useState<Record<number, number>>({});
  const clock = useClock();
  const big = useBig();

  useFresh(phase, () => {
    setLit([]);
    setBadges({});
    clock.reset();
  });

  useTogether(phase, async (live) => {
    setLit([]);
    // Biggest coins first, counting on.
    const order = coins.map((c, i) => ({ c, i })).sort((x, y) => y.c - x.c || x.i - y.i);
    let total = 0;
    for (let k = 0; k < order.length && live(); k++) {
      total += order[k].c;
      const shown = total;
      setBadges((x) => ({ ...x, [order[k].i]: shown }));
      playTapSound(k);
      await say(String(shown), { rate: 1 });
    }
  }, onShown);

  return (
    <>
      <div className="tray flex-1 min-h-[230px] p-3 sm:p-5 flex items-center justify-center">
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 max-w-[40rem]">
          {coins.map((c, i) => {
            const look = COIN_LOOK[c];
            const s = big ? look.size2 : look.size;
            const on = lit.includes(i);
            return (
              <button key={i} type="button" data-coin={i} aria-pressed={on} aria-label={`${c} cents`}
                onClick={() => {
                  if (!canAnswer(phase)) return;
                  playTapSound(lit.length);
                  setLit(on ? lit : [...lit, i]);
                }}
                className="relative rounded-full flex items-center justify-center font-black transition-transform active:translate-y-0.5"
                style={{
                  width: Math.max(48, s), height: Math.max(48, s), background: look.face,
                  boxShadow: `inset 0 0 0 ${on ? 4 : 3}px ${on ? "var(--buddy)" : look.edge}, inset 0 -5px 0 ${look.edge}`,
                  fontSize: s * (c === 10 ? 0.36 : 0.4), color: c === 1 ? "#5b2d0e" : "var(--color-ink)",
                }}>
                {c}¢
                {badges[i] != null && <Badge n={`${badges[i]}¢`} small />}
              </button>
            );
          })}
        </div>
      </div>
      <Choices options={options} phase={phase} render={(x) => <>{x}¢</>} label={(x) => `${x} cents`} onPick={(x) => {
        const d = diagnoseCoins(item, x, lit.length, clock.ms());
        onAnswer(d);
        return d;
      }} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Shapes: find one by name, or count its sides
// ---------------------------------------------------------------------------

function ShapeSvg({ look, size, litSides, badgeOf, onSide, color = "var(--color-sky)" }: {
  look: ShapeLook;
  size: number;
  litSides?: number[];
  badgeOf?: (side: number) => number | null;
  onSide?: (side: number) => void;
  color?: string;
}) {
  const pts = shapePoints(look);
  if (!pts) {
    return (
      <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
        <circle cx="50" cy="50" r="40" fill={color} stroke="var(--color-ink)" strokeWidth="3" />
      </svg>
    );
  }
  const sides = pts.map((p, i) => [p, pts[(i + 1) % pts.length]] as const);
  return (
    <svg viewBox="-6 -6 112 112" width={size} height={size} aria-hidden={onSide ? undefined : true} overflow="visible">
      <polygon points={pts.map((p) => p.join(",")).join(" ")} fill={color} stroke="var(--color-ink)" strokeWidth="3" strokeLinejoin="round" />
      {sides.map(([p, q], i) => {
        const lit = litSides?.includes(i);
        const badge = badgeOf?.(i);
        const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        return (
          <g key={i}>
            {lit && <line x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke="var(--buddy-edge)" strokeWidth="7" strokeLinecap="round" />}
            {onSide && (
              <line x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke="transparent" strokeWidth="24" strokeLinecap="round"
                data-side={i} role="button" aria-label={lit ? "Side, counted" : "Touch to count this side"} style={{ cursor: "pointer" }}
                onClick={() => onSide(i)} />
            )}
            {badge != null && (
              <g pointerEvents="none">
                <circle cx={mid[0]} cy={mid[1]} r="8" fill="var(--color-ink)" />
                <text x={mid[0]} y={mid[1] + 4} textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">{badge}</text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function ShapeTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"shape">>) {
  const { ask, target, options } = item;
  const { taps, setTaps, tap } = useTaps(phase);
  const [badges, setBadges] = useState(0);
  const [glow, setGlow] = useState(false);
  const clock = useClock();
  const big = useBig();
  const sides = SIDES[target.name];

  useFresh(phase, () => {
    setTaps([]);
    setBadges(0);
    clock.reset();
  });

  useTogether(phase, async (live) => {
    setTaps([]);
    setGlow(true);
    for (let i = 1; i <= sides && live(); i++) {
      setBadges(i);
      playTapSound(i);
      await say(String(i), { rate: 1 });
    }
  }, () => {
    setGlow(false);
    onShown();
  });

  const lit = (phase === "together" ? Array.from({ length: badges }, (_, i) => i) : taps.map((t) => t.index));
  const badgeOf = (i: number) => (phase === "together" && i < badges ? i + 1 : null);

  if (ask === "sides") {
    return (
      <>
        <div className="tray flex-1 min-h-[230px] p-3 sm:p-5 flex items-center justify-center" data-shape={target.name}>
          <ShapeSvg look={target} size={big ? 320 : 200} litSides={lit} badgeOf={badgeOf} onSide={(i) => tap("a", i)} />
        </div>
        <Keypad max={10} phase={phase} onPick={(answer) => {
          const d = diagnoseShape(item, answer, taps, clock.ms());
          onAnswer(d);
          return d.correct;
        }} />
      </>
    );
  }

  const isTarget = (look: ShapeLook) => look.name === target.name;
  return (
    <ShapeChoices options={options} phase={phase} big={big}
      render={(look) => (
        <ShapeSvg look={look} size={big ? 170 : 92} color={glow && isTarget(look) ? "var(--buddy)" : "var(--color-sky)"}
          litSides={glow && isTarget(look) ? lit : []} badgeOf={isTarget(look) ? badgeOf : undefined} />
      )}
      onPick={(look) => {
        const d = diagnoseShape(item, look, [], clock.ms());
        onAnswer(d);
        return d;
      }} />
  );
}

/** Three big shape cards in the tray. A wrong one shakes and stays out. */
function ShapeChoices({ options, phase, big, render, onPick }: {
  options: ShapeLook[];
  phase: Phase;
  big: boolean;
  render: (look: ShapeLook) => React.ReactNode;
  onPick: (look: ShapeLook) => Diagnosis;
}) {
  const [tried, setTried] = useState<string[]>([]);
  return (
    <div className="tray flex-1 min-h-[230px] p-3 sm:p-5 flex items-center justify-center">
      <div className={`grid grid-cols-3 gap-2.5 sm:gap-4 w-full ${big ? "max-w-[44rem]" : "max-w-[30rem]"}`}>
        {options.map((look) => {
          const key = `${look.name}|${look.turn}|${look.stretch}`;
          const out = tried.includes(key);
          return (
            <button key={key} type="button" data-answer={look.name} disabled={!canAnswer(phase) || out} aria-label={`A ${look.name}`}
              onClick={() => {
                const d = onPick(look);
                if (!d.correct) setTried([...tried, key]);
              }}
              className={`key session-still aspect-square rounded-[1.5rem] flex items-center justify-center ${out ? "key-wrong anim-shake" : "key-white"}`}>
              {render(look)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
