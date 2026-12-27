// The page parents land on. Every claim here should be true of the app today.
import React, { useEffect, useRef, useState } from "react";
import { BeadBuddy } from "../beads/BeadBuddy";
import type { SpeciesKey } from "../lib/types";
import { SESSION_PLAN } from "../session/engine";
import { CountToy } from "./CountToy";
import { Hero } from "./Hero";
import { ReadToy } from "./ReadToy";
import { Hill, PlayLink, SiteFooter, useTitle } from "./site";
import { WriteToy } from "./WriteToy";
import "./landing.css";

// Lines the app really writes (session/lines.ts). The name is made up.
const NOTE = {
  headline: "Noor played for 9 minutes and tried 12 puzzles.",
  points: [
    ["Going well", "Already adds on from a number instead of counting everything from one."],
    ["Still tricky", "Noor sometimes misses one when counting a scattered group."],
    ["Try this tomorrow", "Scatter six coins and count them by sliding each one to the side."],
  ],
};

const EVERYONE: SpeciesKey[] = ["pip", "mochi", "bibo", "lumi"];

/** True once the element has come into view. */
function useSeen<T extends Element>() {
  const ref = useRef<T | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => entry.isIntersecting && setSeen(true), { threshold: 0.35 });
    watch.observe(ref.current!);
    return () => watch.disconnect();
  }, []);
  return [ref, seen] as const;
}

/** A night on a string: one bead for each puzzle, in the order they come. When the last one is on, the buddy is asleep. */
function Night() {
  const [ref, seen] = useSeen<HTMLElement>();
  return (
    <section ref={ref} className="k-night" data-seen={seen || undefined}>
      <div className="k-string" aria-hidden="true">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d="M0 0Q50 200 100 0" />
        </svg>
        {SESSION_PLAN.map((strand, i) => {
          const t = (i + 0.5) / SESSION_PLAN.length;
          return <i key={i} className={`bead k-${strand}-bead`} style={{ "--t": t, "--drop": 4 * t * (1 - t), "--i": i } as React.CSSProperties} />;
        })}
      </div>
      <h2>After ten minutes, it&nbsp;stops.</h2>
      <div className="k-after">
        <p>Then you get a note.</p>
        <figure className="k-note">
          <h3>{NOTE.headline}</h3>
          <dl>
            {NOTE.points.map(([label, text]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
          <figcaption>Example</figcaption>
        </figure>
      </div>
      <BeadBuddy species="lumi" shut={seen} className="k-sleeper" />
      <Hill side />
    </section>
  );
}

export default function Landing() {
  useTitle("FiveStudy Kids: ten minutes a night of math, reading and writing for ages 4 to 8");
  return (
    <div className="k">
      <main>
        <Hero />
        <section className="k-puzzles" aria-label="Puzzles to try">
          <CountToy />
          <ReadToy />
          <WriteToy />
        </section>
        <Night />
        <section className="k-end">
          <h2>Every puzzle is read out loud. No ads, no&nbsp;microphone. Works&nbsp;offline.</h2>
          <PlayLink />
          <div className="k-everyone">
            {EVERYONE.map((species) => (
              <BeadBuddy key={species} species={species} />
            ))}
          </div>
          <Hill />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
