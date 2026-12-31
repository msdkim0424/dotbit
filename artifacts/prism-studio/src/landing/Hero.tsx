// Nora drops in bead by bead, her friends land on her, and after a while she falls asleep, as she does in the app. Popping
// her bubble wakes everyone.
import React, { useEffect, useRef, useState } from "react";
import { EVERYONE, isCalm } from "../beads/buddy";
import { castBeads } from "../beads/cast";
import { pour } from "../beads/field";
import { LiveBuddy, type Mood } from "../beads/LiveBuddy";
import { AWAKE } from "../beads/pose";
import { Hill } from "../components/Hill";
import { WOOL } from "./coat";
import { PlayLink, SiteHeader } from "./site";

/** How long she stays awake. In the app it is ten minutes. */
const AWAKE_FOR = 11_000;
const HAPPY = 1100;

export function Hero() {
  const hero = useRef<HTMLElement | null>(null);
  const stand = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [poured, setPoured] = useState(isCalm);
  /** How many of her friends have landed on her. */
  const [here, setHere] = useState(isCalm() ? 4 : 0);
  const [mood, setMood] = useState<Mood>("idle");
  const [watch, setWatch] = useState<{ x: number; y: number }>();
  /** Goes up with every tap, so she stays awake for a while again. */
  const [taps, setTaps] = useState(0);
  /** Her sounds, which nobody needs before she sleeps. */
  const sounds = useRef<typeof import("../lib/sfx")>(null);

  useEffect(() => {
    if (poured) return;
    const box = stand.current!;
    const width = box.offsetWidth;
    const top = box.offsetTop + box.offsetHeight - (width * 11) / 13;
    return pour(canvas.current!, castBeads("nora", box.offsetLeft, top, width, AWAKE, WOOL), () => setPoured(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!poured || here === EVERYONE.length) return;
    const t = setTimeout(() => setHere(here + 1), here ? 330 : 120);
    return () => clearTimeout(t);
  }, [poured, here]);
  useEffect(() => {
    if (!poured || isCalm()) return;
    const sleep = setTimeout(() => {
      setMood("asleep");
      void import("../lib/sfx").then((sfx) => (sounds.current = sfx), () => {});
    }, AWAKE_FOR);
    const calm = setTimeout(() => setMood("idle"), HAPPY);
    return () => {
      clearTimeout(sleep);
      clearTimeout(calm);
    };
  }, [poured, taps]);

  /** She looks at the pointer. */
  function follow(e: React.PointerEvent) {
    if (e.pointerType !== "mouse") return;
    const { left, bottom, width } = stand.current!.getBoundingClientRect();
    const turn = (far: number) => Math.max(-1, Math.min(1, far / (width * 0.55)));
    setWatch({ x: turn(e.clientX - left - width / 2), y: turn(e.clientY - bottom + width * 0.36) });
  }
  function tap() {
    if (!poured) return;
    if (mood === "asleep") sounds.current?.playWoken();
    // Asleep, she wakes with a start of her own.
    setMood(mood === "asleep" ? "idle" : "celebrating");
    setTaps(taps + 1);
  }

  return (
    <section ref={hero} className="k-hero" onPointerMove={follow} onPointerLeave={() => setWatch(undefined)}>
      <SiteHeader />
      <div className="k-hero-text">
        <h1>
          Ten minutes <br />a night.
        </h1>
        <p><span>Math, reading and writing for&nbsp;ages&nbsp;4&nbsp;to&nbsp;8.</span> <span>Then Nora falls asleep.</span></p>
        <div className="k-start">
          <PlayLink />
          <span>Free to try. No account needed.</span>
        </div>
      </div>
      <div ref={stand} className="k-stand">
        {poured && (
          <LiveBuddy who="nora" wool={WOOL} mood={mood} watch={watch} snore={4.4} room={1.4} seats={EVERYONE.length}
            friends={EVERYONE.slice(0, here).map((species) => ({ species, mood: mood === "idle" && taps ? "idle" : mood }))} />
        )}
        <button type="button" onClick={tap} aria-label={mood === "asleep" ? "Wake Nora" : "Nora and her friends"} />
      </div>
      <Hill side />
      {!poured && <canvas ref={canvas} aria-hidden="true" />}
    </section>
  );
}
