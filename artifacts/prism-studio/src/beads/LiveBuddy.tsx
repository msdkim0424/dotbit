import React, { useEffect, useRef } from "react";
import type { SpeciesKey } from "../lib/types";
import { blinking, buddyBeads, isCalm, NIGHT_INK, type Face } from "./buddy";
import { BeadField } from "./field";

export type Mood = "idle" | "speaking" | "celebrating" | "asleep";

/** A buddy that blinks, talks, jumps for joy and falls asleep. Its box is 13 by 11 beads (.buddy in index.css). */
export function LiveBuddy({ species, mood = "idle", night }: { species: SpeciesKey; mood?: Mood; night?: boolean }) {
  const ink = night ? NIGHT_INK : undefined;
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const face = useRef<Face>({ shut: mood === "asleep", ink });
  const field = useRef<BeadField | null>(null);

  // The canvas is 1.16 boxes wide and 1.6 high, with half a box of room above for a jump.
  const spots = () => {
    const width = canvas.current!.clientWidth / 1.16;
    return buddyBeads(species, width * 0.08, (canvas.current!.clientHeight / 1.6) * 0.5, width, face.current);
  };
  // The canvas is gone a moment before the effects below are cleaned up.
  const redraw = (jump = false) => canvas.current && field.current?.adjust(spots(), jump);

  useEffect(() => {
    const beads = (field.current = new BeadField(canvas.current!));
    beads.fit();
    beads.set(spots());
    const resized = new ResizeObserver(() => {
      beads.fit();
      redraw(true);
    });
    resized.observe(canvas.current!);
    return () => {
      resized.disconnect();
      beads.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [species]);

  useEffect(() => {
    const asleep = mood === "asleep";
    face.current = { shut: asleep, ink };
    redraw();
    if (asleep || isCalm()) return;
    const stop = blinking(face.current, redraw, () => mood === "idle" && field.current?.hop());
    let beat = 0;
    if (mood === "speaking") {
      beat = window.setInterval(() => {
        face.current.talk = !face.current.talk;
        redraw();
      }, 190);
    } else if (mood === "celebrating") {
      field.current?.hop();
      beat = window.setInterval(() => field.current?.hop(), 640);
    }
    return () => {
      stop();
      clearInterval(beat);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mood, species]);

  return (
    <span className="buddy" aria-hidden="true">
      <canvas ref={canvas} />
    </span>
  );
}
