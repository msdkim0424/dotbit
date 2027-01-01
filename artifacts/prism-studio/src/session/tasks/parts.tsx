// What the puzzles are made of: a board to put them on, beads, pegboards, the cup, and the keys to answer with.
import React, { useState } from "react";
import { Check, Volume2 } from "lucide-react";
import { DotPicture } from "../DotPicture";
import type { Diagnosis } from "../engine";
import { canAnswer, type Phase } from "./shared";

export type Size = [across: number, down: number];

/**
 * The space between the buddy's words and the answers. In here 1em is one bead, as big as it can be while a puzzle
 * `wide` ems across and down still fits. A space that isn't much wider than it is tall uses `tall` instead, and
 * puts the parts of the puzzle under each other. `most` and `least` are the biggest and smallest a bead gets, in pixels.
 */
export function Board({ wide, tall = wide, most = 108, least = 44, row, children }: {
  wide: Size;
  tall?: Size;
  most?: number;
  least?: number;
  /** Side by side whatever the space. */
  row?: boolean;
  children: React.ReactNode;
}) {
  const size = { "--ww": wide[0], "--wh": wide[1], "--tw": tall[0], "--th": tall[1], "--most": `${most}px`, "--least": `${least}px` };
  return (
    <div className="board" style={size as React.CSSProperties}>
      <div className={`board-fit ${row ? "board-row" : ""}`}>{children}</div>
    </div>
  );
}

/** A bead to count. Touched, it turns yellow. `n` puts a number on it, and `gone` leaves only the peg it sat on. */
export function Thing({ id, blue, on = false, gone, n, again, arriving, label, picture, onTap, style }: {
  id?: string;
  blue?: boolean;
  on?: boolean;
  gone?: boolean;
  n?: number | null;
  again?: boolean;
  /** true: just dropped in. false: not here yet, but its place is kept. */
  arriving?: boolean;
  label?: string;
  /** A picture instead of a bead. */
  picture?: string;
  onTap?: () => void;
  style?: React.CSSProperties;
}) {
  const inside = (
    <>
      {picture && <DotPicture picture={picture} className="thing-picture" />}
      {n != null && <b>{n}</b>}
    </>
  );
  const look = {
    className: `thing ${picture ? "" : "bead"} ${blue ? "blue" : ""}`,
    "data-gone": gone || undefined,
    "data-again": again || undefined,
    "data-arriving": arriving,
    style,
  };
  if (!onTap) return <span {...look} data-lit={on || undefined}>{inside}</span>;
  return (
    <button type="button" {...look} data-thing={id} aria-pressed={on} onClick={onTap}
      aria-label={label ?? (on ? "Counted" : "Touch to count")}>
      {inside}
    </button>
  );
}

const rows = (n: number, across: number) => Math.ceil(n / Math.max(1, across));
/** How many beads go side by side in a loose pile, in a wide space and in a tall one. */
const acrossWide = (n: number) => (n <= 4 ? n : Math.ceil(n / 2));
const acrossTall = (n: number) => (n <= 3 ? n : n === 4 ? 2 : n <= 9 ? 3 : 4);
/** The ems a pile takes up, in a wide space and in a tall one. */
export const pileSize = (n: number, step = 1.28) => ({
  wide: [acrossWide(n) * step, rows(n, acrossWide(n)) * step] as Size,
  tall: [acrossTall(n) * step, rows(n, acrossTall(n)) * step] as Size,
});

/** Loose beads in centred rows. `n` is how many there is room for. */
export function Pile({ n, step = 1.28, children }: { n: number; step?: number; children: React.ReactNode }) {
  return (
    <div className="pile" style={{ "--aw": acrossWide(n), "--at": acrossTall(n), "--step": `${step}em` } as React.CSSProperties}>
      {children}
    </div>
  );
}

