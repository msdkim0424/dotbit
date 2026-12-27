import React, { useEffect, useRef, useState } from "react";
import { blinking, BUDDY_GROUND, buddyBeads, isCalm, type Face } from "../beads/buddy";
import { BeadField } from "../beads/field";
import { SPECIES_META } from "../beads/species";
import { Hill } from "../components/Hill";
import { setGround } from "../lib/ground";
import type { SpeciesKey } from "../lib/types";
import { PlayLink, SiteHeader } from "./site";

/** Who comes next. */
const CAST: SpeciesKey[] = ["bibo", "lumi", "mochi", "pip"];

export function Hero() {
  const hero = useRef<HTMLElement | null>(null);
  const stand = useRef<HTMLButtonElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const field = useRef<BeadField | null>(null);
  const face = useRef<Face>({});
  const [turn, setTurn] = useState(0);
  const species = CAST[turn % CAST.length];
  const who = useRef(species);

  function spots() {
    const { offsetLeft, offsetTop, offsetWidth } = stand.current!;
    return buddyBeads(who.current, offsetLeft, offsetTop, offsetWidth, face.current);
  }

  useEffect(() => {
    const section = hero.current!;
    const calm = isCalm();
    const beads = (field.current = new BeadField(canvas.current!));
    beads.fit();
    if (calm) beads.set(spots());
    else beads.pour(spots());

    // The buddy moves with its place on the page: a turned iPad, a new window size, a font that arrived late.
    const resized = new ResizeObserver(() => {
      beads.fit();
      beads.adjust(spots(), calm);
    });
    resized.observe(section);
    resized.observe(stand.current!.previousElementSibling!);
    const seen = new IntersectionObserver(([entry]) => beads.show(entry.isIntersecting));
    seen.observe(section);
    const undo = () => {
      resized.disconnect();
      seen.disconnect();
      beads.stop();
    };
    if (calm) return undo;

    function follow(e: PointerEvent) {
      if (e.pointerType !== "mouse") return;
      const box = canvas.current!.getBoundingClientRect();
      const p = { x: e.clientX - box.left, y: e.clientY - box.top };
      beads.pointAt(p);
      const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = stand.current!;
      const look = { x: p.x < offsetLeft + offsetWidth / 2 ? -1 : 1, y: p.y < offsetTop + offsetHeight * 0.4 ? -1 : 1 };
      if (look.x === face.current.look?.x && look.y === face.current.look?.y) return;
      face.current.look = look;
      beads.adjust(spots(), false);
    }
    const leave = () => beads.pointAt(null);
    section.addEventListener("pointermove", follow);
    section.addEventListener("pointerleave", leave);

    const stopBlinking = blinking(face.current, () => beads.adjust(spots(), false), () => beads.hop());
    return () => {
      undo();
      stopBlinking();
      section.removeEventListener("pointermove", follow);
      section.removeEventListener("pointerleave", leave);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function next() {
    const to = CAST[(turn + 1) % CAST.length];
    who.current = to;
    setTurn(turn + 1);
    setGround(BUDDY_GROUND[to]);
    if (isCalm()) field.current?.set(spots());
    else field.current?.become(spots());
  }

  return (
    <section ref={hero} className="k-hero" style={{ backgroundColor: BUDDY_GROUND[species] }}>
      <SiteHeader />
      <div className="k-hero-text">
        <h1>
          Ten minutes <br />a night.
        </h1>
        <p>Math, reading and writing for&nbsp;ages&nbsp;4&nbsp;to&nbsp;8.</p>
        <div className="k-start">
          <PlayLink />
          <span>Free to try. No account needed.</span>
        </div>
      </div>
      <button ref={stand} type="button" className="k-stand" onClick={next} aria-label={`${SPECIES_META[species].label}. Meet the next buddy`} />
      <Hill side />
      <canvas ref={canvas} aria-hidden="true" />
    </section>
  );
}
