import React, { useEffect, useRef } from "react";
import { castBeads, nameOf, type Friend, type Who } from "./cast";
import { beadReady, paintBeads } from "./paint";
import { ASLEEP, AWAKE, COLS, type Pose, ROWS } from "./pose";

/** Room around an animal, in beads, for its outline and its shadow. */
const ROOM = 1.2;

/** One of the animals standing still, or asleep. With friends on her, Nora's picture is taller. */
export function BeadBuddy({ who, pose, wool, friends, className }: {
  who: Who;
  pose?: Pose;
  wool?: readonly string[];
  friends?: Friend[];
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const latest = useRef({ pose, wool, friends });
  latest.current = { pose, wool, friends };
  const above = friends?.length ? 6.4 : 0;
  useEffect(() => {
    const canvas = ref.current!;
    const draw = () => {
      const ctx = canvas.getContext("2d");
      const w = canvas.clientWidth;
      if (!ctx || !w) return;
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(canvas.clientHeight * scale);
      const bead = w / (COLS + ROOM);
      const { pose: now, wool: beads, friends: riders } = latest.current;
      paintBeads(ctx, castBeads(who, bead * 0.3, bead * (0.3 + above), bead * COLS, now, beads, riders), scale);
    };
    const watch = new ResizeObserver(draw);
    watch.observe(canvas);
    void beadReady().then(draw);
    return () => watch.disconnect();
  }, [who, pose, wool, friends, above]);
  return (
    <canvas ref={ref} role="img" aria-label={nameOf(who)} className={className}
      style={{ aspectRatio: `${COLS + ROOM} / ${ROWS + ROOM + above}` }} />
  );
}

export { ASLEEP, AWAKE };
