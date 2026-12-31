// Nora's friends, and what each of them always does. The app tells these apart too: session/engine.ts names them
// count-all, first-letter-only, mirror and guess. Each friend has a page of its own (Friend.tsx).
import React, { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { isCalm } from "../beads/buddy";
import { LiveBuddy } from "../beads/LiveBuddy";
import { GROUND } from "../lib/ground";
import type { SpeciesKey } from "../lib/types";
import { DotPicture } from "../session/DotPicture";
import { href } from "./site";

/** Counts from 0 to `steps` and starts again, for as long as the element can be seen. Without motion it stays at `still`. */
function useSteps(steps: number, ms: number, still: number) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [step, setStep] = useState(() => (isCalm() ? still : 0));
  useEffect(() => {
    if (isCalm()) return;
    let timer = 0;
    const seen = new IntersectionObserver(([entry]) => {
      clearInterval(timer);
      if (entry.isIntersecting) timer = window.setInterval(() => setStep((s) => (s + 1) % steps), ms);
    }, { threshold: 0.3 });
    seen.observe(ref.current!);
    return () => {
      seen.disconnect();
      clearInterval(timer);
    };
  }, [steps, ms]);
  return [ref, step] as const;
}

const Says = ({ children, wrong }: { children?: React.ReactNode; wrong?: boolean }) => (
  <div className="k-says" data-wrong={wrong || undefined} data-quiet={!children || undefined}>{children}</div>
);

/** Five and three more, and he starts from one. */
function Hank() {
  const [ref, step] = useSteps(13, 560, 5);
  const count = Math.min(8, Math.max(0, step - 1));
  return (
    <>
      <div className="k-prop k-eight" aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => <i key={i} className="bead" data-lit={i < count || undefined} />)}
      </div>
      <div ref={ref} className="k-who">
        <Says>{count || null}</Says>
        <LiveBuddy first who="bibo" mood={count && count < 8 ? "speaking" : count ? "celebrating" : "idle"} watch={{ x: 0.2, y: -1 }} />
      </div>
    </>
  );
}

/** "Frog" starts like "fish". */
function Viv() {
  const [ref, step] = useSteps(9, 640, 5);
  const said = step >= 3 && step < 8;
  return (
    <>
      <div className="k-prop k-frog" aria-hidden="true"><b data-lit={(step >= 1 && step < 8) || undefined}>f</b>rog</div>
      <div ref={ref} className="k-who">
        <Says wrong={step === 6}>{said && <DotPicture picture="🐟" label="a fish" className="k-fish" />}</Says>
        <LiveBuddy first who="lumi" mood={said && step < 6 ? "celebrating" : "idle"} watch={{ x: 0, y: -1 }} />
      </div>
    </>
  );
}

/** Her own name, and the last letter keeps turning round. */
function Deb() {
  const [ref, step] = useSteps(8, 760, 0);
  return (
    <>
      <div className="k-prop k-name" aria-hidden="true">de<b data-turned={(step >= 2 && step < 4) || step === 5 || undefined}>d</b></div>
      <div ref={ref} className="k-who">
        <Says />
        <LiveBuddy first who="mochi" mood={step === 7 ? "celebrating" : "idle"} watch={{ x: 0.7, y: -1 }} />
      </div>
    </>
  );
}

/** Nine! There are six. */
function Jeff() {
  const [ref, step] = useSteps(11, 620, 4);
  const shown = step >= 4;
  return (
    <>
      <div className="k-prop k-six" aria-hidden="true" data-shown={shown || undefined}>
        {Array.from({ length: 6 }, (_, i) => <i key={i} className="bead" style={{ "--i": i } as React.CSSProperties} />)}
      </div>
      <div ref={ref} className="k-who">
        <Says wrong={step === 6}>{step >= 1 && step < 9 && (step < 7 ? "9!" : "6?")}</Says>
        <LiveBuddy first who="pip" mood={step >= 1 && step < 4 ? "celebrating" : "idle"} watch={{ x: 0, y: shown ? -1 : 0 }} />
      </div>
    </>
  );
}

/** By their own address. `Act` is what the friend looks at, and the friend, doing it over and over. */
export const HABITS = {
  hank: { habit: <>Hank counts everything from&nbsp;one.</>, Act: Hank },
  viv: { habit: <>Viv reads the first letter and&nbsp;guesses.</>, Act: Viv },
  deb: { habit: <>Deb mixes up b&nbsp;and&nbsp;d.</>, Act: Deb },
  jeff: { habit: <>Jeff answers before he counts.</>, Act: Jeff },
};
export type HabitOf = keyof typeof HABITS;
export const NAMES = Object.keys(HABITS) as HabitOf[];
/** The ground of their stripe, and their name in a save (beads/species.ts). */
export const LOOK: Record<HabitOf, { ground: string; who: SpeciesKey }> = {
  hank: { ground: GROUND.sun, who: "bibo" },
  viv: { ground: GROUND.pink, who: "lumi" },
  deb: { ground: GROUND.sky, who: "mochi" },
  jeff: { ground: GROUND.green, who: "pip" },
};

export function Habits() {
  return (
    <section className="k-habits">
      <h2><a href={href("which")}>Which one is&nbsp;yours?&nbsp;<ArrowRight aria-hidden="true" /></a></h2>
      <div className="k-four">
        {NAMES.map((name) => {
          const { habit, Act } = HABITS[name];
          return (
            <a key={name} href={href(name)} className={`k-habit k-${name}`}>
              <h3>{habit}&nbsp;<ArrowRight aria-hidden="true" /></h3>
              <Act />
            </a>
          );
        })}
      </div>
      <p>FiveStudy Kids can tell which mistake it was, and gives a hint that&nbsp;fits.</p>
    </section>
  );
}
