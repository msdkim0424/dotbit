// A canvas that keeps drawing for as long as somebody can see it.
import { beadReady, paintBeads, type Spot } from "./paint.ts";

export interface Frame {
  spots: Spot[];
  /** Hardly anything moves, so half the frames will do. */
  quiet?: boolean;
}

export interface Stage {
  /** Draws it once, now: for a stage that stands still. */
  draw: () => void;
  stop: () => void;
}

/** Asks for `frame` again and again, `dt` seconds after the last one, or only when its size changes if it is `calm`. */
export function runStage(canvas: HTMLCanvasElement, calm: boolean, frame: (dt: number) => Frame): Stage {
  let raf = 0;
  let last = 0;
  let quiet = false;
  let seen = true;
  let scale = 1;

  const paint = (dt: number) => {
    const ctx = canvas.getContext("2d");
    if (!ctx || !canvas.width || !canvas.clientWidth) return;
    const now = frame(dt);
    quiet = !!now.quiet;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    paintBeads(ctx, now.spots, scale);
  };
  const step = (now: number) => {
    raf = requestAnimationFrame(step);
    const dt = last ? (now - last) / 1000 : 1 / 30;
    if (quiet && dt < 1 / 40) return;
    last = now;
    paint(dt);
  };
  const run = () => {
    cancelAnimationFrame(raf);
    last = 0;
    if (seen && !calm) raf = requestAnimationFrame(step);
  };
  /** Matches the canvas to its box on the page. A canvas is empty after that, so it is drawn at once. */
  const fit = () => {
    scale = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * scale);
    const h = Math.round(canvas.clientHeight * scale);
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    paint(0);
  };

  fit();
  run();
  void beadReady().then(() => paint(0));
  const sized = new ResizeObserver(fit);
  sized.observe(canvas);
  const inView = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    run();
  });
  inView.observe(canvas);
  return {
    draw: () => paint(0),
    stop() {
      seen = false;
      cancelAnimationFrame(raf);
      sized.disconnect();
      inView.disconnect();
    },
  };
}
