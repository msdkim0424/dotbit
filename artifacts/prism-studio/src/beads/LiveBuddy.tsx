import React, { useEffect, useRef } from "react";
import type { SpeciesKey } from "../lib/types";
import { Actor, type Cue, type Mood, stillPose } from "./acting";
import { isCalm } from "./buddy";
import { castBeads, PACE, type Who } from "./cast";
import { bubbleAt } from "./nora";
import type { Spot } from "./paint";
import { COLS } from "./pose";
import { runStage, type Stage } from "./stage";

export type { Mood } from "./acting";

interface Props extends Partial<Cue> {
  who: Who;
  /** The colours in Nora's wool, a bead for each night. */
  wool?: readonly string[];
  /** Friends on Nora's back, and whether they are asleep. */
  friends?: { species: SpeciesKey; mood: Mood }[];
  /** Places on her back, when more friends are on their way. */
  seats?: number;
  /** Room above it on the canvas, in boxes. Friends who come later drop in through it. */
  room?: number;
  /** Something that sits in Nora's bubble. Its --x, --y and --size follow the bubble, in pixels from the box. */
  inBubble?: React.RefObject<HTMLElement | null>;
  /** Asleep, she breathes in: her bubble gets smaller. */
  onBreath?: () => void;
}

/** How far up a friend comes from, in beads of its own. */
const DROP = 38;

/** One of the animals, alive. The box is 26 by 22 beads (.buddy in index.css), with room around it for a jump. */
export function LiveBuddy(props: Props) {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const stage = useRef<Stage | null>(null);
  const latest = useRef(props);
  const { who, mood = "idle", tired, watch, snore, wool, friends, room = 0.5 } = props;

  useEffect(() => {
    const calm = isCalm();
    const el = canvas.current!;
    const actor = new Actor(latest.current.mood, PACE[who]);
    const others = new Map<SpeciesKey, Actor>();
    let begun = false;
    let bubble = 0;
    let growing = false;
    const run = runStage(el, calm, (dt) => {
      const { mood: now = "idle", inBubble, onBreath, wool: beads, friends: riders = [], seats, ...rest } = latest.current;
      const cue: Cue = { mood: now, tired: rest.tired, watch: rest.watch, snore: rest.snore };
      const pose = calm ? stillPose(cue) : actor.step(dt, cue);
      const grows = pose.bubble === bubble ? growing : pose.bubble > bubble;
      if (growing && !grows) onBreath?.();
      growing = grows;
      bubble = pose.bubble;
      const asleep = riders.map(({ species, mood: theirs }) => {
        if (calm) return { species, pose: stillPose({ mood: theirs, snore: 0 }) };
        let other = others.get(species);
        if (!other) {
          others.set(species, (other = new Actor(theirs, PACE[species])));
          // Someone who comes later drops onto her.
          if (begun) other.fall(DROP);
        }
        const flew = other.flying;
        const own = other.step(dt, { mood: theirs, snore: 0, tired: rest.tired });
        if (flew && !other.flying) actor.bump();
        return { species, pose: own };
      });
      begun = true;
      // The canvas is 1.3 boxes wide, with 0.24 of a box below.
      const width = el.clientWidth / 1.3;
      const left = width * 0.15;
      const top = (el.clientHeight / (room + 1.24)) * room;
      const step = width / COLS;
      if (inBubble?.current) {
        const at = bubbleAt(pose);
        inBubble.current.style.setProperty("--x", `${(at.x * step).toFixed(1)}px`);
        inBubble.current.style.setProperty("--y", `${(at.y * step).toFixed(1)}px`);
        inBubble.current.style.setProperty("--size", `${(pose.bubble * step * 2).toFixed(1)}px`);
      }
      const drops: Spot[] = actor.drops.map((d) => ({ x: left + d.x * step, y: top + d.y * step, r: d.r * step, color: "#cfe9ff", as: "ball", layer: 9 }));
      const quiet = actor.quiet && [...others.values()].every((o) => o.quiet);
      return { spots: [...castBeads(who, left, top, width, pose, beads, asleep, seats), ...drops], quiet };
    });
    stage.current = run;
    return run.stop;
  }, [who, room]);

  useEffect(() => {
    latest.current = props;
    if (isCalm()) stage.current?.draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mood, tired, watch?.x, watch?.y, snore, wool?.join(), friends?.map((f) => f.species + f.mood).join()]);

  return (
    <span className="buddy" aria-hidden="true">
      <canvas ref={canvas} style={{ height: `${(room + 1.24) * 100}%` }} />
    </span>
  );
}
