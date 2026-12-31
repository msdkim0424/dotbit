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
  /** Something that sits in Nora's bubble. Its --x, --y and --size follow the bubble, in pixels from the box. */
  inBubble?: React.RefObject<HTMLElement | null>;
}

/** One of the animals, alive. The box is 26 by 22 beads (.buddy in index.css), with room around it for a jump. */
export function LiveBuddy(props: Props) {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const stage = useRef<Stage | null>(null);
  const latest = useRef(props);
  const { who, mood = "idle", tired, watch, snore, wool, friends } = props;

  useEffect(() => {
    const calm = isCalm();
    const el = canvas.current!;
    const actor = new Actor(latest.current.mood, PACE[who]);
    const others = new Map<SpeciesKey, Actor>();
    const run = runStage(el, calm, (dt) => {
      const { mood: now = "idle", inBubble, wool: beads, friends: riders = [], ...rest } = latest.current;
      const cue: Cue = { mood: now, tired: rest.tired, watch: rest.watch, snore: rest.snore };
      const pose = calm ? stillPose(cue) : actor.step(dt, cue);
      const asleep = riders.map(({ species, mood: theirs }) => {
        if (calm) return { species, pose: stillPose({ mood: theirs, snore: 0 }) };
        let other = others.get(species);
        if (!other) others.set(species, (other = new Actor(theirs, PACE[species])));
        return { species, pose: other.step(dt, { mood: theirs, snore: 0, tired: rest.tired }) };
      });
      // The canvas is 1.16 boxes wide and 1.6 high, with half a box of room above.
      const width = el.clientWidth / 1.16;
      const left = width * 0.08;
      const top = (el.clientHeight / 1.6) * 0.5;
      const step = width / COLS;
      if (inBubble?.current) {
        const at = bubbleAt(pose);
        inBubble.current.style.setProperty("--x", `${(at.x * step).toFixed(1)}px`);
        inBubble.current.style.setProperty("--y", `${(at.y * step).toFixed(1)}px`);
        inBubble.current.style.setProperty("--size", `${(pose.bubble * step * 2).toFixed(1)}px`);
      }
      const drops: Spot[] = actor.drops.map((d) => ({ x: left + d.x * step, y: top + d.y * step, r: d.r * step, color: "#cfe9ff", as: "ball", layer: 9 }));
      return { spots: [...castBeads(who, left, top, width, pose, beads, asleep), ...drops], quiet: actor.quiet };
    });
    stage.current = run;
    return run.stop;
  }, [who]);

  useEffect(() => {
    latest.current = props;
    if (isCalm()) stage.current?.draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mood, tired, watch?.x, watch?.y, snore, wool?.join(), friends?.map((f) => f.species + f.mood).join()]);

  return (
    <span className="buddy" aria-hidden="true">
      <canvas ref={canvas} />
    </span>
  );
}
