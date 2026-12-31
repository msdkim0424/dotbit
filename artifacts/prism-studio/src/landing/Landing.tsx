// The page parents land on. Every claim here should be true of the app today.
import React, { useEffect, useRef, useState } from "react";
import { BeadBuddy } from "../beads/BeadBuddy";
import { BeadString } from "../beads/BeadString";
import { EVERYONE } from "../beads/buddy";
import type { Who } from "../beads/cast";
import { AWAKE } from "../beads/pose";
import { FULL, WOOL_COLORS } from "../beads/wool";
import { Hill } from "../components/Hill";
import { Points } from "../components/Points";
import { DreamingNora } from "../session/DreamingNora";
import { SESSION_PLAN } from "../session/engine";
import type { ParentNote } from "../session/lines";
import { CountToy } from "./CountToy";
import { Habits } from "./Habits";
import { Hero, WOOL } from "./Hero";
import { ReadToy } from "./ReadToy";
import { PlayLink, SiteFooter, useTitle } from "./site";
import { WriteToy } from "./WriteToy";
import "./landing.css";

// Lines the app really writes (session/lines.ts). The name is made up.
const DREAM = { text: "frog", picture: "🐸" };
const NOTE: ParentNote = {
  headline: "Leo played for 9 minutes and tried 12 puzzles.",
  points: [
    { label: "Going well", text: "Worked well on finding rhyming words." },
    { label: "Still tricky", text: "Leo lands close when adding, usually one away." },
    { label: "Try this tomorrow", text: "Set the table together and count the plates out loud." },
    { label: "Nora's dream", text: "“frog”. In the morning, ask Leo what Nora dreamed about.", dream: DREAM },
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

/** A whole night on a string. When its last bead is on, everyone is asleep. */
function Night() {
  const [ref, seen] = useSeen<HTMLElement>();
  return (
    <section ref={ref} className="k-night">
      <BeadString done={seen ? SESSION_PLAN.length : 0} over delay={170} />
      <h2>After ten minutes, Nora falls&nbsp;asleep.</h2>
      <div className="k-after">
        <p>The puzzles stop, and you get a&nbsp;note.</p>
        <figure className="k-note">
          <h3>{NOTE.headline}</h3>
          <Points note={NOTE} />
          <figcaption>Example</figcaption>
        </figure>
      </div>
      <div className="k-sleeper">
        <DreamingNora dream={DREAM} wool={WOOL} tired={0.8} mood={seen ? "asleep" : "idle"}
          friends={EVERYONE.map((species) => ({ species, mood: seen ? "asleep" : "idle" }))} />
      </div>
      <Hill side />
    </section>
  );
}

/** Nora after so many nights. No two beads next to each other are alike. */
const NIGHTS = [1, 9, FULL];
const COAT = Array.from({ length: FULL }, (_, i) => WOOL_COLORS[(i * 2 + Math.floor(i / 5)) % WOOL_COLORS.length]);
const HAPPY = { ...AWAKE, joy: true };

function Beads() {
  return (
    <section className="k-wool">
      <h2>A bead for every&nbsp;night.</h2>
      <p>Your child picks one, and it stays in Nora&apos;s&nbsp;wool.</p>
      <ol>
        {NIGHTS.map((n) => (
          <li key={n}>
            <BeadBuddy who="nora" wool={COAT.slice(0, n)} pose={n === FULL ? HAPPY : undefined} />
            <span>{n === 1 ? "1 night" : `${n} nights`}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

const FACES: Who[] = ["pip", "mochi", "nora", "bibo", "lumi"];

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
        <Habits />
        <Night />
        <Beads />
        <section className="k-end">
          <h2><span>Every puzzle is read out loud.</span> <span>No ads, no&nbsp;tracking.</span> <span>Works&nbsp;offline.</span></h2>
          <PlayLink />
          <div className="k-everyone">
            {FACES.map((who) => <BeadBuddy key={who} who={who} wool={WOOL} />)}
          </div>
          <Hill />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
