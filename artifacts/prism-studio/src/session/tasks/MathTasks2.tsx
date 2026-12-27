// Grade 1-2 math screens: doubles, adding and taking away within 20, missing numbers, story problems, tens and
// ones, comparing, counting by 2s 5s and 10s, ten more and less, adding and taking away bigger numbers, clocks,
// coins and shapes. Every screen has something to touch, and records what was touched, because that is how the
// engine tells counting from knowing.
import React, { useRef, useState } from "react";
import { RotateCcw, RotateCw } from "lucide-react";
import { playTapSound } from "../../lib/sfx";
import {
  diagnoseAdd20, diagnoseAdd2d, diagnoseClock, diagnoseCoins, diagnoseCompare2d, diagnoseDouble, diagnoseMissing,
  diagnosePlace, diagnoseShape, diagnoseSkip, diagnoseStory, diagnoseTake20, diagnoseTake2d, diagnoseTenMore,
  onesOf, tensOf, type Diagnosis,
} from "../engine";
import { STORIES, shapePoints, SIDES, timeText, type ShapeLook } from "../contentMath2";
import { pause, say } from "../voice";
import { BlockBoard, Blocks, blocksWidth } from "./Blocks";
import { ADDED, BOARDS, countOut, upTo } from "./NumberTasks";
import {
  Answers, Board, Choice, Cup, Done, EmptyPeg, Frame, frameSize, Keypad, Pile, pileSize, Sign, Stones, stonesSize, Thing,
} from "./parts";
import { canAnswer, useClock, useFresh, useSoon, useTaps, useTogether, type Of, type Phase, type TaskProps } from "./shared";

/** Three numbers (or times, or amounts) to choose from. */
function Numbers<T extends string | number>({ options, phase, judge, onAnswer, unit = "", label }: {
  options: T[];
  phase: Phase;
  judge: (x: T) => Diagnosis;
  onAnswer: (d: Diagnosis) => void;
  unit?: string;
  label?: (x: T) => string;
}) {
  return (
    <Answers count={options.length} longest={Math.max(...options.map((x) => `${x}${unit}`.length))}>
      {options.map((x) => (
        <Choice key={x} value={x} label={label?.(x) ?? String(x)} phase={phase} judge={() => judge(x)} onAnswer={onAnswer}>{x}{unit}</Choice>
      ))}
    </Answers>
  );
}

const Equation = ({ children, label }: { children: React.ReactNode; label?: string }) => (
  <p className="equation" aria-label={label}>{children}</p>
);

// ---------------------------------------------------------------------------
// Doubles: two boards that line up
// ---------------------------------------------------------------------------

