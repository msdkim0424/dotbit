import React from "react";
import { ArrowLeft } from "lucide-react";
import { LiveBuddy } from "../beads/LiveBuddy";
import { DOES, type HabitOf, LOOK, NAMES } from "../landing/friends";
import { GROUND, useGround } from "../lib/ground";
import "./scene.css";
import "./look.css";

/** Nora's friends, each with what they always do. */
export const Four = ({ onPick }: { onPick: (who: HabitOf) => void }) => (
  <div className="four">
    {NAMES.map((who) => (
      <button key={who} type="button" data-of={who} style={{ background: LOOK[who].ground }} onClick={() => onPick(who)}>
        <span>{DOES[who]}</span>
        <LiveBuddy who={LOOK[who].who} mood="idle" watch={{ x: -0.8, y: -0.2 }} />
      </button>
    ))}
  </div>
);

/**
 * A parent says which of them their child is like, and Nora looks for it (session/lookout.ts). The same screen after adding a
 * child and on the parent page. Null: none of them.
 */
export function LookFor({ name, onPick, onBack }: { name: string; onPick: (who: HabitOf | null) => void; onBack?: () => void }) {
  useGround(GROUND.white);
  return (
    <main className="look">
      {onBack && <button type="button" className="tool back" aria-label="Back" onClick={onBack}><ArrowLeft aria-hidden="true" /></button>}
      <div className="look-text">
        <h1>Which one sounds like {name}?</h1>
        <p>{WHAT_FOR}</p>
      </div>
      <Four onPick={onPick} />
      <button type="button" className="link" onClick={() => onPick(null)}>None of these</button>
    </main>
  );
}

/** What a parent gets for saying it. */
export const WHAT_FOR = "Nora looks for it in the puzzles. After three nights she tells you how often it\u00a0happened.";
