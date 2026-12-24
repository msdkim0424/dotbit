// Development only: shows one task on its own so a browser script can look at it and answer it.
// Nothing in the app imports this file, so it never ships. Used from the /play page:
//   const h = await import("/src/session/tasks/harness.dev.tsx"); h.mount(item)
import React, { useEffect, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { Diagnosis, Item } from "../engine";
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
  useEffect(() => {
    window.__phase = setPhase;
  }, []);
  return (
    <main className="h-dvh min-h-[620px] max-w-[760px] mx-auto px-3.5 sm:px-6 py-3 sm:py-5 flex flex-col gap-3 sm:gap-4" data-phase={phase}>
      <div className="min-h-[104px] sm:min-h-[84px] rounded-[1.5rem] bg-white px-5 py-3 flex items-center text-[19px] font-extrabold">
        {item.skill}
      </div>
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
  document.documentElement.dataset.buddy = "pip";
  let el = document.getElementById("harness");
  if (!el) {
    el = document.createElement("div");
    el.id = "harness";
    el.style.cssText = "position:fixed;inset:0;z-index:50;background:var(--page, #fff);overflow:auto";
    document.body.appendChild(el);
  }
  root?.unmount();
  root = createRoot(el);
  root.render(<Harness key={JSON.stringify(item)} item={item} />);
}
