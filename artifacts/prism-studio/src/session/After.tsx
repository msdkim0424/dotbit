// After playing: a bead for Nora, a short game if there is time left, good night, and the note for the grown-up.
import React, { useEffect, useRef, useState } from "react";
import { BeadString } from "../beads/BeadString";
import { isCalm } from "../beads/buddy";
import { sleepers } from "../beads/cast";
import { GIVING } from "../beads/lambs";
import type { Mood } from "../beads/LiveBuddy";
import { woolAt } from "../beads/nora";
import { COLS, ROWS } from "../beads/pose";
import { beadsOf, flock, FULL, SOON, WOOL_COLORS, WOOL_NAMES } from "../beads/wool";
import { Hill } from "../components/Hill";
import { Points } from "../components/Points";
import { Week } from "../components/Week";
import { fitTo } from "../lib/fit";
import { GROUND, useGround } from "../lib/ground";
import { sentencesOf } from "../lib/sentences";
import { playGoodNight, playLamb, playSnore, playTapSound, playYawn, readyNora } from "../lib/sfx";
import { type Dream, dreamIn } from "./dream";
import { DreamingNora } from "./DreamingNora";
import { SESSION_PLAN } from "./engine";
import { HoldButton } from "./HoldButton";
import { line, noteAsText, type ParentNote } from "./lines";
import { NextStep } from "./NextStep";
import { NumberStairs } from "./NumberStairs";
import type { Child, StoredChild, Wool } from "./store";
import { hush, pause, say, sayDream, unlockAudio } from "./voice";

/** The game is offered only if this much of the ten minutes is left. */
const STAIRS_MIN_MS = 90 * 1000;

/** Nora is happy about her bead for this long at least, before she yawns. */
const HAPPY = 1300;
/** She snores out loud this many times. Then it is quiet. */
const SNORES = 3;

/**
 * The end of a night: a bead for Nora's wool, and she falls asleep. With the last one of a coat, a lamb comes and gets it
 * first. Nothing here starts anything again.
 */