/** A pegboard with rows of five: how children learn to see 7 as "5 and 2", and 10 as one full thing. Bigger ones get rows of ten. */
export function Frame({ size, label, full, cell }: {
  size: number;
  label: string;
  /** All pegs taken: the board jumps. */
  full?: boolean;
  cell: (i: number) => React.ReactNode;
}) {
  return (
    <div role="group" aria-label={label} className="frame" data-big={size > 10 || undefined} data-full={full || undefined}>
      {Array.from({ length: size }, (_, i) => <span key={i} className="peg">{cell(i)}</span>)}
    </div>
  );
}
export const frameSize = (size: number, across: 5 | 10 = 5): Size => [across * 1.12 + (across > 5 ? 0.88 : 0.48), 0.48 + 1.12 * rows(size, across)];

/** An empty peg a child can fill. */
export function EmptyPeg({ i, on, n, onTap }: { i: number; on: boolean; n?: number | null; onTap: () => void }) {
  return (
    <button type="button" data-empty={i} aria-pressed={on} aria-label={on ? "Filled" : "Empty space"} onClick={onTap}
      className="thing bead">
      {n != null && <b>{n}</b>}
    </button>
  );
}

/** The upturned cup with a number on it: that many are under there, out of sight. */
export function Cup({ n, label }: { n: number; label: string }) {
  return (
    <svg className="cup" viewBox="0 0 100 92" role="img" aria-label={label}>
      <path d="M26 0H74A12 12 0 0 1 86 10L94 70H6L14 10A12 12 0 0 1 26 0Z" />
      <rect y="70" width="100" height="22" rx="9" />
      <text x="50" y="54">{n}</text>
    </svg>
  );
}
export const CUP: Size = [2.8, 2.6];

export const Sign = ({ children }: { children: React.ReactNode }) => (
  <span className="sign" aria-hidden="true">{children}</span>
);

/** Numbers on a thread, one jump apart. `null` is the one to work out. */
export function Stones({ numbers, jump, at = -1, answer, label }: {
  numbers: (number | null)[];
  /** What is written over each piece of thread, like "+5". */
  jump: string;
  /** The stone the buddy is on. */
  at?: number;
  /** Fills in the missing one. */
  answer?: number | null;
  label: string;
}) {
  return (
    <div className="stones" role="img" aria-label={label}>
      {numbers.map((n, i) => (
        <React.Fragment key={i}>
          {i > 0 && <i>{jump}</i>}
          <span data-empty-stone={(n ?? answer) == null || undefined} data-lit={at === i || undefined}>{n ?? answer ?? "?"}</span>
        </React.Fragment>
      ))}
    </div>
  );
}
/** The threads are shorter in a tall space, so the numbers can be bigger. */
export const stonesSize = (n: number) => ({ wide: [n + (n - 1) * 0.62, 1.2] as Size, tall: [n + (n - 1) * 0.36, 1.2] as Size });

// ---------------------------------------------------------------------------
// Answering
// ---------------------------------------------------------------------------

/** Number keys from 1 to `max`. A wrong one shakes, and can be used again. */
export function Keypad({ max, phase, judge, onAnswer }: {
  max: number;
  phase: Phase;
  judge: (n: number) => Diagnosis;
  onAnswer: (d: Diagnosis) => void;
}) {
  const [last, setLast] = useState<{ n: number; correct: boolean } | null>(null);
  return (
    <div className="keypad" data-twenty={max > 10 || undefined}>
      {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
        <button key={n} type="button" data-answer={n} disabled={!canAnswer(phase)} className="key"
          data-right={(last?.n === n && last.correct && phase === "done") || undefined}
          data-wrong={(last?.n === n && !last.correct) || undefined}
          onAnimationEnd={() => !last?.correct && setLast(null)}
          onClick={() => {
            const d = judge(n);
            setLast({ n, correct: d.correct });
            onAnswer(d);
          }}>
          {n}
        </button>
      ))}
    </div>
  );
}

/**
 * Keys to choose from, side by side. `longest` is the longest word on them, and `pictures` how many pictures there
 * can be on one. Long words and pairs of pictures get a line of their own on a phone.
 */
