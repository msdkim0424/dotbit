// The first number puzzles: counting, adding, quick looks, more or fewer, one more and one less, the teens, taking
// away, number bonds and making ten. Each records what the child touched, because that is how the engine tells
// counting from knowing.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Eye } from "lucide-react";
import { playTapSound } from "../../lib/sfx";
import {
  diagnoseAdd, diagnoseBond, diagnoseCompare, diagnoseCount, diagnoseFlash, diagnoseMakeTen, diagnoseStep, diagnoseTake,
  diagnoseTeen, keysFor,
} from "../engine";
import { pause, say } from "../voice";
import { Board, Choice, Cup, CUP, EmptyPeg, Frame, frameSize, Keypad, Pile, pileSize, Sign, Stones, stonesSize, Thing, type Size } from "./parts";
import { canAnswer, useClock, useFresh, useSoon, useTaps, useTogether, type Of, type TaskProps } from "./shared";

export const upTo = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Two things with a sign between them: beside each other in a wide space, one above the other in a tall one. */
const two = (a: { wide: Size; tall: Size }, b: { wide: Size; tall: Size }, sign = 1.3) => ({
  wide: [a.wide[0] + b.wide[0] + sign, Math.max(a.wide[1], b.wide[1])] as Size,
  tall: [Math.max(a.tall[0], b.tall[0]), a.tall[1] + b.tall[1] + sign] as Size,
});
/** Whichever of the two is bigger, so nothing changes size when one takes the other's place. */
const either = (a: Size, b: Size): Size => [Math.max(a[0], b[0]), Math.max(a[1], b[1])];

/** Says a number for each step, and lets `mark` show it. */
export async function countOut(from: number, to: number, live: () => boolean, mark: (n: number) => void) {
  for (let n = from; n <= to && live(); n++) {
    mark(n);
    playTapSound(n - from);
    await say(String(n), { rate: 1 });
    await pause(100);
  }
}

// ---------------------------------------------------------------------------
// Counting and adding
// ---------------------------------------------------------------------------

export function CountTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"count">>) {
  const { n } = item;
  const { taps, setTaps, tap, on, again } = useTaps(phase);
  const [counted, setCounted] = useState(0);
  const clock = useClock();
  // A loose scatter, so the child has to keep track of which ones they've counted.
  const nudge = () => `${(Math.random() * 0.36 - 0.18).toFixed(2)}em`;
  const nudges = useMemo(() => upTo(10).map(() => ({ left: nudge(), top: nudge() })), []);

  useFresh(phase, () => {
    setTaps([]);
    setCounted(0);
    clock.reset();
  });
  useTogether(phase, async (live) => {
    setTaps([]);
    await countOut(1, n, live, setCounted);
  }, onShown);

  return (
    <>
      <Board {...pileSize(n, 1.5)} most={120}>
        <Pile n={n} step={1.5}>
          {upTo(n).map((i) => (
            <Thing key={i} id={`a${i}`} on={on("a", i) || i < counted} n={i < counted ? i + 1 : null} again={again === `a${i}`}
              onTap={() => tap("a", i)} style={nudges[i]} />
          ))}
        </Pile>
      </Board>
      <Keypad max={10} phase={phase} onAnswer={onAnswer} judge={(x) => diagnoseCount(n, taps, x, clock.ms())} />
    </>
  );
}

