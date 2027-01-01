// What you hear in a film, worked out as numbers. The only recordings in it are the app's own voice (public/voice) and the
// yawns (yawns/README.md). The tune is Brahms' Wiegenlied of 1868, which belongs to everyone: marimba while Nora is awake, a
// music box once she sleeps.
import { along, band, bleat, RATE, rise, snore } from "../../src/lib/throat.ts";
export { RATE };

export interface Heard {
  at: number;
  name: "say" | "tap" | "pop" | "boop" | "fanfare" | "yawn" | "in" | "out" | "land" | "note" | "whoosh" | "bleat";
  /** Which note of the scale, or how high: 1 is as written. */
  pitch?: number;
  loud?: number;
  /** For "say", the line, as it is in clips.json; for "yawn", who. How much faster and higher, and what is in the file. */
  line?: string;
  rate?: number;
  /** Only this part of the line, in seconds. It has to begin and end in a pause. */
  cut?: [number, number];
  voice?: Float32Array;
}
/** With `bars`, so many bars of the lullaby fill all of it, and lead to its first bar again. */
export interface Music { kind: "lullaby" | "bounce"; from: number; to: number; bars?: number }

const TAU = Math.PI * 2;
const clamp = (n: number, low = 0, high = 1) => Math.min(high, Math.max(low, n));
let seed = 3;
const noise = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2147483648 - 1;
};

/** Two sides, and how much of them goes into the room. */
class Desk {
  readonly left: Float32Array;
  readonly right: Float32Array;
  readonly room: Float32Array;
  readonly length: number;
  constructor(length: number) {
    this.length = length;
    this.left = new Float32Array(length);
    this.right = new Float32Array(length);
    this.room = new Float32Array(length);
  }
  /** Adds `sound(t)` from `at` on for `long` seconds. `side` from -1 to 1. */
  put(at: number, long: number, side: number, room: number, sound: (t: number) => number) {
    const start = Math.round(at * RATE);
    const l = Math.cos(((side + 1) * Math.PI) / 4) * Math.SQRT2;
    const r = Math.sin(((side + 1) * Math.PI) / 4) * Math.SQRT2;
    const end = Math.min(this.length, start + Math.round(long * RATE));
    for (let i = start; i < end; i++) {
      const v = sound((i - start) / RATE);
      if (i < 0) continue;
      this.left[i] += v * l;
      this.right[i] += v * r;
      this.room[i] += v * room;
    }
  }
}

/** Lets what is below `freq` through. */
function low() {
  let y = 0;
  return (x: number, freq: number) => (y += (1 - Math.exp((-TAU * freq) / RATE)) * (x - y));
}

/** A small, soft room: eight echoes that feed each other, then four that blur them (Schroeder, Moorer). */
function reverb(dry: Float32Array, spread: number): Float32Array {
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((n) => ({ line: new Float32Array(Math.round((n + spread) * 1.088)), i: 0, soft: 0 }));
  const blurs = [556, 441, 341, 225].map((n) => ({ line: new Float32Array(Math.round((n + spread) * 1.088)), i: 0 }));
  const wet = new Float32Array(dry.length);
  for (let n = 0; n < dry.length; n++) {
    let out = 0;
    for (const c of combs) {
      const was = c.line[c.i];
      c.soft = was * 0.62 + c.soft * 0.38;
      c.line[c.i] = dry[n] * 0.03 + c.soft * 0.82;
      c.i = (c.i + 1) % c.line.length;
      out += was;
    }
    for (const b of blurs) {
      const was = b.line[b.i];
      b.line[b.i] = out + was * 0.5;
      b.i = (b.i + 1) % b.line.length;
      out = was - out;
    }
    wet[n] = out;
  }
  return wet;
}

// ---------------------------------------------------------------------------
// Instruments
// ---------------------------------------------------------------------------

/** A hit bar: `parts` are [how many times the note, how loud, how long it rings]. */
const hit = (parts: [number, number, number][], freq: number, click: number) => {
  const dull = low();
  return (t: number) => {
    let v = 0;
    for (const [times, loud, rings] of parts) {
      const f = freq * times;
      if (f < 16000) v += Math.sin(TAU * f * t) * loud * Math.exp(-t / rings);
    }
    return v * Math.min(1, t / 0.0015) + dull(noise(), 2600) * click * Math.exp(-t / 0.006);
  };
};
function marimba(desk: Desk, at: number, freq: number, loud: number, side = 0) {
  const long = clamp((330 / freq) ** 0.45, 0.45, 1.9);
  desk.put(at, 1.5, side, 0.5, ((s) => (t: number) => s(t) * loud * 0.32)(hit([[1, 1, 0.3 * long], [3.98, 0.24, 0.075 * long], [9.4, 0.07, 0.022]], freq, 0.5)));
}
function musicBox(desk: Desk, at: number, freq: number, loud: number, side = 0) {
  const s = hit([[1, 1, 0.95], [1.003, 0.5, 0.95], [2.001, 0.3, 0.5], [3.02, 0.2, 0.34], [5.41, 0.1, 0.13], [8.9, 0.04, 0.05]], freq, 0.22);
  desk.put(at, 3.6, side, 1, (t) => s(t) * loud * 0.17);
}

