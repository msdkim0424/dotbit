// The page parents land on. Every claim here should be true of the app today.
import React, { useEffect, useRef, useState } from "react";
import { BeadBuddy } from "../beads/BeadBuddy";
import { BeadString } from "../beads/BeadString";
import { EVERYONE, isCalm } from "../beads/buddy";
import type { Who } from "../beads/cast";
import { GIVING } from "../beads/lambs";
import { LiveBuddy } from "../beads/LiveBuddy";
import { FULL, WOOL_COLORS } from "../beads/wool";
import { Hill } from "../components/Hill";
import { Points } from "../components/Points";
import { DreamingNora } from "../session/DreamingNora";
import type { ParentNote } from "../session/lines";
import { SESSION_PLAN } from "../session/plan";
import { WOOL } from "./coat";
import { CountToy } from "./CountToy";
import { Habits } from "./Habits";
import { Hero } from "./Hero";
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

/** True once so much of the element has come into view. */
function useSeen<T extends Element>(threshold = 0.35) {
  const ref = useRef<T | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => entry.isIntersecting && setSeen(true), { threshold });
    watch.observe(ref.current!);
    return () => watch.disconnect();
  }, [threshold]);
  return [ref, seen] as const;
}

/** A whole night on a string. When its last bead is on, everyone is asleep. */
function Night() {
  const [ref, seen] = useSeen<HTMLElement>();
  /** More to load than the rest of this page, so it waits until she is asleep. */
  const voice = useRef<typeof import("../session/voice")>(null);
  useEffect(() => {
    if (seen) void import("../session/voice").then((v) => (voice.current = v), () => {});
  }, [seen]);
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
        <DreamingNora dream={DREAM} say={(word) => voice.current?.sayDream(word)} wool={WOOL} tired={0.8} mood={seen ? "asleep" : "idle"}
          friends={EVERYONE.map((species) => ({ species, mood: seen ? "asleep" : "idle" }))} />
      </div>
      <Hill side />
    </section>
  );
}

/** Nora after so many nights. No two beads next to each other are alike. */
const NIGHTS = [1, 9];
const COAT = Array.from({ length: FULL }, (_, i) => WOOL_COLORS[(i * 2 + Math.floor(i / 5)) % WOOL_COLORS.length]);

/** After 25 nights: a moment to see her whole coat, and then she gives it to a lamb. */
function Coat() {
  const [ref, seen] = useSeen<HTMLDivElement>(0.95);
  const [now, setNow] = useState<"whole" | "giving" | "given">(() => (isCalm() ? "given" : "whole"));
  useEffect(() => {
    if (!seen || isCalm()) return;
    const wait = [setTimeout(() => setNow("giving"), 900), setTimeout(() => setNow("given"), 1500 + GIVING * 1000)];
    return () => wait.forEach(clearTimeout);
  }, [seen]);
  return (
    <div ref={ref} className="k-lamb" role="img" aria-label="Nora and a lamb in her coat">
      <LiveBuddy who="nora" mood={now === "giving" ? "celebrating" : "idle"} wool={now === "whole" ? COAT : []} lambs={now === "whole" ? [] : [COAT]} />
    </div>
  );
}

function Beads() {
  return (
    <section className="k-wool">
      <h2>A bead for every&nbsp;night.</h2>
      <p>Your child picks one. 25&nbsp;beads&nbsp;make&nbsp;a&nbsp;lamb.</p>
      <ol>
        {NIGHTS.map((n) => (
          <li key={n}>
            <BeadBuddy who="nora" wool={COAT.slice(0, n)} />
            <span>{n === 1 ? "1 night" : `${n} nights`}</span>
          </li>
        ))}
        <li>
          <Coat />
          <span>{FULL} nights</span>
        </li>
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