export function DoubleTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"double">>) {
  const { a, b } = item;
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

  const board = (group: "a" | "b", n: number, before: number) => (
    <Frame size={10} label={`${n} in this frame`} cell={(i) => {
      const order = before + i + 1;
      return i < n && (
        <Thing id={`${group}${i}`} blue={group === "b"} on={on(group, i) || order <= counted} n={order <= counted ? order : null}
          again={again === `${group}${i}`} onTap={() => tap(group, i)} />
      );
    }} />
  );
  return (
    <>
      <Board {...ADDED}>
        {board("a", a, 0)}
        <Sign>+</Sign>
        {board("b", b, a)}
      </Board>
      <Keypad max={20} phase={phase} onAnswer={onAnswer} judge={(x) => diagnoseDouble(item, taps, x, clock.ms())} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Adding within 20: keep one number in your head, count on the other
// ---------------------------------------------------------------------------

export function Add20Task({ item, phase, onAnswer, onShown }: TaskProps<Of<"add-20">>) {
  const { a, b } = item;
  const [held, setHeld] = useState<"a" | "b" | null>(null);
  const { taps, setTaps, tap, on, again } = useTaps(phase);
  const [counted, setCounted] = useState(0);
  const clock = useClock();

  useFresh(phase, () => {
    setHeld(null);
    setTaps([]);
    setCounted(0);
    clock.reset();
  });
  useTogether(phase, async (live) => {
    setTaps([]);
    setHeld(a >= b ? "a" : "b");
    await say(String(Math.max(a, b)), { rate: 0.9 });
    await countOut(Math.max(a, b) + 1, a + b, live, setCounted);
  }, onShown);

  const side = (group: "a" | "b", n: number) => (
    <div className="held-side" data-side={group}>
      {/* Touching the number puts all of its beads under the cup, with the number on it. */}
      <button type="button" data-hold={group} className="hold" aria-pressed={held === group} disabled={!canAnswer(phase)}
        aria-label={held === group ? `${n} is in your head. Touch to let it out.` : `Keep ${n} in your head`}
        onClick={() => {
          playTapSound(2);
          setHeld(held === group ? null : group);
        }}>
        {held === group ? <Cup n={n} label={`${n} in your head`} /> : <span className="key">{n}</span>}
      </button>
      {held !== group && (
        <Frame size={10} label={`${n} to count`} cell={(i) => {
          const order = a + b - n + i + 1;
          return i < n && (
            <Thing id={`${group}${i}`} blue={group === "b"} on={on(group, i) || order <= counted} n={order <= counted ? order : null}
              again={again === `${group}${i}`} onTap={() => tap(group, i)} />
          );
        }} />
      )}
    </div>
  );
  return (
    <>
      <Board wide={[13.8, 4]} tall={[6.2, 7]}>
        {side("a", a)}
        <Sign>+</Sign>
        {side("b", b)}
      </Board>
      <Keypad max={20} phase={phase} onAnswer={onAnswer}
        judge={(x) => diagnoseAdd20(item, held, taps.filter((t) => t.group !== held), x, clock.ms())} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Taking away within 20: touch the ones that go
// ---------------------------------------------------------------------------

export function Take20Task({ item, phase, onAnswer, onShown }: TaskProps<Of<"take-20">>) {
  const { n, k } = item;
  const [gone, setGone] = useState<number[]>([]);
  const clock = useClock();

  useFresh(phase, () => {
    setGone([]);
    clock.reset();
  });
  useTogether(phase, async (live) => {
    setGone([]);
    await say(String(n), { rate: 0.9 });
    // Take from the loose ones first, then from the ten: the last ones on the boards go first.
    for (let i = 1; i <= k && live(); i++) {
      setGone(upTo(i).map((j) => n - 1 - j));
      playTapSound(k - i);
      await say(String(n - i), { rate: 1 });
    }
  }, onShown);

  const cell = (at: number) => {
    const isGone = gone.includes(at);
    return (
      <Thing id={`c${at}`} gone={isGone} label={isGone ? "Taken away. Touch to put it back." : "Touch to take away"}
        onTap={() => {
          if (!canAnswer(phase)) return;
          playTapSound(gone.length);
          setGone(isGone ? gone.filter((x) => x !== at) : [...gone, at]);
        }} />
    );
  };
  return (
    <>
      <Board {...BOARDS}>
        <Frame size={10} label="A full ten" cell={cell} />
        <Frame size={10} label={`${n - 10} more`} cell={(i) => i < n - 10 && cell(10 + i)} />
      </Board>
      <Keypad max={20} phase={phase} onAnswer={onAnswer} judge={(x) => diagnoseTake20(item, gone.length, x, clock.ms())} />
    </>
  );
}

// ---------------------------------------------------------------------------
// The missing number: 3 + ? = 8
// ---------------------------------------------------------------------------

export function MissingTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"missing">>) {
  const { a, whole, first } = item;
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
    await countOut(1, whole - a, live, setCounted);
  }, onShown);

  const blank = <span className="blank">?</span>;
  return (
    <>
      <Equation label={first ? `${a} plus what makes ${whole}` : `What plus ${a} makes ${whole}`}>
        {first ? <>{a} + {blank}</> : <>{blank} + {a}</>} = {whole}
      </Equation>
      <Board wide={frameSize(whole, whole > 10 ? 10 : 5)} tall={frameSize(whole)}>
        <Frame size={whole} label={`${whole} spaces, ${a} filled`} full={filled.length === whole - a} cell={(i) => i < a ? <Thing /> : (
          <EmptyPeg i={i} on={filled.includes(i) || i - a < counted} n={i - a < counted ? i - a + 1 : null}
            onTap={() => {
              if (!canAnswer(phase)) return;
              playTapSound(filled.length);
              setFilled(filled.includes(i) ? filled.filter((x) => x !== i) : [...filled, i]);
            }} />
        )} />
      </Board>
      <Keypad max={20} phase={phase} onAnswer={onAnswer} judge={(x) => diagnoseMissing(item, filled.length, x, clock.ms())} />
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
  const [marks, setMarks] = useState<Record<string, number>>({});
  const [matched, setMatched] = useState(0);
  const clock = useClock();

  useFresh(phase, () => {
    setTaps([]);
    setMarks({});
    setMatched(0);
    clock.reset();
  });
  useTogether(phase, async (live) => {
    setMoved(true);
    setTaps([]);
    if (st.kind === "compare") {
      for (let p = 1; p <= b && live(); p++) {
        setMatched(p);
        playTapSound(p - 1);
        await pause(300);
      }
    }
    const keys = st.kind === "separate" ? upTo(a - b).map((i) => `a${i}`)
      : st.kind === "compare" ? upTo(a - b).map((i) => `a${b + i}`)
      : [...upTo(a).map((i) => `a${i}`), ...upTo(b).map((i) => `b${i}`)];
    await countOut(1, keys.length, live, (n) => setMarks((m) => ({ ...m, [keys[n - 1]]: n })));
  }, onShown);

  const thing = (group: "a" | "b", i: number, picture: string, gone?: boolean) => {
    const key = `${group}${i}`;
    const paired = i < matched && (group === "b" || i < b);
    return (
      <Thing key={key} id={key} picture={picture} on={on(group, i) || paired || key in marks} n={marks[key]} gone={gone} again={again === key}
        arriving={st.kind === "join" && group === "b" ? moved : undefined} label={gone ? "Gone away" : undefined} onTap={() => tap(group, i)} />
    );
  };
  const line = (group: "a" | "b", n: number, picture: string) => <div className="story-line">{upTo(n).map((i) => thing(group, i, picture))}</div>;
  const rows = (n: number, across: number) => Math.ceil(n / across);
  const compare = st.kind === "compare";
  return (
    <>
      {st.kind === "separate" ? (
        <Board wide={[11.4, rows(a, 10) * 1.14]} tall={[5.7, rows(a, 5) * 1.14]} most={96}>
          <div className="story-line">
            {upTo(a - b).map((i) => thing("a", i, st.picture))}
            {upTo(b).map((i) => thing("b", i, st.picture, moved))}
          </div>
        </Board>
      ) : (
        <Board wide={[11.4 + (compare ? 1.6 : 0), (rows(a, 10) + rows(b, 10)) * 1.14 + 0.4]}
          tall={[5.7 + (compare ? 1.3 : 0), (rows(a, 5) + rows(b, 5)) * 1.14 + 0.4]} most={96}>
          {/* When comparing, both lines start at the same place, so the extra ones stick out. */}
          <div className="story" data-compare={compare || undefined}>
            {compare && <span>Mia</span>}
            {line("a", a, st.picture)}
            {compare && <span>Leo</span>}
            {line("b", b, st.other ?? st.picture)}
          </div>
        </Board>
      )}
      <Keypad max={20} phase={phase} onAnswer={onAnswer} judge={(x) => diagnoseStory(item, taps, x, clock.ms())} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Tens and ones: how many, or build it
// ---------------------------------------------------------------------------

/** What a block is worth when the bars are counted first: 10, 20, 30, 31, 32. */
const worth = (tens: number, kind: "ten" | "one", i: number) => (kind === "ten" ? (i + 1) * 10 : tens * 10 + i + 1);

/** The buddy counts bars, then the loose ones. */
async function countBlocks(tens: number, ones: number, live: () => boolean, mark: (n: number) => void) {
  for (let i = 0; i < tens + ones && live(); i++) {
    const n = i < tens ? worth(tens, "ten", i) : worth(tens, "one", i - tens);
    mark(n);
    playTapSound(i);
    await say(String(n), { rate: 1 });
  }
}

export function PlaceTask(props: TaskProps<Of<"place">>) {
  return props.item.build ? <BuildPlace {...props} /> : <ReadPlace {...props} />;
}

function ReadPlace({ item, phase, onAnswer, onShown }: TaskProps<Of<"place">>) {
  const { n, jumbled, options } = item;
  const T = tensOf(n), O = onesOf(n);
  const [touched, setTouched] = useState<string[]>([]);
  /** How far the buddy has counted. */
  const [counted, setCounted] = useState(0);
  const clock = useClock();

  useFresh(phase, () => {
    setTouched([]);
    setCounted(0);
    clock.reset();
  });
  useTogether(phase, async (live) => {
    setTouched([]);
    await countBlocks(T, O, live, setCounted);
  }, onShown);

  const touch = (key: string) => {
    if (!canAnswer(phase)) return;
    playTapSound(touched.length);
    if (!touched.includes(key)) setTouched([...touched, key]);
  };
  return (
    <>
      <BlockBoard across={blocksWidth(T, O) * 1.3} touch={{ tens: T, ones: O }}>
        <Blocks tens={T} ones={O} onesFirst={jumbled} label={`${T} tens and ${O} ones`}
          look={(kind, i) => (touched.includes(`${kind}${i}`) || worth(T, kind, i) <= counted ? "new" : undefined)}
          mark={(kind, i) => (worth(T, kind, i) <= counted ? worth(T, kind, i) : null)}
          onTen={(i) => touch(`ten${i}`)} onOne={(i) => touch(`one${i}`)} />
      </BlockBoard>
      <Numbers options={options} phase={phase} onAnswer={onAnswer} judge={(x) => diagnosePlace(item, x, touched.length, clock.ms())} />
    </>
  );
}

function BuildPlace({ item, phase, onAnswer, onShown }: TaskProps<Of<"place">>) {
  const { n } = item;
  const [tens, setTens] = useState(0);
  const [ones, setOnes] = useState(0);
  const clock = useClock();
  const clear = () => {
    setTens(0);
    setOnes(0);
  };

  useFresh(phase, () => {
    clear();
    clock.reset();
  });
  useTogether(phase, async (live) => {
    clear();
    await countBlocks(tensOf(n), onesOf(n), live, (x) => {
      setTens(tensOf(x));
      setOnes(onesOf(x));
    });
    if (live()) await pause(900);
    if (live()) clear();
  }, onShown);

  const open = canAnswer(phase);
  return (
    <>
      <Equation label={`Make ${n}`}>{n}</Equation>
      <BlockBoard across={20} touch={{ tens: Math.max(tens, tensOf(n)), ones }}>
        <Blocks tens={tens} ones={ones} label={`${tens} tens and ${ones} ones`}
          onTen={() => open && setTens(tens - 1)} onOne={() => open && setOnes(ones - 1)} />
      </BlockBoard>
      <div className="answers" style={{ "--n": 3 } as React.CSSProperties}>
        <button type="button" data-add="ten" className="key" aria-label="Add a ten" disabled={!open}
          onClick={() => {
            playTapSound(tens + ones);
            setTens(Math.min(9, tens + 1));
          }}>
          <i className="small-bar" /> 10
        </button>
        <button type="button" data-add="one" className="key" aria-label="Add a one" disabled={!open}
          onClick={() => {
            playTapSound(tens + ones);
            setOnes(Math.min(19, ones + 1));
          }}>
          <i className="bead small-one" /> 1
        </button>
        <Done disabled={!open || tens + ones === 0} onTap={() => onAnswer(diagnosePlace(item, { tens, ones }, tens + ones, clock.ms()))} />
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Comparing two-digit numbers
// ---------------------------------------------------------------------------

export function Compare2dTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"compare-2d">>) {
  const { a, b, blocks } = item;
  const [look, setLook] = useState<"tens" | "ones" | null>(null);

  useTogether(phase, async (live) => {
    setLook("tens");
    await say("Look at the tens first.", { rate: 0.95 });
    if (!live()) return;
    await pause(400);
    if (tensOf(a) !== tensOf(b)) return;
    setLook("ones");
    await say("The tens are the same, so look at the ones.", { rate: 0.95 });
  }, () => {
    setLook(null);
    onShown();
  });

  const side = (key: "a" | "b", n: number) => (
    <Choice key={key} value={key} label={`The number ${n}`} phase={phase} judge={() => diagnoseCompare2d(item, key)} onAnswer={onAnswer} className="side">
      <span className="side-number">
        <span className={look === "ones" ? "pale" : ""}>{tensOf(n)}</span>
        <span className={look === "tens" ? "pale" : ""}>{onesOf(n)}</span>
      </span>
      {blocks && <Blocks tens={tensOf(n)} ones={onesOf(n)} label={`${tensOf(n)} tens and ${onesOf(n)} ones`} />}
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
// Counting by 2s, 5s and 10s, and ten more or ten less
// ---------------------------------------------------------------------------

export function SkipTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"skip">>) {
  const { step, shown, options } = item;
  const [at, setAt] = useState(-1);
  const next = shown[shown.length - 1] + step;

  useTogether(phase, async (live) => {
    for (let i = 0; i <= shown.length && live(); i++) {
      setAt(i);
      playTapSound(i * 2);
      await say(String(shown[i] ?? next), { rate: 0.95 });
    }
  }, () => {
    setAt(-1);
    onShown();
  });

  return (
    <>
      <Board {...stonesSize(shown.length + 1)} most={170}>
        <Stones numbers={[...shown, null]} jump={`+${step}`} at={at} answer={at === shown.length ? next : null}
          label={`Counting by ${step}: ${shown.join(", ")}, and then?`} />
      </Board>
      <Numbers options={options} phase={phase} onAnswer={onAnswer} judge={(x) => diagnoseSkip(item, x)} />
    </>
  );
}

export function TenMoreTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"ten-more">>) {
  const { n, dir, blocks, options } = item;
  const [moved, setMoved] = useSoon();
  const [told, setTold] = useState(false);
  const T = tensOf(n), O = onesOf(n);

  useTogether(phase, async (live) => {
    setMoved(true);
    await say(String(n), { rate: 0.95 });
    if (!live()) return;
    setTold(true);
    playTapSound(5);
    await say(String(n + 10 * dir), { rate: 0.95 });
  }, () => {
    setTold(false);
    onShown();
  });

  const room = dir > 0 ? T + 1 : T;
  const line = (
    <Stones numbers={dir > 0 ? [n, null] : [null, n]} jump={dir > 0 ? "+10" : "−10"} at={told ? (dir > 0 ? 1 : 0) : -1}
      answer={told ? n + 10 * dir : null} label={`${n}, ten ${dir > 0 ? "more" : "less"}`} />
  );
  return (
    <>
      {blocks ? (
        <>
          <div className="stones-line">{line}</div>
          <BlockBoard across={blocksWidth(room, O)}>
            <Blocks tens={dir > 0 && !moved ? T : room} ones={O} label={`${T} tens and ${O} ones`}
              look={(kind, i) => {
                if (kind === "one" || !moved || i !== room - 1) return undefined;
                return dir > 0 ? "new" : "gone";
              }} />
          </BlockBoard>
        </>
      ) : (
        <Board {...stonesSize(2)} most={190}>{line}</Board>
      )}
      <Numbers options={options} phase={phase} onAnswer={onAnswer} judge={(x) => diagnoseTenMore(item, x)} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Adding and taking away bigger numbers
// ---------------------------------------------------------------------------

/** The one thing to do with the blocks before answering. Its place is kept when there is nothing to do. */
const Act = ({ show, disabled, onTap, children }: { show: boolean; disabled: boolean; onTap: () => void; children: React.ReactNode }) => (
  <button type="button" className="key key-act act" style={{ visibility: show ? undefined : "hidden" }} disabled={disabled || !show} onClick={onTap}>
    {children}
  </button>
);

/** Push the two piles together, then make a ten out of ten ones. */
export function Add2dTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"add-2d">>) {
  const { a, b, options } = item;
  const [step, setStep] = useState<"apart" | "together" | "traded">("apart");
  const [counted, setCounted] = useState(0);
  const did = useRef({ combined: false, traded: false });
  const clock = useClock();
  const tensAll = tensOf(a) + tensOf(b), onesAll = onesOf(a) + onesOf(b);
  const enough = onesAll >= 10;
  const tens = step === "traded" ? tensAll + 1 : tensAll;
  const ones = step === "traded" ? onesAll - 10 : onesAll;

  useFresh(phase, () => {
    setStep("apart");
    setCounted(0);
    did.current = { combined: false, traded: false };
    clock.reset();
  });
  useTogether(phase, async (live) => {
    setStep("together");
    await pause(600);
    if (enough && live()) {
      await say("Ten ones make a ten.", { rate: 0.95 });
      setStep("traded");
      playTapSound(6);
      await pause(500);
    }
    await countBlocks(tensOf(a + b), onesOf(a + b), live, setCounted);
  }, onShown);

  const pile = (n: number) => <Blocks tens={tensOf(n)} ones={onesOf(n)} label={`${n}: ${tensOf(n)} tens and ${onesOf(n)} ones`} />;
  // Room for the widest of the three pictures, so a bead is one size all the way through.
  const across = Math.max(
    blocksWidth(tensOf(a), onesOf(a)) + blocksWidth(tensOf(b), onesOf(b)) + 2.6,
    blocksWidth(tensAll, onesAll),
  );
  return (
    <>
      <Equation>{a} + {b}</Equation>
      <BlockBoard across={across}>
        {step === "apart" ? <>{pile(a)}<Sign>+</Sign>{pile(b)}</> : (
          <Blocks tens={tens} ones={ones} label={`${tens} tens and ${ones} ones`}
            look={(kind, i) => ((step === "traded" && kind === "ten" && i === tens - 1) || worth(tens, kind, i) <= counted ? "new" : undefined)}
            mark={(kind, i) => (worth(tens, kind, i) <= counted ? worth(tens, kind, i) : null)} />
        )}
      </BlockBoard>
      <Act show={step === "apart" || (step === "together" && enough)} disabled={!canAnswer(phase)}
        onTap={() => {
          const trade = step === "together";
          playTapSound(trade ? 6 : 3);
          setStep(trade ? "traded" : "together");
          did.current[trade ? "traded" : "combined"] = true;
        }}>
        {step === "apart" ? "Push together" : "Make a ten"}
      </Act>
      <Numbers options={options} phase={phase} onAnswer={onAnswer} judge={(x) => diagnoseAdd2d(item, x, did.current, clock.ms())} />
    </>
  );
}

/** Touch blocks to take them, and break a ten when the ones run out. */
export function Take2dTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"take-2d">>) {
  const { a, b, options } = item;
  const [broken, setBroken] = useState(false);
  const [gone, setGone] = useState<string[]>([]);
  const did = useRef({ broke: false, crossed: 0 });
  const clock = useClock();
  const tens = tensOf(a) - (broken ? 1 : 0);
  const ones = onesOf(a) + (broken ? 10 : 0);

  useFresh(phase, () => {
    setBroken(false);
    setGone([]);
    did.current = { broke: false, crossed: 0 };
    clock.reset();
  });
  useTogether(phase, async (live) => {
    setGone([]);
    const swap = onesOf(b) > onesOf(a);
    setBroken(swap);
    if (swap) {
      await say("Let's swap a ten for ten ones.", { rate: 0.95 });
      playTapSound(6);
    }
    const from = { ten: tensOf(a) - (swap ? 1 : 0), one: onesOf(a) + (swap ? 10 : 0) };
    const take = async (kind: "ten" | "one", n: number, ms: number) => {
      for (let i = 1; i <= n && live(); i++) {
        setGone((x) => [...x, `${kind}${from[kind] - i}`]);
        playTapSound(i);
        await pause(ms);
      }
    };
    await take("one", onesOf(b), 250);
    await take("ten", tensOf(b), 350);
    if (live()) await say(String(a - b), { rate: 0.95 });
  }, onShown);

  const toggle = (key: string) => {
    if (!canAnswer(phase)) return;
    playTapSound(gone.length);
    if (!gone.includes(key)) did.current.crossed += 1;
    setGone(gone.includes(key) ? gone.filter((x) => x !== key) : [...gone, key]);
  };
  const standing = upTo(tens).filter((i) => !gone.includes(`ten${i}`));
  // Room for either way of having it, so breaking a ten doesn't change the size of a bead.
  const across = Math.max(blocksWidth(tensOf(a), onesOf(a)), blocksWidth(tensOf(a) - 1, onesOf(a) + 10));
  return (
    <>
      <Equation>{a} − {b}</Equation>
      <BlockBoard across={across} touch={{ tens: tensOf(a), ones: onesOf(a) + 10 }}>
        <Blocks tens={tens} ones={ones} label={`${tens} tens and ${ones} ones`}
          look={(kind, i) => (gone.includes(`${kind}${i}`) ? "gone" : broken && kind === "one" && i >= onesOf(a) ? "new" : undefined)}
          onTen={(i) => toggle(`ten${i}`)} onOne={(i) => toggle(`one${i}`)} />
      </BlockBoard>
      <Act show={!broken && standing.length > 0} disabled={!canAnswer(phase)}
        onTap={() => {
          playTapSound(6);
          // The last ten still there is the one that breaks. Any taken after it move up one place.
          const last = standing[standing.length - 1];
          setGone(gone.map((key) => (key.startsWith("ten") && Number(key.slice(3)) > last ? `ten${Number(key.slice(3)) - 1}` : key)));
          setBroken(true);
          did.current.broke = true;
        }}>
        Break a ten
      </Act>
      <Numbers options={options} phase={phase} onAnswer={onAnswer} judge={(x) => diagnoseTake2d(item, x, did.current, clock.ms())} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Clocks: read the time, or turn the hands to it
// ---------------------------------------------------------------------------

/** The time on a clock whose hands have been turned `minutes` on (or back) from 12:00. */
const timeAfter = (minutes: number) => {
  const now = ((minutes % 720) + 720) % 720;
  return { hour: Math.floor(now / 60) || 12, half: now % 60 === 30 };
};

/** `minutes` counts on past 12, so the hands never swing back round. `look` is the hand the buddy is talking about. */
function ClockFace({ minutes, look }: { minutes: number; look: "short" | "long" | null }) {
  const { hour, half } = timeAfter(minutes);
  const hand = (length: number, turn: number, name: "short" | "long") => (
    <line x1="50" y1="50" x2="50" y2={50 - length} className={`hand hand-${name}`} style={{ transform: `rotate(${turn}deg)` }}
      data-pale={(look && look !== name) || undefined} />
  );
  return (
    <svg className="clock" viewBox="0 0 100 100" role="img"
      aria-label={`A clock showing ${half ? `half past ${hour}` : `${hour} o'clock`}`}>
      <circle cx="50" cy="50" r="50" />
      {upTo(12).map((i) => {
        const t = ((i + 1) * Math.PI) / 6;
        return <text key={i} x={50 + 39.5 * Math.sin(t)} y={50 - 39.5 * Math.cos(t)}>{i + 1}</text>;
      })}
      {hand(31, minutes * 6, "long")}
      {hand(19, minutes / 2, "short")}
      <circle cx="50" cy="50" r="4.5" className="clock-pin" />
    </svg>
  );
}

export function ClockTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"clock">>) {
  const { hour, half, set, options } = item;
  const target = (hour % 12) * 60 + (half ? 30 : 0);
  const [minutes, setMinutes] = useState(set ? 0 : target);
  const [look, setLook] = useState<"short" | "long" | null>(null);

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
    setLook("short");
    await say("The short hand points to the hour.", { rate: 0.95 });
    if (!live()) return;
    setLook("long");
    await say(half ? "The long hand at the bottom means half past." : "The long hand at the top means o'clock.", { rate: 0.95 });
    if (set && live()) {
      await pause(600);
      setMinutes(0);
    }
  }, () => {
    setLook(null);
    onShown();
  });

  const open = canAnswer(phase);
  const turn = (by: number) => {
    playTapSound((Math.abs(minutes) / 30) % 8);
    setMinutes(minutes + by);
  };
  const shown = timeAfter(minutes);
  return (
    <>
      <Board wide={[1, 1]} most={440} least={180}><ClockFace minutes={minutes} look={look} /></Board>
      {set ? (
        <div className="answers" style={{ "--n": 3 } as React.CSSProperties}>
          <button type="button" data-turn="back" className="key" aria-label="Turn back" disabled={!open} onClick={() => turn(-30)}><RotateCcw aria-hidden="true" /></button>
          <button type="button" data-turn="forward" className="key" aria-label="Turn forward" disabled={!open} onClick={() => turn(30)}><RotateCw aria-hidden="true" /></button>
          <Done disabled={!open} onTap={() => onAnswer(diagnoseClock(item, timeText(shown.hour, shown.half)))} />
        </div>
      ) : (
        <Numbers options={options} phase={phase} onAnswer={onAnswer} judge={(x) => diagnoseClock(item, x)} />
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Coins
// ---------------------------------------------------------------------------

export function CoinsTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"coins">>) {
  const { coins, options } = item;
  const [touched, setTouched] = useState<number[]>([]);
  const [totals, setTotals] = useState<Record<number, number>>({});
  const clock = useClock();

  useFresh(phase, () => {
    setTouched([]);
    setTotals({});
    clock.reset();
  });
  useTogether(phase, async (live) => {
    setTouched([]);
    // Biggest coins first, counting on.
    const order = coins.map((value, i) => ({ value, i })).sort((x, y) => y.value - x.value || x.i - y.i);
    let total = 0;
    for (let k = 0; k < order.length && live(); k++) {
      total += order[k].value;
      const sum = total;
      setTotals((t) => ({ ...t, [order[k].i]: sum }));
      playTapSound(k);
      await say(String(sum), { rate: 1 });
    }
  }, onShown);

  return (
    <>
      <Board {...pileSize(coins.length, 1.12)} most={176} least={60}>
        <Pile n={coins.length} step={1.12}>
          {coins.map((value, i) => (
            <button key={i} type="button" data-coin={value} className="coin" aria-pressed={touched.includes(i)} aria-label={`${value} cents`}
              data-lit={touched.includes(i) || i in totals || undefined}
              onClick={() => {
                if (!canAnswer(phase)) return;
                playTapSound(touched.length);
                if (!touched.includes(i)) setTouched([...touched, i]);
              }}>
              <span>{totals[i] ?? value}¢</span>
            </button>
          ))}
        </Pile>
      </Board>
      <Numbers options={options} unit="¢" label={(x) => `${x} cents`} phase={phase} onAnswer={onAnswer}
        judge={(x) => diagnoseCoins(item, x, touched.length, clock.ms())} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Shapes: find one by name, or count its sides
// ---------------------------------------------------------------------------

function Shape({ look, touched = [], counted = 0, onSide }: {
  look: ShapeLook;
  /** Sides the child has touched. */
  touched?: number[];
  /** How many sides the buddy has counted. Each has its number on it. */
  counted?: number;
  /** Makes the sides something to touch. */
  onSide?: (side: number) => void;
}) {
  const points = shapePoints(look);
  if (!points) return <svg className="shape" viewBox="-2 -2 104 104" aria-hidden="true"><circle cx="50" cy="50" r="42" /></svg>;
  const sides = points.map(([x1, y1], i) => {
    const [x2, y2] = points[(i + 1) % points.length];
    return { x1, y1, x2, y2 };
  });
  return (
    <svg className="shape" viewBox="-2 -2 104 104" aria-hidden={onSide ? undefined : true}>
      <polygon points={points.map((p) => p.join(",")).join(" ")} />
      {sides.map((side, i) => (onSide || i < counted) && (
        <line key={i} {...side} className="shape-side" data-lit={touched.includes(i) || i < counted || undefined} />
      ))}
      {sides.map(({ x1, y1, x2, y2 }, i) => i < counted && (
        <g key={i} className="shape-count">
          <circle cx={(x1 + x2) / 2} cy={(y1 + y2) / 2} r="8" />
          <text x={(x1 + x2) / 2} y={(y1 + y2) / 2}>{i + 1}</text>
        </g>
      ))}
      {onSide && sides.map((side, i) => (
        <line key={i} {...side} className="shape-touch" data-side={i} role="button" onClick={() => onSide(i)}
          aria-label={touched.includes(i) ? "Side, counted" : "Touch to count this side"} />
      ))}
    </svg>
  );
}

export function ShapeTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"shape">>) {
  const { ask, target, options } = item;
  const { taps, setTaps, tap } = useTaps(phase);
  const [counted, setCounted] = useState(0);
  const [found, setFound] = useState(false);
  const clock = useClock();

  useFresh(phase, () => {
    setTaps([]);
    setCounted(0);
    clock.reset();
  });
  useTogether(phase, async (live) => {
    setTaps([]);
    setFound(true);
    await countOut(1, SIDES[target.name], live, setCounted);
  }, () => {
    setFound(false);
    onShown();
  });

  if (ask === "sides") {
    return (
      <>
        <Board wide={[1, 1]} most={440} least={180}>
          <Shape look={target} touched={taps.map((t) => t.index)} counted={counted} onSide={(i) => tap("a", i)} />
        </Board>
        <Keypad max={10} phase={phase} onAnswer={onAnswer} judge={(x) => diagnoseShape(item, x, taps, clock.ms())} />
      </>
    );
  }
  return (
    <div className="sides">
      {options.map((look) => {
        const right = look.name === target.name;
        return (
          <Choice key={`${look.name}|${look.turn}|${look.stretch}`} value={look.name} label={`A ${look.name}`} phase={phase} lit={found && right}
            judge={() => diagnoseShape(item, look, [], clock.ms())} onAnswer={onAnswer} className="side">
            <Shape look={look} counted={right ? counted : 0} />
          </Choice>
        );
      })}
    </div>
  );
}
