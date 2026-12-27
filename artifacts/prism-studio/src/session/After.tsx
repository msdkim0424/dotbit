// After playing: goodbye, a short game if there is time left, and the note for the grown-up.
import React, { useEffect, useRef, useState } from "react";
import { BeadString } from "../beads/BeadString";
import { LiveBuddy } from "../beads/LiveBuddy";
import { Hill } from "../components/Hill";
import { Points } from "../components/Points";
import { Week } from "../components/Week";
import { fitTo } from "../lib/fit";
import { GROUND, useGround } from "../lib/ground";
import { sentencesOf } from "../lib/sentences";
import { SESSION_PLAN } from "./engine";
import { HoldButton } from "./HoldButton";
import { line, noteAsText, type ParentNote } from "./lines";
import { NumberStairs } from "./NumberStairs";
import type { Child } from "./store";
import { hush, say, unlockAudio } from "./voice";

/** The game is offered only if this much of the ten minutes is left. */
const STAIRS_MIN_MS = 90 * 1000;

export function Bye({ child, played, greet, msLeft, onGreeted, onStairs, onNote }: {
  child: Child;
  /** How many puzzles tonight. */
  played: number;
  /** Say goodbye out loud: once a night. */
  greet: boolean;
  msLeft: number;
  onGreeted: () => void;
  onStairs: () => void;
  onNote: () => void;
}) {
  useGround(GROUND.night);
  const bye = line.bye(child.name);
  const [asleep, setAsleep] = useState(!greet);
  const [strung, setStrung] = useState(0);
  useEffect(() => {
    setStrung(played);
    if (greet) {
      void say(bye).then(() => setAsleep(true));
      onGreeted();
    }
    return hush;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <main className="scene bye">
      <BeadString done={strung} over delay={90} />
      <div className="scene-top">
        {/* A line for each sentence */}
        <h1 style={fitTo(bye)}>{sentencesOf(bye).map((part, i) => <React.Fragment key={part}>{i > 0 && " "}<span>{part}</span></React.Fragment>)}</h1>
        {msLeft >= STAIRS_MIN_MS && (
          <button type="button" className="key key-act go"
            onClick={() => {
              unlockAudio();
              onStairs();
            }}>
            Climb the stairs
          </button>
        )}
      </div>
      <div className="stand">
        <LiveBuddy species={child.buddy} mood={asleep ? "asleep" : "celebrating"} night />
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