export function AddTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"add">>) {
  const { a, b } = item;
  const covered = item.skill === "add-cover";
  const { taps, setTaps, tap, on, again } = useTaps(phase);
  const [counted, setCounted] = useState(0);
  const clock = useClock();

  useFresh(phase, () => {
    setTaps([]);
    setCounted(0);
    clock.reset();
  });
  useTogether(phase, async (live) => {
    setTaps([]);
    await countOut(1, a + b, live, setCounted);
  }, onShown);

  const pile = (group: "a" | "b", n: number, before: number) => (
    <Pile n={n}>
      {upTo(n).map((i) => {
        const order = before + i + 1;
        return (
          <Thing key={i} id={`${group}${i}`} blue={group === "b"} on={on(group, i) || order <= counted} n={order <= counted ? order : null}
            again={again === `${group}${i}`} onTap={() => tap(group, i)} />
        );
      })}
    </Pile>
  );
  const left = pileSize(a);
  const cup = { wide: either(left.wide, CUP), tall: either(left.tall, CUP) };
  return (
    <>
      <Board {...two(covered ? cup : left, pileSize(b))}>
        {covered && phase !== "together" ? <Cup n={a} label={`${a} hiding under a cup`} /> : pile("a", a, 0)}
        <Sign>+</Sign>
        {pile("b", b, a)}
      </Board>
      <Keypad max={10} phase={phase} onAnswer={onAnswer} judge={(x) => diagnoseAdd({ a, b, covered }, taps, x, clock.ms())} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Quick look (subitizing)
// ---------------------------------------------------------------------------

/** Which of nine places the dots of a die take. */
const DICE: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

/** Beads for a moment, then a lid. Touching the lid gives another look, and that is noted. */
export function FlashTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"flash">>) {
  const { n, pattern, ms } = item;
  const [visible, setVisible] = useState(false);
  const [counted, setCounted] = useState(0);
  const peeks = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  function flash(delay = 0) {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setVisible(true);
      timer.current = setTimeout(() => setVisible(false), ms);
    }, delay);
  }
  useEffect(() => {
    flash(500);
    return () => clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useFresh(phase, () => {
    setCounted(0);
    flash(300);
  });
  useTogether(phase, async (live) => {
    clearTimeout(timer.current);
    setVisible(true);
    await countOut(1, n, live, setCounted);
  }, () => {
    setVisible(false);
    onShown();
  });

  // Always the same plate for a pattern, so its size never gives the number away.
  const places = pattern === "frame" ? 10 : pattern === "line" ? 4 : 9;
  const taken = pattern === "dice" ? DICE[n] ?? DICE[6] : upTo(n);
  const across = pattern === "frame" ? 5 : pattern === "line" ? 4 : 3;
  return (
    <>
      <Board wide={[across * 1.2 + 0.7, (places / across) * 1.2 + 0.7]} most={96}>
        <div className="plate" data-visible={visible}>
          <div role="img" aria-label={visible ? `${n} dots` : "The dots are hidden"} className="plate-beads"
            data-centered={pattern === "line" || undefined} style={{ "--across": across } as React.CSSProperties}>
            {upTo(places).map((place) => {
              const i = taken.indexOf(place);
              if (i === -1) return pattern === "line" ? null : <span key={place} className={pattern === "frame" ? "peg" : ""} />;
              return <Thing key={place} on={i < counted} n={i < counted ? i + 1 : null} />;
            })}
          </div>
          <button type="button" className="lid" aria-label="Look again" disabled={!canAnswer(phase) || visible}
            onClick={() => {
              peeks.current += 1;
              flash();
            }}>
            <Eye aria-hidden="true" />
          </button>
        </div>
      </Board>
      <Keypad max={10} phase={phase} onAnswer={onAnswer} judge={(x) => diagnoseFlash(n, x, peeks.current)} />
    </>
  );
}

// ---------------------------------------------------------------------------
// More or fewer
// ---------------------------------------------------------------------------

export function CompareTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"compare">>) {
  const { a, b, spread, numerals } = item;
  const [paired, setPaired] = useState(0);
  const [reached, setReached] = useState(0);
  const small = Math.min(a, b);
  const big = Math.max(a, b);

  useFresh(phase, () => {
    setPaired(0);
    setReached(0);
  });
  useTogether(phase, async (live) => {
    if (numerals) {
      // Count up from 1: the bigger number is the one we reach later.
      for (let i = 1; i <= big && live(); i++) {
        setReached(i);
        if (i === small || i === big) await say(String(i), { rate: 1 });
        else await pause(i > 10 ? 120 : 220);
      }
      return;
    }
    for (let p = 1; p <= small && live(); p++) {
      setPaired(p);
      playTapSound(p - 1);
      await pause(450);
    }
    setPaired(small + 1);
    if (live()) await say("Look. Some are left over on one side.");
  }, onShown);

  // Both sides use beads of one size: a bigger bead is not a bigger number.
  const side = (key: "a" | "b", n: number) => (
    <Choice key={key} value={key} phase={phase} onAnswer={onAnswer} judge={() => diagnoseCompare(item, key)}
      label={numerals ? `The number ${n}` : `${key === "a" ? "Left" : "Right"} side`} lit={reached >= n} className="side">
      {numerals ? <span className="side-number">{n}</span> : (
        <span className="side-beads" data-spread={spread === key || undefined}>
          {upTo(n).map((i) => (
            <Thing key={i} blue={key === "b"} on={i < Math.min(paired, small)} again={paired > small && i >= small} />
          ))}
        </span>
      )}
    </Choice>
  );
  return (
    <div className="sides">
      {side("a", a)}
      {side("b", b)}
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
  const [moved, setMoved] = useSoon();
  const [counted, setCounted] = useState(0);
  const [told, setTold] = useState(false);
  const clock = useClock();

  useFresh(phase, () => {
    setTaps([]);
    setCounted(0);
    setTold(false);
    clock.reset();
  });
  useTogether(phase, async (live) => {
    setMoved(true);
    if (show === "dots") {
      await countOut(1, result, live, setCounted);
      return;
    }
    await say(String(n), { rate: 0.9 });
    if (!live()) return;
    setTold(true);
    playTapSound(4);
    await say(`${more ? "One more makes" : "One less makes"} ${result}.`, { rate: 0.9 });
  }, onShown);

  let board: React.ReactNode;
  if (show === "dots") {
    const room = more ? n + 1 : n;
    board = (
      <Board {...pileSize(room, 1.34)}>
        <Pile n={room} step={1.34}>
          {upTo(room).map((i) => {
            // The one that comes, or the one that goes, is the last.
            const last = i === room - 1;
            const [group, index] = more && last ? (["b", 0] as const) : (["a", i] as const);
            const gone = !more && last && moved;
            return (
              <Thing key={i} id={`${group}${index}`} blue={more && last} on={on(group, index) || i < counted} n={i < counted ? i + 1 : null}
                again={again === `${group}${index}`} arriving={more && last ? moved : undefined} gone={gone}
                label={gone ? "Leaving" : undefined} onTap={() => tap(group, index)} />
            );
          })}
        </Pile>
      </Board>
    );
  } else if (show === "cup") {
    board = (
      <Board {...two({ wide: CUP, tall: CUP }, pileSize(1))}>
        <Cup n={told && !more ? result : n} label={`${n} under the cup`} />
        <Sign>{more ? "+" : "−"}</Sign>
        <Thing id="b0" blue={more} on={on("b", 0) || (told && more)} n={told && more ? result : null} arriving={moved} again={again === "b0"}
          onTap={() => tap("b", 0)} />
      </Board>
    );
  } else {
    // On a number line one more is to the right, one less to the left.
    board = (
      <Board {...stonesSize(2)} most={190}>
        <Stones numbers={more ? [n, null] : [null, n]} jump={more ? "+1" : "−1"} at={told ? (more ? 1 : 0) : -1}
          answer={told ? result : null} label={`${n}, one ${more ? "more" : "less"}`} />
      </Board>
    );
  }
  return (
    <>
      {board}
      <Keypad max={keysFor(item)} phase={phase} onAnswer={onAnswer} judge={(x) => diagnoseStep(item, taps, x, clock.ms())} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Eleven to twenty
// ---------------------------------------------------------------------------

/** Two pegboards: beside each other in a wide space, one above the other in a tall one. */
const TEN = { wide: frameSize(10), tall: frameSize(10) };
export const BOARDS = two(TEN, TEN, 0.5);
/** The same two with a plus between them. */
export const ADDED = two(TEN, TEN);

export function TeenTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"teen">>) {
  const { n } = item;
  const { taps, setTaps, tap, on, again } = useTaps(phase);
  const [ten, setTen] = useState(false);
  const [counted, setCounted] = useState(0);
  const clock = useClock();

  useFresh(phase, () => {
    setTaps([]);
    setTen(false);
    setCounted(0);
    clock.reset();
  });
  useTogether(phase, async (live) => {
    setTaps([]);
    setTen(true);
    await say("Ten.", { rate: 0.9 });
    await countOut(11, n, live, setCounted);
  }, onShown);

  return (
    <>
      <Board {...BOARDS}>
        <Frame size={10} full={ten} label="A full ten frame" cell={(i) => (
          <Thing id={`a${i}`} on={on("a", i) || ten} n={ten && i === 9 ? 10 : null} again={again === `a${i}`} onTap={() => tap("a", i)} />
        )} />
        <Frame size={10} label="The ones after ten" cell={(i) => i < n - 10 && (
          <Thing id={`b${i}`} blue on={on("b", i) || 11 + i <= counted} n={11 + i <= counted ? 11 + i : null} again={again === `b${i}`}
            onTap={() => tap("b", i)} />
        )} />
      </Board>
      <Keypad max={20} phase={phase} onAnswer={onAnswer} judge={(x) => diagnoseTeen(n, taps, x, clock.ms())} />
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
  const [gone, setGone] = useSoon();
  const [marks, setMarks] = useState<Record<string, number>>({});
  const clock = useClock();

  useFresh(phase, () => {
    setTaps([]);
    setMarks({});
    clock.reset();
  });
  useTogether(phase, async (live) => {
    setGone(true);
    setTaps([]);
    if (!covered) {
      await countOut(1, left, live, (i) => setMarks((m) => ({ ...m, [`a${i - 1}`]: i })));
      return;
    }
    await say(String(n), { rate: 0.9 });
    for (let i = 0; i < k && live(); i++) {
      setMarks((m) => ({ ...m, [`b${i}`]: n - 1 - i }));
      playTapSound(k - i);
      await say(String(n - 1 - i), { rate: 1 });
    }
  }, onShown);

  const thing = (group: "a" | "b", i: number, more: Partial<Parameters<typeof Thing>[0]> = {}) => {
    const key = `${group}${i}`;
    return (
      <Thing key={key} id={key} on={on(group, i) || key in marks} n={marks[key]} again={again === key} onTap={() => tap(group, i)}
        label={group === "b" && gone ? "One that went away" : undefined} {...more} />
    );
  };
  return (
    <>
      {covered ? (
        <Board {...two({ wide: CUP, tall: CUP }, pileSize(k))}>
          <Cup n={n} label={`${n} were in the cup`} />
          <Sign>−</Sign>
          <Pile n={k}>{upTo(k).map((i) => thing("b", i, { arriving: gone }))}</Pile>
        </Board>
      ) : (
        <Board {...pileSize(n, 1.34)}>
          <Pile n={n} step={1.34}>
            {upTo(left).map((i) => thing("a", i))}
            {upTo(k).map((i) => thing("b", i, { gone }))}
          </Pile>
        </Board>
      )}
      <Keypad max={10} phase={phase} onAnswer={onAnswer} judge={(x) => diagnoseTake(item, taps, x, clock.ms())} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Number bonds: how many more to fill the board?
// ---------------------------------------------------------------------------

export function BondTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"bond">>) {
  const { whole, part } = item;
  const [filled, setFilled] = useState<number[]>([]);
  const [counted, setCounted] = useState(0);
  const clock = useClock();

  useFresh(phase, () => {
    setFilled([]);
    setCounted(0);
    clock.reset();
  });
  useTogether(phase, async (live) => {
    setFilled([]);
    await countOut(1, whole - part, live, setCounted);
  }, onShown);

  return (
    <>
      <Board wide={frameSize(whole)}>
        <Frame size={whole} label={`${whole} frame`} full={filled.length === whole - part} cell={(i) => i < part ? <Thing /> : (
          <EmptyPeg i={i} on={filled.includes(i) || i - part < counted} n={i - part < counted ? i - part + 1 : null}
            onTap={() => {
              if (!canAnswer(phase)) return;
              playTapSound(filled.length);
              setFilled(filled.includes(i) ? filled.filter((x) => x !== i) : [...filled, i]);
            }} />
        )} />
      </Board>
      <Keypad max={10} phase={phase} onAnswer={onAnswer} judge={(x) => diagnoseBond(item, filled.length, x, clock.ms())} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Make ten: 8 + 5 is 10 + 3
// ---------------------------------------------------------------------------

export function MakeTenTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"make-ten">>) {
  const { a, b } = item;
  const room = 10 - a;
  /** Which of the loose beads are in the board now. */
  const [inside, setInside] = useState<number[]>([]);
  const [touched, setTouched] = useState<number[]>([]);
  const [counted, setCounted] = useState(0);
  const clock = useClock();
  const full = inside.length >= room;

  useFresh(phase, () => {
    setInside([]);
    setTouched([]);
    setCounted(0);
    clock.reset();
  });
  useTogether(phase, async (live) => {
    setInside([]);
    setTouched([]);
    await countOut(a + 1, 10, live, (x) => setInside(upTo(x - a)));
    if (!live()) return;
    await say("Ten!", { rate: 0.9 });
    await countOut(11, a + b, live, setCounted);
  }, onShown);

  const board = { wide: frameSize(10), tall: frameSize(10) };
  return (
    <>
      <Board {...two(board, pileSize(b, 1.24), 0.7)}>
        <Frame size={10} full={full} label="Ten frame" cell={(i) => i < a ? <Thing /> : i < a + inside.length && <Thing blue arriving />} />
        <div role="group" aria-label={`${b - inside.length} more outside the frame`}>
          <Pile n={b} step={1.24}>
            {upTo(b).map((i) => {
              // One that went into the board leaves its place empty, so nothing moves under a finger.
              if (inside.includes(i)) return <span key={i} className="thing" />;
              const order = 11 + i - room;
              return (
                <Thing key={i} id={`b${i}`} blue on={touched.includes(i) || (order >= 11 && order <= counted)} n={order >= 11 && order <= counted ? order : null}
                  label={full ? "Touch to count" : "Touch to move into the frame"}
                  onTap={() => {
                    if (!canAnswer(phase)) return;
                    playTapSound(inside.length + touched.length);
                    if (!full) setInside([...inside, i]);
                    else if (!touched.includes(i)) setTouched([...touched, i]);
                  }} />
              );
            })}
          </Pile>
        </div>
      </Board>
      <Keypad max={20} phase={phase} onAnswer={onAnswer} judge={(x) => diagnoseMakeTen(item, inside.length, touched.length, x, clock.ms())} />
    </>
  );
}