export function Answers({ count, longest = 1, pictures, children }: { count: number; longest?: number; pictures?: number | true; children: React.ReactNode }) {
  const many = pictures ? Number(pictures) > 1 : longest > 6;
  return (
    <div className="answers" data-count={count} data-pictures={pictures ? "" : undefined} data-long={many || undefined} data-short={longest < 3 || undefined}
      style={{ "--n": count, "--len": longest, "--pics": Number(pictures ?? 0) } as React.CSSProperties}>
      {children}
    </div>
  );
}

/** One thing to choose. The right one jumps and turns yellow; a wrong one shakes and is out until the next puzzle. */
export function Choice({ value, label, phase, lit, judge, onAnswer, disabled, className = "", children }: {
  value: string | number;
  label?: string;
  phase: Phase;
  /** The buddy is pointing at it. */
  lit?: boolean;
  judge: () => Diagnosis;
  onAnswer: (d: Diagnosis) => void;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const [picked, setPicked] = useState<boolean | null>(null);
  return (
    <button type="button" data-answer={value} aria-label={label} disabled={!canAnswer(phase) || picked === false || disabled}
      data-out={picked === false || undefined} data-lit={lit || undefined} data-right={(picked && phase === "done") || undefined}
      className={`key choice ${className}`}
      onClick={() => {
        const d = judge();
        setPicked(d.correct);
        onAnswer(d);
      }}>
      {children}
    </button>
  );
}

/** The picture a puzzle is about. Touch it to hear its name again. */
export function PictureKey({ picture, label, onTap, phase, lit, children }: {
  picture: string;
  label: string;
  onTap: () => void;
  phase: Phase;
  lit?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <button type="button" className="key picture-key" aria-label={label} disabled={phase === "together"} data-lit={lit || undefined} onClick={onTap}>
      <DotPicture picture={picture} className="picture" />
      {children}
    </button>
  );
}

/** Plays the word, or the sound, again. */
export const Speaker = ({ label, onTap, disabled }: { label: string; onTap: () => void; disabled: boolean }) => (
  <button type="button" className="key key-act speaker" aria-label={label} disabled={disabled} onClick={onTap}>
    <Volume2 aria-hidden="true" />
  </button>
);

/** The check mark that says "that's my answer". */
export const Done = ({ label = "Done", disabled, onTap }: { label?: string; disabled: boolean; onTap: () => void }) => (
  <button type="button" data-done className="key key-act" aria-label={label} disabled={disabled} onClick={onTap}>
    <Check aria-hidden="true" />
  </button>
);

/** A word whose letters the buddy is going through. The ones it isn't on, or hasn't come to yet, are pale. */
export function Spelling({ letters, pale }: { letters: string[]; pale: (i: number) => boolean }) {
  return <span>{letters.map((letter, i) => <span key={i} className={pale(i) ? "pale" : ""}>{letter}</span>)}</span>;
}

/**
 * Something to read, as big as it fits. `lines` is how many it may take: 1 for a word or a phrase, 2 for a
 * sentence, "story" for a few sentences. `page` puts it on a white page, with a `question` about it underneath.
 */
export function Passage({ length, lines, page, question, children }: {
  /** Letters in the longest it can be. */
  length: number;
  lines: 1 | 2 | "story";
  page?: boolean;
  question?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="board" style={{ "--len": length } as React.CSSProperties}>
      <div className="passage" data-lines={lines}>
        <p className={page ? "page" : undefined} data-text>{children}</p>
        {question && <p data-question>{question}</p>}
      </div>
    </div>
  );
}

/** The place in a sentence where a word is missing. `room` is the longest word it has to hold. */
export const Gap = ({ room, children }: { room: number; children?: React.ReactNode }) => (
  <span className="gap" data-gap data-lit={!!children || undefined} style={{ minWidth: `${room * 0.6 + 0.6}em` }}>{children ?? "\u00a0"}</span>
);

/** Words the buddy is reading aloud: the part being said is marked. */
export const Said = ({ now, children }: { now: boolean; children: React.ReactNode }) => (now ? <mark>{children}</mark> : <>{children}</>);