const [BLEAT, SNORE] = [bleat(), snore()];
/** Breathing out through nearly shut lips. */
function breathOut(desk: Desk, at: number, high: number, loud: number) {
  const a = band();
  let phase = 0;
  desk.put(at, 1.35, 0, 0.6, (t) => {
    phase += (along([[0, 1180], [0.25, 1320], [1.3, 760]], t) * high * (1 + 0.008 * Math.sin(TAU * 6 * t))) / RATE;
    const swell = rise(t, 0, 0.18) * (1 - rise(t, 0.75, 1.33));
    return (Math.sin(TAU * phase) * 0.16 + a(noise(), 1500, 1.1) * 0.22) * swell * loud;
  });
}

const PENTATONIC = [0, 2, 4, 7, 9];
/** The note so many steps up a scale without wrong notes. 0 is middle C. */
export const step = (n: number) => 261.63 * 2 ** ((Math.floor(n / 5) * 12 + PENTATONIC[((n % 5) + 5) % 5]) / 12);

function effect(desk: Desk, { at, name, pitch = 1, loud = 1, voice }: Heard, side: number) {
  const play = (what: Float32Array, much: number, room: number, fast = 1) =>
    desk.put(at, what.length / RATE / fast, side, room, (t) => (what[Math.round(t * fast * RATE)] ?? 0) * much * loud);
  if (name === "say" || name === "yawn") play(voice!, 1, name === "say" ? 0.12 : 0.3);
  else if (name === "tap" || name === "note") marimba(desk, at, step(name === "tap" ? 5 + pitch : pitch), loud, side);
  else if (name === "in") play(SNORE, 0.16, 0.3, pitch);
  else if (name === "out") breathOut(desk, at, pitch, loud * 0.5);
  else if (name === "bleat") play(BLEAT, 0.42, 0.35, pitch);
  else if (name === "fanfare") [5, 7, 8, 10].forEach((n, i) => marimba(desk, at + i * 0.09, step(n), (i === 3 ? 1.2 : 0.9) * loud, side));
  else if (name === "boop") {
    [[0, 240], [0.11, 196]].forEach(([wait, freq]) => marimba(desk, at + wait, freq * pitch, 1.1 * loud, side));
  } else if (name === "pop") {
    for (const [wait, from, to, big] of [[0, 320, 980, 0.34], [0.045, 700, 1700, 0.15]]) {
      let phase = 0;
      desk.put(at + wait, 0.12, side, 0.3, (t) => {
        phase += (from * (to / from) ** Math.min(1, t / 0.05) * pitch) / RATE;
        return Math.sin(TAU * phase) * Math.exp(-t / 0.022) * big * loud;
      });
    }
  } else if (name === "land") {
    let phase = 0;
    const dull = low();
    desk.put(at, 0.3, side, 0.25, (t) => {
      phase += ((62 + 95 * Math.exp(-t / 0.03)) * pitch) / RATE;
      return (Math.sin(TAU * phase) * Math.exp(-t / 0.075) * 0.5 + dull(noise(), 900) * Math.exp(-t / 0.02) * 0.5) * Math.min(1, t / 0.002) * loud;
    });
  } else if (name === "whoosh") {
    const a = band();
    desk.put(at, 0.42, side, 0.3, (t) => a(noise(), along([[0, 420], [0.2, 1900], [0.42, 520]], t) * pitch, 1.3) * Math.sin((t / 0.42) * Math.PI) ** 2 * 0.42 * loud);
  }
}

// ---------------------------------------------------------------------------
// The tune
// ---------------------------------------------------------------------------

const NOTES: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
/** "e4" is the e above middle C. */
const named = (name: string) => 440 * 2 ** ((NOTES[name[0]] + 12 * (Number(name[1]) + 1) - 69) / 12);

/** Every note with how many eighths it lasts: six to a bar, after two to start with. */
const LULLABY = (
  "e4 1 e4 1 | g4 3 e4 1 e4 2 | g4 4 e4 1 g4 1 | c5 2 b4 3 a4 1 | a4 2 g4 2 d4 1 e4 1 | f4 2 d4 2 d4 1 e4 1 | f4 4 d4 1 f4 1 | " +
  "b4 1 a4 1 g4 2 b4 2 | c5 4 c4 1 c4 1 | c5 4 a4 1 f4 1 | g4 4 e4 1 c4 1 | f4 2 g4 2 a4 2 | g4 4 c4 1 c4 1 | c5 4 a4 1 f4 1 | " +
  "g4 4 e4 1 c4 1 | f4 1 g4 1 f4 1 e4 1 d4 2 | c4 6"
).split(" | ").map((bar) => bar.split(" "));
const UNDER = ["", "c3 e4 g4", "c3 e4 g4", "a2 e4 a4", "c3 e4 g4", "g2 d4 f4", "g2 d4 f4", "g2 d4 f4", "c3 e4 g4", "f2 c4 a4", "c3 e4 g4", "f2 c4 f4", "c3 e4 g4", "f2 c4 a4", "c3 e4 g4", "g2 d4 f4", "c3 e4 g4"];

