// Development only: shows one task on its own so a browser script can look at it and answer it.
// Nothing in the app imports this file, so it never ships. Used from the /play page:
//   const h = await import("/src/session/tasks/harness.dev.tsx"); h.mount(item)
import React, { useEffect, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { LiveBuddy } from "../../beads/LiveBuddy";
import { useGround } from "../../lib/ground";
import { strandOf, type Diagnosis, type Item } from "../engine";
import { askLine } from "../lines";
import { STRAND_GROUND } from "../TenMinutes";
import { setMuted } from "../voice";
import { TaskFor } from "./index";
import type { Phase } from "./shared";

declare global {
  interface Window {
    __answers: Diagnosis[];
    __phase: (p: Phase) => void;
    __shown: number;
  }
}

function Harness({ item }: { item: Item }) {
  const [phase, setPhase] = useState<Phase>("ask");
  useGround(STRAND_GROUND[strandOf(item.skill)]);
  useEffect(() => {
    window.__phase = setPhase;
  }, []);
  return (
    <main className="play" data-phase={phase}>
      {/* As big as the top of the real screen, so a puzzle gets the space it will really have. */}
      <header className="play-top">
        <div className="say">
          <LiveBuddy who="nora" friends={[{ species: "bibo", mood: "idle" }]} />
          <span className="bubble" data-long={askLine(item).length > 62 || undefined}>{askLine(item)}</span>
        </div>
      </header>
      <TaskFor item={item} phase={phase}
        onAnswer={(d) => {
          window.__answers.push(d);
          if (phase === "ask" || phase === "show") setPhase(d.correct ? "done" : "retry");
        }}
        onShown={() => {
          window.__shown += 1;
          setPhase("final");
        }} />
    </main>
  );
}

let root: Root | null = null;
export function mount(item: Item) {
  setMuted(true);
  window.__answers = [];
  window.__shown = 0;
  let el = document.getElementById("harness");
  if (!el) {
    el = document.createElement("div");
    el.id = "harness";
    el.style.cssText = "position:fixed;inset:0;z-index:50;background:var(--ground);overflow:auto";
    document.body.appendChild(el);
  }
  root?.unmount();
  root = createRoot(el);
  root.render(<Harness key={JSON.stringify(item)} item={item} />);
}
