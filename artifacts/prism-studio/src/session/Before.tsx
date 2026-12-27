// Before playing: who is it, and are you ready?
import React, { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { BUDDY_GROUND } from "../beads/buddy";
import { LiveBuddy } from "../beads/LiveBuddy";
import { Hill } from "../components/Hill";
import { Week } from "../components/Week";
import { fitTo } from "../lib/fit";
import { GROUND, useGround } from "../lib/ground";
import { dayNumber, SESSION_PLAN } from "./engine";
import { HoldButton } from "./HoldButton";
import type { Child, StoredChild } from "./store";
import { unlockAudio } from "./voice";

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
                <LiveBuddy species={c.buddy} />
                <span>{c.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

export function Ready({ child, nights, done, others, onPlay, onSwitch, onEdit, onAdd }: {
  child: Child;
  nights: number[];
  /** Puzzles already done tonight, when it was stopped in the middle. */
  done: number;
  /** Someone else plays here too. */
  others: boolean;
  onPlay: () => void;
  onSwitch: () => void;
  onEdit: () => void;
  onAdd: () => void;
}) {
  useGround(BUDDY_GROUND[child.buddy]);
  const hello = `Hi ${child.name}!`;
  return (
    <main className="scene ready">
      <GrownUps onEdit={onEdit} onAdd={onAdd} />
      <div className="scene-top">
        <h1 style={fitTo(hello)}>{hello}</h1>
        <button type="button" className="key key-act play-key" aria-label={done ? "Keep playing" : nights.includes(dayNumber()) ? "Play again" : "Play"}
          onClick={() => {
            unlockAudio();
            onPlay();
          }}>
          <Play aria-hidden="true" />
        </button>
        {done > 0 && <p>{done} of {SESSION_PLAN.length} done tonight</p>}
      </div>
      <div className="stand">
        <LiveBuddy species={child.buddy} />
        <Hill />
      </div>
      <div className="on-hill">
        <Week nights={nights} />
        {others && <button type="button" className="link" onClick={onSwitch}>Not {child.name}?</button>}
      </div>
    </main>
  );
}

/** The grown-ups' corner: press and hold, then the parent page and the settings for this device. */
function GrownUps({ onEdit, onAdd }: { onEdit?: () => void; onAdd: () => void }) {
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
          <a href={`${import.meta.env.BASE_URL}parent`}>Parent page</a>
          {onEdit && <button type="button" onClick={onEdit}>Change name or buddy</button>}
          <button type="button" onClick={onAdd}>Add a child</button>
        </nav>
      )}
    </div>
  );
}
