// After playing: a bead for Nora, a short game if there is time left, good night, and the note for the grown-up.
import React, { useEffect, useRef, useState } from "react";
import { BeadString } from "../beads/BeadString";
import { isCalm } from "../beads/buddy";
import { sleepers } from "../beads/cast";
import { LiveBuddy, type Mood } from "../beads/LiveBuddy";
import { woolAt } from "../beads/nora";
import { COLS, ROWS } from "../beads/pose";
import { coat, WOOL_COLORS, WOOL_NAMES } from "../beads/wool";
import { Hill } from "../components/Hill";
import { Points } from "../components/Points";
import { Week } from "../components/Week";
import { fitTo } from "../lib/fit";
import { GROUND, useGround } from "../lib/ground";
import { sentencesOf } from "../lib/sentences";
import { playGoodNight, playTapSound } from "../lib/sfx";
import { SESSION_PLAN } from "./engine";
import { HoldButton } from "./HoldButton";
import { line, noteAsText, type ParentNote } from "./lines";
import { NumberStairs } from "./NumberStairs";
import type { Child, Wool } from "./store";
import { hush, say, unlockAudio } from "./voice";

/** The game is offered only if this much of the ten minutes is left. */
const STAIRS_MIN_MS = 90 * 1000;

/** From a bead in her wool to Nora falling asleep. */
const HAPPY = 1300;

/** The end of a night: a bead for Nora's wool, and she falls asleep. Nothing here starts anything again. */
export function Bye({ child, nights, wool, played, greet, msLeft, onGreeted, onBead, onStairs, onNote }: {
  child: Child;
  nights: number[];
  wool: Wool;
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
  const beads = coat(nights, wool);
  const picked = wool[tonight] !== undefined;
  // Played twice tonight: Nora has her bead, and goes straight to sleep.
  const [mood, setMood] = useState<Mood>(picked ? "asleep" : "idle");
  const [strung, setStrung] = useState(0);
  const [flying, setFlying] = useState<number | null>(null);
  const nora = useRef<HTMLDivElement | null>(null);
  const happy = useRef(0);
  const words = picked ? line.goodNight(child.name) : line.bye(child.name);
  useEffect(() => {
    setStrung(played);
    if (greet) {
      void say(words);
      onGreeted();
    }
    return () => {
      hush();
      clearTimeout(happy.current);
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
      const [c, r, radius] = woolAt(beads.length - 1);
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
    void say(line.goodNight(child.name));
    happy.current = window.setTimeout(() => {
      playGoodNight();
      setMood("asleep");
    }, HAPPY);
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
          <LiveBuddy who="nora" mood={mood} tired={0.75} wool={picked ? beads : beads.slice(0, -1)}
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

export function Note({ note, nights, onDone }: { note: ParentNote; nights: number[]; onDone: () => void }) {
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
        <Week nights={nights} />
        <a className="link" href={`${import.meta.env.BASE_URL}parent`}>See every night</a>
      </article>
      <div className="note-keys">
        <button type="button" className="key" onClick={() => void share()}>{copied ? "Copied" : "Share"}</button>
        <button type="button" className="key key-act" onClick={onDone}>Done</button>
      </div>
    </main>
  );
}