function lullaby(desk: Desk, from: number, to: number, bars?: number) {
  const eighth = bars ? (to - from) / bars / 6 : 0.325;
  // Round and round, the two notes before the first bar belong to the end of the last one.
  const early = bars ? eighth * 2 : 0;
  let at = from - early;
  LULLABY.slice(0, bars && bars + 1).forEach((bar, n) => {
    const start = at;
    for (let i = 0; i < bar.length; i += 2) {
      // Up an octave, where music boxes play, and never quite on time.
      if (at < to - early - 0.01) musicBox(desk, at + 0.008 * (bars ? Math.sin(n * 7 + i * 3) : noise()), named(bar[i]) * 2, i ? 0.86 : 1, 0.18);
      at += Number(bar[i + 1]) * eighth;
    }
    if (n) UNDER[n].split(" ").forEach((name, i) => start + i * 2 * eighth < to && musicBox(desk, start + i * 2 * eighth + 0.012, named(name) * 2, i ? 0.26 : 0.44, -0.3));
  });
}

/** The same tune while everyone is awake: four bars of eight. */
const BOUNCE = "e4 e4 g4 - e4 e4 g4 - | e4 g4 c5 b4 a4 - g4 - | d4 e4 f4 - d4 e4 f4 - | d4 f4 b4 a4 g4 b4 c5 -".split(" | ").map((bar) => bar.split(" "));
const BASS = ["c3 - g2 - c3 - g2 -", "c3 - e3 - f2 - g2 -", "g2 - d3 - g2 - d3 -", "g2 - b2 - c3 - c3 -"].map((bar) => bar.split(" "));

function bounce(desk: Desk, from: number, to: number) {
  const eighth = 60 / 126 / 2;
  for (let n = 0; ; n++) {
    // Long, short, long, short
    const at = from + n * eighth + (n % 2 ? eighth * 0.16 : 0);
    if (at >= to - 0.02) return;
    const bar = Math.floor(n / 8) % 4;
    const note = BOUNCE[bar][n % 8];
    const bass = BASS[bar][n % 8];
    if (note !== "-") marimba(desk, at, named(note) * 2, 0.36, 0.25);
    if (bass !== "-") marimba(desk, at, named(bass), 0.62, -0.15);
    // Two beads clicking together, between the beats.
    if (n % 2) desk.put(at, 0.05, -0.35, 0.3, (t) => Math.sin(TAU * 2750 * t) * Math.exp(-t / 0.007) * 0.055);
  }
}

/** The sound of a film that goes round: played three times, and the middle one has the first one's echo in it. */
export function mixLoop(seconds: number, heard: Heard[], music: Music[]): [Float32Array, Float32Array] {
  const times = [0, 1, 2].map((n) => n * seconds);
  const all = mix(
    seconds * 3,
    times.flatMap((late) => heard.map((h) => ({ ...h, at: h.at + late }))),
    times.flatMap((late) => music.map((m) => ({ ...m, from: m.from + late, to: m.to + late }))),
  );
  return all.map((side) => side.slice(Math.round(seconds * RATE), Math.round(seconds * 2 * RATE))) as [Float32Array, Float32Array];
}

/** The whole film's sound, left and right. */
export function mix(seconds: number, heard: Heard[], music: Music[]): [Float32Array, Float32Array] {
  const desk = new Desk(Math.ceil(seconds * RATE));
  const tune = new Desk(desk.length);
  for (const { kind, from, to, bars } of music) {
    if (kind === "lullaby") lullaby(tune, from, to, bars);
    else bounce(tune, from, to);
  }
  heard.forEach((h, i) => effect(desk, h, h.name === "say" ? 0 : ((i % 3) - 1) * 0.12));
  // The tune makes way for a voice.
  const dip = new Float32Array(desk.length).fill(1);
  for (const { at, name, voice } of heard) {
    if (name !== "say" || !voice) continue;
    const [start, end] = [Math.max(0, Math.round((at - 0.1) * RATE)), Math.min(dip.length, Math.round(at * RATE) + voice.length + RATE * 0.25)];
    for (let i = start; i < end; i++) dip[i] = Math.min(dip[i], 1 - 0.5 * Math.min(1, (i - start) / 3000, (end - i) / 9000));
  }
  const send = tune.room.map((v, i) => v * dip[i] + desk.room[i]);
  const rooms = [reverb(send, 0), reverb(send, 23)];
  const end = desk.length - 0.35 * RATE;
  return ([[desk.left, tune.left, rooms[0]], [desk.right, tune.right, rooms[1]]] as const).map(([own, under, room]) =>
    // Too loud bends over instead of breaking, and the last third of a second fades.
    own.map((v, i) => Math.tanh((v + under[i] * dip[i] + room[i] * 0.55) * 0.9) * clamp((desk.length - i) / (desk.length - end))),
  ) as [Float32Array, Float32Array];
}