export function Bye({ child, nights, wool, dream, played, greet, msLeft, onGreeted, onBead, onStairs, onNote }: {
  child: Child;
  nights: number[];
  wool: Wool;
  /** What Nora dreams about when she is asleep. */
  dream?: Dream;
  /** How many puzzles tonight. */
  played: number;
  /** Say goodbye out loud: once a night. */
  greet: boolean;
  msLeft: number;
  onGreeted: () => void;
  onBead: (bead: number) => void;
  onStairs: () => void;
  onNote: () => void;
}) {
  useGround(GROUND.night);
  const tonight = nights[nights.length - 1];
  const picked = wool[tonight] !== undefined;
  const herd = flock(beadsOf(picked ? nights : nights.slice(0, -1), wool));
  // Played twice tonight: Nora has her bead, and goes straight to sleep.
  const [mood, setMood] = useState<Mood>(picked ? "asleep" : "idle");
  const [strung, setStrung] = useState(0);
  const [flying, setFlying] = useState<number | null>(null);
  const nora = useRef<HTMLDivElement | null>(null);
  const here = useRef(true);
  const snores = useRef(picked ? SNORES : 0);
  const words = picked ? line.goodNight(child.name) : line.bye(child.name);
  useEffect(() => {
    here.current = true;
    readyNora();
    setStrung(played);
    if (greet) {
      void say(words);
      onGreeted();
    }
    return () => {
      hush();
      here.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** The bead flies to its place in her wool. */
  async function give(bead: number, from: HTMLElement) {
    if (picked || flying !== null) return;
    unlockAudio();
    setFlying(bead);
    if (!isCalm()) {
      const box = nora.current!.querySelector(".buddy")!.getBoundingClientRect();
      const [c, r, radius] = woolAt(nights.length - 1);
      const at = from.getBoundingClientRect();
      const x = box.left + (c / COLS) * box.width - at.left - at.width / 2;
      const y = box.top + (r / ROWS) * box.height - at.top - at.height / 2;
      const size = ((radius * 2) / COLS) * box.width / at.width;
      await from.animate(
        [
          { transform: "none", easing: "cubic-bezier(0.3, 0, 0.6, 1)" },
          { transform: `translate(${x * 0.4}px, ${Math.min(0, y * 0.5) - 46}px) scale(1.12)`, easing: "cubic-bezier(0.5, 0, 0.8, 0.6)" },
          { transform: `translate(${x}px, ${y}px) scale(${size})` },
        ],
        { duration: 720, fill: "forwards" },
      ).finished.catch(() => {});
    }
    playTapSound(4);
    onBead(bead);
    setMood("celebrating");
    if (nights.length % FULL === 0 && !isCalm()) await pause(GIVING * 1000);
    if (!here.current) return;
    await Promise.all([say(line.goodNight(child.name)), pause(HAPPY)]);
    if (!here.current) return;
    setMood("asleep");
    void playYawn();
    playGoodNight(1.7);
  }

  return (
    <main className="scene bye at-night">
      <BeadString done={strung} over delay={90} />
      <div className="scene-top">
        {/* A line for each sentence */}
        <h1 style={fitTo(words)}>{sentencesOf(words).map((part, i) => <React.Fragment key={part}>{i > 0 && " "}<span>{part}</span></React.Fragment>)}</h1>
        {!picked && (
          <>
            <div className="bead-row" role="group" aria-label="Beads for Nora">
              {WOOL_COLORS.map((color, i) => (
                <button key={color} type="button" aria-label={WOOL_NAMES[i]} disabled={flying !== null} data-left={(flying !== null && flying !== i) || undefined}
                  onClick={(e) => void give(i, e.currentTarget)}>
                  <i className="bead" style={{ backgroundColor: color }} />
                </button>
              ))}
            </div>
            {msLeft >= STAIRS_MIN_MS && flying === null && (
              <button type="button" className="key"
                onClick={() => {
                  unlockAudio();
                  onStairs();
                }}>
                Climb the stairs first
              </button>
            )}
          </>
        )}
      </div>
      <div className="stand stand-nora">
        <div ref={nora}>
          <DreamingNora mood={mood} tired={0.75} {...herd} soon={herd.wool.length >= SOON}
            dream={picked ? dream : undefined} say={sayDream}
            onBreath={() => snores.current++ < SNORES && playSnore()}
            onGive={(beads) => {
              playTapSound(Math.floor(beads / 2.6));
              if (beads === FULL) playLamb();
            }}
            friends={sleepers(nights.length, child.buddy).map((species) => ({ species, mood }))} />
        </div>
        <Hill />
      </div>
      <div className="on-hill"><HoldButton label="Grown-ups: press and hold" onDone={onNote} /></div>
    </main>
  );
}

/** A short game after the session, only while the ten minutes last. */
export function Stairs({ child, bestKey, ms, onPlayed, onDone }: {
  child: Child;
  /** Where this child's best climb is kept. */
  bestKey: string;
  ms: number;
  onPlayed: (ms: number) => void;
  onDone: () => void;
}) {
  useGround(GROUND.night);
  const startedAt = useRef(Date.now());
  const [timeUp, setTimeUp] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setTimeUp(true), Math.max(0, ms));
    return () => {
      clearTimeout(t);
      onPlayed(Date.now() - startedAt.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!timeUp) return;
    let live = true;
    void say("That's all the stairs for tonight.").then(() => {
      if (live) onDone();
    });
    return () => {
      live = false;
    };
  }, [timeUp, onDone]);
  if (timeUp) return <main className="scene stairs-over"><h1 role="status">That&apos;s all the stairs for tonight.</h1></main>;
  return <NumberStairs species={child.buddy} bestKey={bestKey} onExit={onDone} />;
}

export function Note({ note, nora, onDone }: {
  note: ParentNote;
  nora: Pick<StoredChild, "nights" | "wool" | "buddy" | "progress" | "look" | "notes">;
  onDone: () => void;
}) {
  useGround(GROUND.sky);
  const [copied, setCopied] = useState(false);
  async function share() {
    const text = noteAsText(note);
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
      }
    } catch {
      // They closed the share sheet.
    }
  }
  return (
    <main className="note">
      <article className="sheet">
        <h1>{note.headline}</h1>
        <Points note={note} />
        <Week nights={nora.nights} />
        <a className="link" href={`${import.meta.env.BASE_URL}parent`}>See every night</a>
        <NextStep nora={nora} dream={dreamIn(note)?.text} />
      </article>
      <div className="note-keys">
        <button type="button" className="key" onClick={() => void share()}>{copied ? "Copied" : "Share"}</button>
        <button type="button" className="key key-act" onClick={onDone}>Done</button>
      </div>
    </main>
  );
}
