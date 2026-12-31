import React, { useEffect, useLayoutEffect, useRef } from "react";
import type { SpeciesKey } from "../lib/types";
import { Actor, type Cue, type Mood, stillPose } from "./acting";
import { isCalm } from "./buddy";
import { castBeads, PACE, type Who } from "./cast";
import { arrived, comingOut, flying, GIVEN, GIVING, hopsAt, type Lamb, lambBeads, peeking, shared } from "./lambs";
import { bubbleAt, noraBeads } from "./nora";
import type { Spot } from "./paint";
import { COLS } from "./pose";
import { runStage, type Stage } from "./stage";

export type { Mood } from "./acting";

interface Props extends Partial<Cue> {
  who: Who;
  /** The colours in Nora's wool, a bead for each night. */
  wool?: readonly string[];
  /** The coats of her lambs, the oldest first. When another one comes while she is here, she gives it her wool bead by bead. */
  lambs?: readonly (readonly string[])[];
  /** The next lamb can't wait, and looks out from behind her now and then. */
  soon?: boolean;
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
  /** So many beads of her wool are in the lamb's now. */
  onGive?: (beads: number) => void;
  /** It is at the top of a page, where a picture of it stands still until its script is there (tools/first). The name of the
      picture in public/first, if that isn't `who`. */
  first?: boolean | string;
}

/** How far up a friend comes from, in beads of its own. */
const DROP = 38;
/** Lambs can't sit still. */
const LAMB_PACE = 1.35;

/** One of the animals, alive. The box is 26 by 22 beads (.buddy in index.css), with room around it for a jump. */
export function LiveBuddy(props: Props) {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const stage = useRef<Stage | null>(null);
  const latest = useRef(props);
  const { who, mood = "idle", tired, watch, snore, wool, lambs, soon, friends, room = 0.5, first } = props;

  // Before the browser shows it, so that nobody sees it without its animal.
  useLayoutEffect(() => {
    const calm = isCalm();
    const el = canvas.current!;
    const actor = new Actor(latest.current.mood, PACE[who]);
    const others = new Map<SpeciesKey, Actor>();
    const herd = new Map<number, Actor>();
    let begun = false;
    let bubble = 0;
    let growing = false;
    let clock = 0;
    let coats = latest.current.lambs?.length ?? 0;
    /** When she started to give her wool to a lamb. */
    let gift: { at: number; beads: number; hopped: boolean } | null = null;
    const run = runStage(el, calm, (dt) => {
      const { mood: asked = "idle", inBubble, onBreath, onGive, wool: beads = [], lambs: young = [], soon: next, friends: riders = [], seats, ...rest } = latest.current;
      clock += Math.min(dt, 0.1);
      if (young.length > coats && begun && !calm) gift = { at: clock, beads: 0, hopped: false };
      coats = young.length;
      const t = gift ? clock - gift.at : 0;
      // While it gets its coat, she looks at the lamb.
      const giving = gift && t > hopsAt - 0.3 && t < GIVEN;
      const side = young.length % 2 ? -1 : 1;
      const now = giving ? "idle" : asked;
      const cue: Cue = { mood: now, tired: giving ? 0 : rest.tired, watch: giving ? { x: side * 0.95, y: 0.7 } : rest.watch, snore: rest.snore };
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

      const share = gift && shared(young[young.length - 1], t);
      const lamb = (i: number, coat: readonly string[], mood: Mood, look?: Cue["watch"]): Lamb => {
        const how: Cue = { mood, snore: 0, tired: mood === "asleep" ? rest.tired : 0, watch: look };
        if (calm) return { wool: coat, pose: stillPose(how) };
        if (!herd.has(i)) herd.set(i, new Actor(mood, LAMB_PACE));
        return { wool: coat, pose: herd.get(i)!.step(dt, how) };
      };
      const flock = young.map((coat, i) => {
        if (!share || i < young.length - 1) return lamb(i, coat, now === "speaking" || now === "listening" ? "idle" : asked);
        if (t > hopsAt - 0.1 && !gift!.hopped) {
          gift!.hopped = true;
          herd.get(i)?.jump(5);
        }
        return { ...lamb(i, share.lamb, t < GIVEN ? "idle" : asked, t < GIVEN && t > hopsAt ? { x: -side * 0.8, y: -0.8 } : undefined), out: comingOut(t) };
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
      const extra: Spot[] = actor.drops.map((d) => ({ x: left + d.x * step, y: top + d.y * step, r: d.r * step, color: "#cfe9ff", as: "ball", layer: 9 }));
      if (next) {
        // The one after the last: it hasn't got a bead yet.
        const n = young.length;
        const shy = { ...lamb(n, [], "idle", { x: n % 2 ? 0.2 : -0.2, y: 0 }), out: calm ? 0.5 : peeking(clock) };
        if (shy.out > 0) extra.push(...lambBeads(left, top, width, shy, n, n + 1));
      }
      if (gift) {
        const i = young.length - 1;
        extra.push(...flying(young[i], t, noraBeads(left, top, width, pose), lambBeads(left, top, width, flock[i], i, young.length), step));
        while (gift.beads < arrived(t)) {
          gift.beads += 1;
          onGive?.(gift.beads);
        }
        if (t > GIVING) gift = null;
      }
      const quiet = !gift && !next && actor.quiet && [...others.values(), ...herd.values()].every((o) => o.quiet);
      return { spots: [...castBeads(who, left, top, width, pose, share ? share.nora : beads, asleep, seats, flock), ...extra], quiet };
    });
    stage.current = run;
    return run.stop;
  }, [who, room]);

  useEffect(() => {
    latest.current = props;
    if (isCalm()) stage.current?.draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mood, tired, watch?.x, watch?.y, snore, wool?.join(), lambs?.join(), soon, friends?.map((f) => f.species + f.mood).join()]);

  return (
    <span className="buddy" aria-hidden="true">
      {import.meta.env.SSR
        ? first && <img src={`${import.meta.env.BASE_URL}first/${first === true ? who : first}.webp`} alt="" />
        : <canvas ref={canvas} style={{ height: `${(room + 1.24) * 100}%` }} />}
    </span>
  );
}
