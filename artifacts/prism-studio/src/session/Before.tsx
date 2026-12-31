// Before playing: who is it, and are you ready?
import React, { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { BUDDY_GROUND, isCalm } from "../beads/buddy";
import { sleepers } from "../beads/cast";
import { LiveBuddy } from "../beads/LiveBuddy";
import { beadsOf, flock, SOON } from "../beads/wool";
import { Hill } from "../components/Hill";
import { fitTo } from "../lib/fit";
import { GROUND, useGround } from "../lib/ground";
import { playWoken, readyNora } from "../lib/sfx";
import type { Dream } from "./dream";
import { DreamingNora } from "./DreamingNora";
import { dayNumber, SESSION_PLAN } from "./engine";
import { HoldButton } from "./HoldButton";
import type { Child, StoredChild, Wool } from "./store";
import { sayDream, unlockAudio } from "./voice";

/** From the bubble's burst to the first puzzle: long enough to see Nora jump. */
const WAKING = 1150;

/** Several children on one device: each taps their own buddy. No typing, no reading needed. */
export function Pick({ kids, onPick, onAdd }: { kids: StoredChild[]; onPick: (id: string) => void; onAdd: () => void }) {
  useGround(GROUND.sun);
  return (
    <main className="scene">
      <GrownUps onAdd={onAdd} />
      <div className="pick">
        <h1>Who&apos;s playing tonight?</h1>
        <ul>
          {kids.map((c) => (
            <li key={c.id}>
              <button type="button" data-child={c.id} className="key"
                onClick={() => {
                  unlockAudio();
                  onPick(c.id);
                }}>
                {/* Asleep: this one has played tonight. */}
                <LiveBuddy who={c.buddy} mood={c.nights.includes(dayNumber()) ? "asleep" : "idle"} />
                <span>{c.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

/** Nora is asleep, and the bubble she snores is the play button. After tonight's puzzles, what she dreams about is in it. */
export function Ready({ child, nights, wool, dream, done, again, others, onPlay, onSwitch, onEdit, onAdd }: {
  child: Child;
  nights: number[];
  wool: Wool;
  /** Tonight's, once the puzzles are done. */
  dream?: Dream;
  /** Puzzles already done tonight, when it was stopped in the middle. */
  done: number;
  /** A grown-up wants a second time tonight. */
  again: boolean;
  /** Someone else plays here too. */
  others: boolean;
  onPlay: () => void;
  onSwitch: () => void;
  onEdit: () => void;
  onAdd: () => void;
}) {
  const over = !done && !again && nights.includes(dayNumber());
  useGround(over ? GROUND.night : BUDDY_GROUND[child.buddy]);
  const [awake, setAwake] = useState(false);
  const bubble = useRef<HTMLSpanElement | null>(null);
  const waking = useRef(0);
  useEffect(() => {
    readyNora();
    return () => clearTimeout(waking.current);
  }, []);
  const wake = () => {
    if (awake) return;
    unlockAudio();
    setAwake(true);
    playWoken();
    waking.current = window.setTimeout(onPlay, isCalm() ? 0 : WAKING);
  };
  const nora = flock(beadsOf(nights, wool));
  const herd = { ...nora, soon: nora.wool.length >= SOON };
  const hello = over ? `Good night, ${child.name}!` : `Hi ${child.name}!`;
  const friends = sleepers(nights.length, child.buddy).map((species, i) => ({
    species,
    mood: awake ? "celebrating" as const : i === 0 && !over ? "idle" as const : "asleep" as const,
  }));
  return (
    <main className={`scene ready ${over ? "at-night" : ""}`}>
      <GrownUps onWake={over ? wake : undefined} onEdit={onEdit} onAdd={onAdd} />
      <div className="scene-top">
        <h1 style={fitTo(hello)}>{hello}</h1>
        <p>{over ? "Nora is asleep. See you tomorrow!" : done ? `${done} of ${SESSION_PLAN.length} done tonight` : "Pop the bubble to wake Nora."}</p>
      </div>
      <div className="stand stand-nora">
        <div>
          {over ? (
            <DreamingNora {...herd} friends={friends} mood={awake ? "idle" : "asleep"} dream={dream} say={sayDream} />
          ) : (
            <>
              <LiveBuddy who="nora" {...herd} friends={friends} mood={awake ? "idle" : "asleep"} snore={4.7} inBubble={bubble} />
              <button type="button" className="play-key" aria-label={done ? "Keep playing" : "Play"} data-popped={awake || undefined} onClick={wake}>
                <span ref={bubble}><Play aria-hidden="true" /></span>
              </button>
            </>
          )}
        </div>
        <Hill />
      </div>
      <div className="on-hill">
        {others && <button type="button" className="link" onClick={onSwitch}>Not {child.name}?</button>}
      </div>
    </main>
  );
}

/** The grown-ups' corner: press and hold, then the parent page and the settings for this device. */
function GrownUps({ onWake, onEdit, onAdd }: { onWake?: () => void; onEdit?: () => void; onAdd: () => void }) {
  const [open, setOpen] = useState(false);
  const corner = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !corner.current?.contains(e.target as Node) && setOpen(false);
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div ref={corner} className="grown-ups">
      <HoldButton label="Grown-ups" onDone={() => setOpen(true)} />
      {open && (
        <nav aria-label="For grown-ups">
          {onWake && <button type="button" onClick={onWake}>Play again tonight</button>}
          <a href={`${import.meta.env.BASE_URL}parent`}>Parent page</a>
          {onEdit && <button type="button" onClick={onEdit}>Change name or buddy</button>}
          <button type="button" onClick={onAdd}>Add a child</button>
        </nav>
      )}
    </div>
  );
}
