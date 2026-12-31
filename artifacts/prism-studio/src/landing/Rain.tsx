import React, { useEffect, useRef } from "react";
import { isCalm } from "../beads/buddy";
import { above, lands } from "../beads/fall";
import type { Spot } from "../beads/paint";
import { runStage, type Stage } from "../beads/stage";
import { playTapSound } from "../lib/sfx";
import { hillAt } from "./card";

/** Everything from 0 to 1, so it fits every screen and stays right when one is turned. */
interface Bead { x: number; deep: number; at: number; speed: number; drift: number; color: string }

interface Props {
  /** Goes up by one for every time it rains. */
  pours: number;
  colors: readonly string[];
  /** What the beads lie on. Its top edge is a hill that is `STEEP` of its height at the sides. */
  hill: React.RefObject<HTMLElement | null>;
  /** Who stands on it. Beads lie in front of her, and not in her face. */
  nora: React.RefObject<HTMLElement | null>;
}

export const STEEP = 0.36;
const FIRST = 150;
const MORE = 16;
/** So many are enough for the hill. The oldest go when there are more. */
const MOST = 330;

/** Beads come down over a whole section, bounce, and lie on its hill. */
export function Rain({ pours, colors, hill, nora }: Props) {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const beads = useRef<Bead[]>([]);
  const clock = useRef(0);
  const stage = useRef<Stage | null>(null);

  useEffect(() => {
    if (!pours) return;
    const first = pours === 1;
    const more = Array.from({ length: first ? FIRST : MORE }, (_, i): Bead => ({
      x: Math.random(),
      deep: Math.random() ** 1.3,
      // All at once, and then some more.
      at: clock.current + (first && i > FIRST / 3 ? 0.4 + Math.random() * 2 : Math.random() * 0.4),
      speed: 0.4 + Math.random() * 0.6,
      drift: Math.random() * 2 - 1,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));
    beads.current = [...beads.current, ...more].slice(-MOST);
    if (isCalm()) stage.current?.draw();
    else more.forEach(({ at }, i) => i % 6 === 0 && playTapSound(i % 9, at - clock.current + 0.75));
  }, [pours, colors]);

  useEffect(() => {
    const el = canvas.current!;
    const calm = isCalm();
    const run = runStage(el, calm, (dt) => {
      const [W, H] = [el.clientWidth, el.clientHeight];
      const [ground, stand] = [hill.current!, nora.current!];
      const unit = Math.min(W, H * 0.62) / 1080;
      const g = (3000 * H) / 1920;
      const now = (clock.current += Math.min(dt, 0.1));
      let falling = false;
      const spots = beads.current.map(({ x, deep, at, speed, drift, color }): Spot & { rest: number } => {
        const near = Math.abs(x * W - stand.offsetLeft - stand.offsetWidth / 2) < stand.offsetWidth * 0.62;
        const top = Math.max(ground.offsetTop + hillAt(x, ground.offsetHeight * STEEP) + 20 * unit, near ? stand.offsetTop + stand.offsetHeight + 12 * unit : 0);
        const rest = top + (H - 18 * unit - top) * deep;
        const high = rest + 60 * unit;
        const v = (1100 * speed * H) / 1920;
        const t = calm ? 9 : now - at;
        const up = t < 0 ? high : above(t, high, v, g);
        falling ||= t < lands(high, v, g) + 1.2;
        const r = (20 + 15 * deep) * unit;
        return { x: x * W - drift * 60 * unit * Math.min(1, up / high), y: rest - up - r, r, color, rest };
      });
      return { spots: spots.sort((a, b) => a.rest - b.rest), quiet: !falling };
    });
    stage.current = run;
    return run.stop;
  }, [hill, nora]);

  return <canvas ref={canvas} className="y-rain" aria-hidden="true" />;
}
