// The number tasks beyond counting and adding: quick looks, more or fewer, one more and one less, the teens,
// taking away, number bonds and making ten. Each records what the child touched, because that is how the engine
// tells counting from knowing.
import React, { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Eye } from "lucide-react";
import type { TokenKey } from "../../lib/supabase";
import { PixelToken } from "../../components/DotBitCreature";
import { playTapSound } from "../../lib/sfx";
import {
  diagnoseBond, diagnoseCompare, diagnoseFlash, diagnoseMakeTen, diagnoseStep, diagnoseTake, diagnoseTeen, keysFor,
  type Diagnosis, type Item, type Tap,
} from "../engine";
import { pause, say } from "../voice";
import { Counter, Cup, Dot, Frame, Keypad, tokenFor, useBig, useClock } from "./parts";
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

/** A thing sitting in a frame square: fills the square and can be touched. */
function CellThing({ token, on, badge, onTap, label, data }: {
  token: TokenKey; on: boolean; badge?: number | null; onTap?: () => void; label: string; data?: string;
}) {
  return (
    <button type="button" data-thing={data} aria-pressed={on} aria-label={label} onClick={onTap} tabIndex={onTap ? 0 : -1}
      className={`relative w-full h-full rounded-[0.9rem] flex items-center justify-center transition-colors ${on ? "bg-buddy-tint shadow-[inset_0_0_0_2.5px_var(--buddy)]" : "bg-white shadow-[inset_0_0_0_1.5px_var(--color-line)]"}`}>
      <PixelToken token={token} size={38} />
      {badge != null && (
        <span className="anim-pop absolute -top-2 -right-2 w-7 h-7 rounded-full bg-ink text-white text-[15px] font-black flex items-center justify-center">
          {badge}
        </span>
      )}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Quick look (subitizing)
// ---------------------------------------------------------------------------

const DICE: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [0, 2], [2, 0], [2, 2]],
  5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
  6: [[0, 0], [1, 0], [2, 0], [0, 2], [1, 2], [2, 2]],
};

