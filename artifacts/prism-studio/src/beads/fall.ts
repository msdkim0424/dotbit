// A bead that comes down, bounces twice and lies still. In pixels and seconds, with `g` for how hard it is pulled: a film and a
// phone are different sizes.
const BOUNCE = 0.34;

/** How long it takes, let go `high` above its place and already falling at `v`. */
export const lands = (high: number, v: number, g: number) => (Math.sqrt(v * v + 2 * g * high) - v) / g;

/** How high above its place it is, `t` seconds after it was let go. */
export function above(t: number, high: number, v: number, g: number): number {
  const hit = lands(high, v, g);
  if (t < hit) return high - v * t - (g * t * t) / 2;
  let up = (v + g * hit) * BOUNCE;
  let left = t - hit;
  for (let n = 0; n < 2; n++) {
    const long = (2 * up) / g;
    if (left < long) return up * left - (g * left * left) / 2;
    left -= long;
    up *= BOUNCE;
  }
  return 0;
}
