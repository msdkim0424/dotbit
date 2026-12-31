// Nora's own sounds, worked out as numbers instead of recorded: air through a throat that rings at three pitches. A search
// turned the knobs until two sound classifiers heard a sheep and a snore (docs/MASCOT.md).

export const RATE = 48000;
const TAU = Math.PI * 2;

/** From 0 to 1 between two moments, gently. */
export const rise = (t: number, from: number, to: number) => {
  const p = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return p * p * (3 - 2 * p);
};
/** Between the points of a line drawn as [time, value]. */
export const along = (points: [number, number][], t: number) => {
  let i = 0;
  while (i < points.length - 2 && t > points[i + 1][0]) i++;
  const [[t0, a], [t1, b]] = [points[i], points[i + 1]];
  return a + (b - a) * rise(t, t0, t1);
};
/** Lets the middle of what comes in through: a high `q` rings. */
export function band() {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x: number, freq: number, q: number) => {
    const w = (TAU * Math.min(freq, RATE * 0.45)) / RATE;
    const alpha = Math.sin(w) / (2 * q);
    const y = (alpha * x - alpha * x2 + 2 * Math.cos(w) * y1 - (1 - alpha) * y2) / (1 + alpha);
    [x2, x1, y2, y1] = [x1, x, y1, y];
    return y;
  };
}

interface Throat {
  long: number;
  pitch: (t: number) => number;
  /** How much the pitch wanders. */
  shaky: number;
  /** Where the voice gets dull. */
  bright: number;
  voice: number;
  /** Breath, and how much of it comes in puffs with the voice. */
  air: number;
  puffs: number;
  rings: (t: number) => [freq: number, wide: number, loud: number][];
  loud: (t: number) => number;
}

function sing({ long, pitch, shaky, bright, voice, air, puffs, rings, loud }: Throat) {
  let seed = 5;
  const chance = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
  };
  const out = new Float32Array(Math.ceil(long * RATE));
  const bands = rings(0).map(band);
  const soft = 1 - Math.exp((-TAU * bright) / RATE);
  let phase = 0, wander = 0, dull = 0, duller = 0, breath = 0, was = 0, level = 0, peak = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    wander += chance() * 0.02 - wander * 0.0006;
    const d = (pitch(t) * (1 + shaky * wander)) / RATE;
    phase = (phase + d) % 1;
    // The throat closes all at once and opens slowly: a saw, with its steps rounded off.
    let saw = 2 * phase - 1;
    if (phase < d) saw -= 2 * (phase / d) - (phase / d) ** 2 - 1;
    else if (phase > 1 - d) saw -= ((phase - 1) / d + 1) ** 2;
    dull += soft * (saw - dull);
    duller += soft * (dull - duller);
    breath += 0.6 * (chance() - breath);
    const source = duller * voice * 3 + breath * air * (1 - puffs + puffs * Math.max(0, 1 - phase * 2.2) * 2.2);
    let v = 0;
    rings(t).forEach(([freq, wide, much], n) => (v += bands[n](source, freq, Math.max(0.5, freq / wide)) * much));
    v *= loud(t);
    level = 0.995 * (level + v - was);
    was = v;
    out[i] = level;
    peak = Math.max(peak, Math.abs(level));
  }
  return out.map((v) => v / peak);
}

/** "Baa", a small one. */
export function bleat() {
  const long = 0.64;
  return sing({
    long, shaky: 0.5, bright: 5400, voice: 1, air: 0.026, puffs: 0.5,
    pitch: (t) => 256 * along([[0, 0.86], [0.09, 1.06], [long / 2, 1], [long, 0.75]], t),
    rings: (t) => {
      const open = rise(t, 0, 0.12);
      return [[1113 * (0.62 + 0.38 * open), 80, 1], [1507 * (0.85 + 0.15 * open), 105, 0.5], [3187, 145, 1.12]];
    },
    loud: (t) => (1 - 0.4 * (1 - Math.sin(TAU * 11.46 * (t + 0.02)))) * rise(t, 0, 0.05) * (1 - rise(t, long * 0.72, long)),
  });
}

/** Breathing in, asleep. */
export function snore() {
  const long = 1.04;
  return sing({
    long, shaky: 1.22, bright: 584, voice: 0.77, air: 0.72, puffs: 0.64,
    pitch: (t) => 66.7 * along([[0, 0.85], [long * 0.4, 1.05], [long, 0.95]], t),
    rings: () => [[700, 79, 1], [1152, 110, 0.113], [3300, 157, 0.27]],
    loud: (t) => (1 - 0.13 * (1 + Math.sin(TAU * 16 * t + 2 * Math.sin(TAU * 3 * t)))) * rise(t, 0, long * 0.4) * (1 - rise(t, long * 0.72, long)),
  });
}
