// The page parents land on. Every claim here should be true of the app today.
import React, { useEffect, useRef, useState } from "react";
import { BeadBuddy } from "../beads/BeadBuddy";
import { BeadString } from "../beads/BeadString";
import { EVERYONE } from "../beads/buddy";
import { Hill } from "../components/Hill";
import { Points } from "../components/Points";
import { SESSION_PLAN } from "../session/engine";
import type { ParentNote } from "../session/lines";
import { CountToy } from "./CountToy";
import { Hero } from "./Hero";
import { ReadToy } from "./ReadToy";
import { PlayLink, SiteFooter, useTitle } from "./site";
import { WriteToy } from "./WriteToy";
import "./landing.css";

// Lines the app really writes (session/lines.ts). The name is made up.
const NOTE: ParentNote = {
  headline: "Noor played for 9 minutes and tried 12 puzzles.",
  points: [
    { label: "Going well", text: "Already adds on from a number instead of counting everything from one." },
    { label: "Still tricky", text: "Noor sometimes misses one when counting a scattered group." },
    { label: "Try this tomorrow", text: "Scatter six coins and count them by sliding each one to the side." },
  ],
};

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

/** A whole night on a string. When its last bead is on, the buddy is asleep. */
function Night() {
  const [ref, seen] = useSeen<HTMLElement>();
  return (
    <section ref={ref} className="k-night">
      <BeadString done={seen ? SESSION_PLAN.length : 0} over delay={170} />
      <h2>After ten minutes, it&nbsp;stops.</h2>
      <div className="k-after">
        <p>Then you get a note.</p>
        <figure className="k-note">
          <h3>{NOTE.headline}</h3>
          <Points note={NOTE} />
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
          <h2><span>Every puzzle is read out loud.</span> <span>No ads, no&nbsp;microphone.</span> <span>Works&nbsp;offline.</span></h2>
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