/** Dots for a moment, then a lid. They can ask for another look, and that is noted. */
export function FlashTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"flash">>) {
  const { n, pattern, ms } = item;
  const [visible, setVisible] = useState(false);
  const [badges, setBadges] = useState(0);
  const peeks = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const big = useBig();
  const dot = big ? 64 : 46;

  function flash(delay = 0) {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setVisible(true);
      timer.current = setTimeout(() => setVisible(false), ms);
    }, delay);
  }

  useEffect(() => {
    if (phase === "ask") flash(500);
    if (isFresh(phase)) {
      setBadges(0);
      flash(300);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  useEffect(() => () => clearTimeout(timer.current), []);

  useTogether(phase, async (live) => {
    clearTimeout(timer.current);
    setVisible(true);
    for (let i = 1; i <= n && live(); i++) {
      setBadges(i);
      playTapSound(i - 1);
      await say(String(i), { rate: 1 });
      await pause(120);
    }
  }, () => {
    setVisible(false);
    onShown();
  });

  const badge = (i: number) => (phase === "together" && i < badges ? i + 1 : null);
  let dots: React.ReactNode;
  if (pattern === "dice") {
    const at = DICE[n] ?? DICE[6];
    dots = (
      <div className="grid grid-cols-3 gap-3 p-5 rounded-[1.75rem] bg-white shadow-[inset_0_0_0_2.5px_var(--color-key-edge)]">
        {Array.from({ length: 9 }, (_, cell) => {
          const i = at.findIndex(([r, c]) => r * 3 + c === cell);
          return <Dot key={cell} size={dot} lit={i !== -1} badge={i !== -1 ? badge(i) : null} />;
        })}
      </div>
    );
  } else if (pattern === "frame") {
    dots = <Frame size={10} label="Ten frame" cell={(i) => (i < n ? <Dot size={dot * 0.7} badge={badge(i)} /> : null)} />;
  } else {
    dots = <div className="flex gap-4">{Array.from({ length: n }, (_, i) => <Dot key={i} size={dot} badge={badge(i)} />)}</div>;
  }

  return (
    <>
      <div className="tray flex-1 min-h-[230px] p-5 flex items-center justify-center gap-5 relative">
        <div role="img" aria-label={visible ? `${n} dots` : "The dots are hidden"} data-visible={visible}
          className={`transition-opacity duration-150 ${visible ? "opacity-100" : "opacity-0"}`}>
          {dots}
        </div>
        {!visible && (
          <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="stage w-32 h-32 sm:w-40 sm:h-40 rounded-[2rem] flex items-center justify-center text-white text-[72px] font-black">?</span>
          </div>
        )}
        <button type="button" disabled={!canAnswer(phase) || visible} aria-label="Look again"
          onClick={() => {
            peeks.current += 1;
            flash();
          }}
          className="key key-sun session-still w-16 h-16 sm:w-20 sm:h-20 rounded-full absolute right-4 bottom-4">
          <Eye className="w-8 h-8 sm:w-10 sm:h-10" />
        </button>
      </div>
      <Keypad max={10} phase={phase} onPick={(answer) => {
        const d = diagnoseFlash(n, answer, peeks.current);
        onAnswer(d);
        return d.correct;
      }} />
    </>
  );
}

// ---------------------------------------------------------------------------
// More or fewer
// ---------------------------------------------------------------------------

export function CompareTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"compare">>) {
  const { a, b, spread, numerals } = item;
  const [tried, setTried] = useState<("a" | "b")[]>([]);
  const [paired, setPaired] = useState(0);
  const [counting, setCounting] = useState<number | null>(null);
  const big = useBig();
  const token = tokenFor(a * 7 + b);

  useEffect(() => {
    if (isFresh(phase)) {
      setPaired(0);
      setCounting(null);
    }
  }, [phase]);

  useTogether(phase, async (live) => {
    if (numerals) {
      // Count up from 1: the bigger number is the one we reach later.
      const top = Math.max(a, b);
      for (let i = 1; i <= top && live(); i++) {
        setCounting(i);
        if (i === Math.min(a, b) || i === top) await say(String(i), { rate: 1 });
        else await pause(i > 10 ? 120 : 220);
      }
      return;
    }
    for (let p = 1; p <= Math.min(a, b) && live(); p++) {
      setPaired(p);
      playTapSound(p - 1);
      await pause(450);
    }
    setPaired(Math.min(a, b) + 1);
    if (live()) await say("Look. Some are left over on one side.");
  }, onShown);

  function side(key: "a" | "b", count: number) {
    const out = tried.includes(key);
    const wide = spread === key;
    const leftover = phase === "together" && paired > Math.min(a, b);
    return (
      <button type="button" data-answer={key} disabled={!canAnswer(phase) || out}
        aria-label={numerals ? `The number ${count}` : `${key === "a" ? "Left" : "Right"} side`}
        onClick={() => {
          const d = diagnoseCompare(item, key);
          if (!d.correct) setTried([...tried, key]);
          onAnswer(d);
        }}
        className={`key flex-1 min-w-0 min-h-[180px] sm:min-h-[220px] rounded-[1.75rem] px-3 py-6 sm:px-5 sm:py-8 ${out ? "key-wrong anim-shake" : "key-white"} session-still`}>
        {numerals ? (
          <span className={`text-[96px] sm:text-[140px] font-black leading-none tabular-nums ${counting !== null && counting >= count ? "text-buddy" : ""}`}>{count}</span>
        ) : (
          <span className={`w-full flex flex-wrap content-center items-center ${wide ? "justify-around gap-x-3 gap-y-8 sm:gap-y-10" : `justify-center gap-1 mx-auto ${big ? "max-w-[18rem]" : "max-w-[12.5rem]"}`}`}>
            {Array.from({ length: count }, (_, i) => {
              const isPaired = phase === "together" && i < paired && i < Math.min(a, b);
              const extra = leftover && i >= Math.min(a, b);
              return (
                <span key={i} className={`rounded-xl ${isPaired ? "bg-buddy-tint shadow-[inset_0_0_0_2.5px_var(--buddy)]" : ""} ${extra ? "anim-pulse-ring bg-sun-tint" : ""}`}>
                  <PixelToken token={token} size={wide ? (big ? 88 : 56) : big ? 72 : 44} />
                </span>
              );
            })}
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="tray flex-1 min-h-[260px] p-4 sm:p-5 flex items-center justify-center">
      {/* The two cards grow with what is on them (both as tall as the fuller one), not with the screen. */}
      <div className="w-full max-w-[46rem] flex items-stretch gap-3 sm:gap-5">
        {side("a", a)}
        {side("b", b)}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// One more, one less
// ---------------------------------------------------------------------------

export function StepTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"step">>) {
  const { n, show } = item;
  const more = item.skill === "one-more";
  const result = n + (more ? 1 : -1);
  const { taps, setTaps, tap, on, again } = useTaps(phase);
  const [moved, setMoved] = useState(false);
  const [badges, setBadges] = useState<Record<string, number>>({});
  const clock = useClock();
  const big = useBig();
  const token = tokenFor(n);

  useEffect(() => {
    const id = setTimeout(() => setMoved(true), 1100);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    if (isFresh(phase)) {
      setTaps([]);
      setBadges({});
      clock.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useTogether(phase, async (live) => {
    setMoved(true);
    if (show === "dots") {
      const keys = [...Array.from({ length: more ? n : n - 1 }, (_, i) => `a${i}`), ...(more ? ["b0"] : [])];
      for (let i = 0; i < keys.length && live(); i++) {
        setBadges((x) => ({ ...x, [keys[i]]: i + 1 }));
        playTapSound(i);
        await say(String(i + 1), { rate: 1 });
      }
      return;
    }
    await say(String(n), { rate: 0.9 });
    if (!live()) return;
    setBadges({ b0: result });
    playTapSound(4);
    await say(`${more ? "One more makes" : "One less makes"} ${result}.`, { rate: 0.9 });
  }, onShown);

  const counter = (group: "a" | "b", i: number, gone = false) => (
    <Counter key={`${group}${i}`} data={`${group}${i}`} token={token} size={big ? 62 : 40} on={on(group, i)} gone={gone}
      badge={badges[`${group}${i}`] ?? null} shake={again === `${group}${i}`} onTap={gone ? undefined : () => tap(group, i)}
      label={gone ? "Leaving" : undefined} />
  );

  let board: React.ReactNode;
  if (show === "dots") {
    board = (
      <div className="flex flex-wrap justify-center content-center gap-3 sm:gap-4 max-w-[600px]">
        {Array.from({ length: n }, (_, i) => counter("a", i, !more && moved && i === n - 1))}
        {more && moved && <span className="anim-pop">{counter("b", 0)}</span>}
      </div>
    );
  } else if (show === "cup") {
    board = (
      <div className="flex items-center gap-4 sm:gap-8">
        <Cup n={n} label={`${n} under the cup`} />
        <span aria-hidden="true" className="text-[44px] font-black leading-none">{more ? "+" : "−"}</span>
        <span className={moved ? "anim-pop" : "opacity-0"}>{counter("b", 0)}</span>
      </div>
    );
  } else {
    board = (
      <div className="flex items-center gap-4 sm:gap-6" role="img" aria-label={`${n}, one ${more ? "more" : "less"}`}>
        <span className="key key-white session-still w-36 h-36 sm:w-44 sm:h-44 rounded-[2rem] text-[84px] sm:text-[110px] font-black tabular-nums">{n}</span>
        <span className={`key ${more ? "key-sun" : "key-coral"} session-still w-20 h-20 rounded-full`} aria-hidden="true">
          {more ? <ArrowUp className="w-10 h-10" strokeWidth={3.5} /> : <ArrowDown className="w-10 h-10" strokeWidth={3.5} />}
        </span>
        {badges.b0 != null && (
          <span className="anim-pop key key-buddy session-still w-36 h-36 sm:w-44 sm:h-44 rounded-[2rem] text-[84px] sm:text-[110px] font-black tabular-nums">{badges.b0}</span>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="tray flex-1 min-h-[230px] p-5 flex items-center justify-center">{board}</div>
      <Keypad max={keysFor(item)} phase={phase} onPick={(answer) => {
        const d = diagnoseStep(item, taps, answer, clock.ms());
        onAnswer(d);
        return d.correct;
      }} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Eleven to twenty
// ---------------------------------------------------------------------------

export function TeenTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"teen">>) {
  const { n } = item;
  const extra = n - 10;
  const { taps, setTaps, tap, on } = useTaps(phase);
  const [glow, setGlow] = useState(false);
  const [badges, setBadges] = useState(0);
  const clock = useClock();
  const token = tokenFor(n + 1);

  useEffect(() => {
    if (isFresh(phase)) {
      setTaps([]);
      setGlow(false);
      setBadges(0);
      clock.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useTogether(phase, async (live) => {
    setTaps([]);
    setGlow(true);
    await say("Ten.", { rate: 0.9 });
    for (let i = 1; i <= extra && live(); i++) {
      setBadges(i);
      playTapSound(i);
      await say(String(10 + i), { rate: 1 });
      await pause(100);
    }
  }, onShown);

  return (
    <>
      <div className="tray flex-1 min-h-[230px] p-4 sm:p-5 flex flex-col md:flex-row items-center justify-center gap-3 sm:gap-4">
        <Frame size={10} glow={glow} label="A full ten frame" cell={(i) => (
          <CellThing token={token} on={on("a", i)} data={`a${i}`} label="Touch to count" onTap={() => tap("a", i)} />
        )} />
        <Frame size={10} label="The ones after ten" cell={(i) => i < extra ? (
          <CellThing token={token} on={on("b", i)} data={`b${i}`} label="Touch to count" onTap={() => tap("b", i)}
            badge={phase === "together" && i < badges ? 11 + i : null} />
        ) : null} />
      </div>
      <Keypad max={20} phase={phase} onPick={(answer) => {
        const d = diagnoseTeen(n, taps, answer, clock.ms());
        onAnswer(d);
        return d.correct;
      }} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Taking away
// ---------------------------------------------------------------------------

export function TakeTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"take">>) {
  const { n, k } = item;
  const left = n - k;
  const covered = item.skill === "take-cover";
  const { taps, setTaps, tap, on, again } = useTaps(phase);
  const [gone, setGone] = useState(false);
  const [badges, setBadges] = useState<Record<string, number>>({});
  const clock = useClock();
  const big = useBig();
  const token = tokenFor(n * 3 + k);

  useEffect(() => {
    const id = setTimeout(() => setGone(true), 1100);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    if (isFresh(phase)) {
      setTaps([]);
      setBadges({});
      clock.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useTogether(phase, async (live) => {
    setGone(true);
    setTaps([]);
    if (!covered) {
      for (let i = 0; i < left && live(); i++) {
        setBadges((x) => ({ ...x, [`a${i}`]: i + 1 }));
        playTapSound(i);
        await say(String(i + 1), { rate: 1 });
      }
      return;
    }
    await say(String(n), { rate: 0.9 });
    for (let i = 0; i < k && live(); i++) {
      setBadges((x) => ({ ...x, [`b${i}`]: n - 1 - i }));
      playTapSound(k - i);
      await say(String(n - 1 - i), { rate: 1 });
    }
  }, onShown);

  const counter = (group: "a" | "b", i: number, isGone: boolean) => (
    <Counter key={`${group}${i}`} data={`${group}${i}`} token={token} size={big ? 62 : 40} on={on(group, i)} gone={isGone && !covered}
      badge={badges[`${group}${i}`] ?? null} shake={again === `${group}${i}`} onTap={() => tap(group, i)}
      label={isGone ? "One that went away" : undefined} />
  );

  return (
    <>
      <div className="tray flex-1 min-h-[230px] p-5 flex items-center justify-center">
        {covered ? (
          <div className="flex items-center gap-4 sm:gap-8">
            <Cup n={n} label={`${n} were in the cup`} />
            <span aria-hidden="true" className="text-[44px] font-black leading-none">−</span>
            <div className={`flex flex-wrap gap-3 max-w-[14rem] ${gone ? "anim-pop" : "opacity-0"}`}>
              {Array.from({ length: k }, (_, i) => counter("b", i, true))}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap justify-center content-center gap-3 sm:gap-4 max-w-[600px]">
            {Array.from({ length: left }, (_, i) => counter("a", i, false))}
            {Array.from({ length: k }, (_, i) => (gone ? counter("b", i, true) : counter("b", i, false)))}
          </div>
        )}
      </div>
      <Keypad max={10} phase={phase} onPick={(answer) => {
        const d = diagnoseTake(item, taps, answer, clock.ms());
        onAnswer(d);
        return d.correct;
      }} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Number bonds: how many more to fill the frame?
// ---------------------------------------------------------------------------

export function BondTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"bond">>) {
  const { whole, part } = item;
  const [filled, setFilled] = useState<number[]>([]);
  const [badges, setBadges] = useState(0);
  const clock = useClock();
  const token = tokenFor(part + whole);

  useEffect(() => {
    if (isFresh(phase)) {
      setFilled([]);
      setBadges(0);
      clock.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useTogether(phase, async (live) => {
    setFilled([]);
    for (let i = 1; i <= whole - part && live(); i++) {
      setFilled(Array.from({ length: i }, (_, j) => part + j));
      setBadges(i);
      playTapSound(i);
      await say(String(i), { rate: 1 });
    }
  }, onShown);

  return (
    <>
      <div className="tray flex-1 min-h-[230px] p-5 flex items-center justify-center">
        <Frame size={whole} label={`${whole} frame`} cell={(i) => {
          if (i < part) return <CellThing token={token} on={false} label="Already here" />;
          const isFilled = filled.includes(i);
          return (
            <button type="button" data-empty={i} aria-pressed={isFilled} aria-label={isFilled ? "Filled" : "Empty space"}
              onClick={() => {
                if (!canAnswer(phase)) return;
                playTapSound(filled.length);
                setFilled(isFilled ? filled.filter((x) => x !== i) : [...filled, i]);
              }}
              className={`relative w-full h-full rounded-[0.9rem] flex items-center justify-center ${isFilled ? "bg-buddy-tint shadow-[inset_0_0_0_2.5px_var(--buddy)]" : "shadow-[inset_0_0_0_2px_var(--color-key-edge)]"}`}>
              {isFilled && <span className="opacity-70"><PixelToken token={token} size={38} /></span>}
              {phase === "together" && isFilled && i - part < badges && (
                <span className="anim-pop absolute -top-2 -right-2 w-7 h-7 rounded-full bg-ink text-white text-[15px] font-black flex items-center justify-center">
                  {i - part + 1}
                </span>
              )}
            </button>
          );
        }} />
      </div>
      <Keypad max={10} phase={phase} onPick={(answer) => {
        const d = diagnoseBond(item, filled.length, answer, clock.ms());
        onAnswer(d);
        return d.correct;
      }} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Make ten: 8 + 5 is 10 + 3
// ---------------------------------------------------------------------------

export function MakeTenTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"make-ten">>) {
  const { a, b } = item;
  const room = 10 - a;
  const [moved, setMoved] = useState(0);
  const [counted, setCounted] = useState<number[]>([]);
  const [badges, setBadges] = useState<Record<number, number>>({});
  const clock = useClock();
  const tokenA = tokenFor(a);
  const tokenB = tokenFor(a + 1);

  useEffect(() => {
    if (isFresh(phase)) {
      setMoved(0);
      setCounted([]);
      setBadges({});
      clock.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useTogether(phase, async (live) => {
    setMoved(0);
    setCounted([]);
    for (let i = 1; i <= room && live(); i++) {
      setMoved(i);
      playTapSound(i);
      await say(String(a + i), { rate: 1 });
    }
    if (!live()) return;
    await say("Ten!", { rate: 0.9 });
    for (let i = 0; i < b - room && live(); i++) {
      setBadges((x) => ({ ...x, [i]: 11 + i }));
      playTapSound(room + i);
      await say(String(11 + i), { rate: 1 });
    }
  }, onShown);

  // The loose ones still outside the frame.
  const loose = b - moved;
  return (
    <>
      <div className="tray flex-1 min-h-[230px] p-4 sm:p-5 flex flex-col items-center justify-center gap-4">
        <Frame size={10} glow={moved >= room} label="Ten frame" cell={(i) => {
          if (i < a) return <CellThing token={tokenA} on={false} label="In the frame" />;
          if (i < a + moved) return <CellThing token={tokenB} on={false} label="Moved in" />;
          return null;
        }} />
        <div className="flex flex-wrap justify-center gap-2.5 sm:gap-3 min-h-[4rem]" aria-label={`${loose} more outside the frame`}>
          {Array.from({ length: loose }, (_, i) => (
            <Counter key={i} data={`b${i}`} token={tokenB} size={40} on={counted.includes(i)} badge={badges[i] ?? null}
              label={moved < room ? "Touch to move into the frame" : "Touch to count"}
              onTap={() => {
                if (!canAnswer(phase)) return;
                playTapSound(moved + counted.length);
                if (moved < room) setMoved(moved + 1);
                else setCounted(counted.includes(i) ? counted : [...counted, i]);
              }} />
          ))}
        </div>
      </div>
      <Keypad max={20} phase={phase} onPick={(answer) => {
        const d: Diagnosis = diagnoseMakeTen(item, moved, counted.length, answer, clock.ms());
        onAnswer(d);
        return d.correct;
      }} />
    </>
  );
}
