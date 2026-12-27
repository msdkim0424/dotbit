// Listening to one answer, all on this device.
//
// The microphone is on only while the big microphone key is lit. What it picks up stays in this page's memory, is read
// once by a small speech model running here (ear.worker.ts), and is dropped. Nothing is saved and nothing is sent: once
// the model is loaded, all of this works with the internet off.

const TALK_KEY = "dotbit:talk";

/** Frames with sound in them, before anything counts as talking. */
const STARTS_AFTER_MS = 90;
/** Children stop to think in the middle. Waiting 1.5 s would cut off one answer in nine; 2.5 s, one in 23 (docs/TALK.md). */
const PAUSE_MS = 2500;
/** Reading starts this far into a pause, so the buddy can answer as soon as it is clear they have finished. */
const READ_AHEAD_MS = 900;
const GIVE_UP_MS = 7000;
const LONGEST_MS = 20_000;
/** What the speech model takes. */
const RATE = 16_000;

/** Off unless a grown-up turned it on. */
export function talkOn(): boolean {
  try {
    return localStorage.getItem(TALK_KEY) === "1" && !!navigator.mediaDevices?.getUserMedia && typeof AudioWorkletNode === "function";
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// The speech model
// ---------------------------------------------------------------------------

let ear: Worker | null = null;
let state: "none" | "loading" | "ready" | "failed" = "none";
const waiting = new Map<number, (said: string) => void>();
let asked = 0;

/** Starts loading the model. Until it is ready nobody is asked to talk, so a slow connection is never felt. */
export function loadEar() {
  if (ear || state === "failed") return;
  state = "loading";
  ear = new Worker(new URL("./ear.worker.ts", import.meta.url), { type: "module" });
  ear.onmessage = ({ data }: MessageEvent<{ ready?: boolean; id?: number; said?: string }>) => {
    if (data.ready !== undefined) state = data.ready ? "ready" : "failed";
    if (data.id !== undefined) {
      waiting.get(data.id)?.(data.said ?? "");
      waiting.delete(data.id);
    }
  };
  ear.onerror = () => {
    state = "failed";
    for (const done of waiting.values()) done("");
    waiting.clear();
  };
}
export const earReady = () => state === "ready";

function read(sound: Float32Array): Promise<string> {
  if (!ear) return Promise.resolve("");
  const id = ++asked;
  return new Promise((done) => {
    waiting.set(id, done);
    ear!.postMessage({ id, sound }, [sound.buffer]);
  });
}

// ---------------------------------------------------------------------------
// The microphone
// ---------------------------------------------------------------------------

/** Hands over what the microphone hears, 1024 samples at a time. */
const TAP = `registerProcessor("tap", class extends AudioWorkletProcessor {
  constructor() { super(); this.held = new Float32Array(1024); this.n = 0; }
  process([input]) {
    for (const x of input[0] ?? []) {
      this.held[this.n++] = x;
      if (this.n === 1024) { this.port.postMessage(this.held.slice()); this.n = 0; }
    }
    return true;
  }
});`;

const loudness = (frame: Float32Array) => Math.sqrt(frame.reduce((sum, x) => sum + x * x, 0) / frame.length);

/** One piece of sound at the rate the model wants. */
async function atModelRate(frames: Float32Array[], rate: number): Promise<Float32Array> {
  const length = frames.reduce((n, f) => n + f.length, 0);
  const offline = new OfflineAudioContext(1, Math.ceil((length / rate) * RATE), RATE);
  const whole = offline.createBuffer(1, length, rate);
  let at = 0;
  for (const f of frames) {
    whole.copyToChannel(f as Float32Array<ArrayBuffer>, 0, at);
    at += f.length;
  }
  const source = offline.createBufferSource();
  source.buffer = whole;
  source.connect(offline.destination);
  source.start();
  return (await offline.startRendering()).getChannelData(0);
}

/**
 * Listens until the child has finished, then gives back what they said. "" is something said that couldn't be made
 * out, and null is nothing said (or no microphone). Aborting `done` means "that's all": what was said so far is read.
 */
export async function hearAnswer({ done, onLevel, onQuiet }: {
  done: AbortSignal;
  /** How loud it is, 0 to 1, for the ring around the microphone. */
  onLevel: (level: number) => void;
  /** They stopped talking; the microphone is off again. */
  onQuiet: () => void;
}): Promise<string | null> {
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch {
    return null;
  }
  const context = new AudioContext();
  const frames: Float32Array[] = [];
  let first = -1;
  let last = -1;
  // A little of what came just before and after, so no first or last sound is lost.
  const spare = Math.ceil(0.25 * (context.sampleRate / 1024));
  const readSoFar = async () => read(await atModelRate(frames.slice(Math.max(0, first - spare), last + spare), context.sampleRate));
  let ahead: { upTo: number; said: Promise<string> } | null = null;
  try {
    const url = URL.createObjectURL(new Blob([TAP], { type: "text/javascript" }));
    await context.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    await context.resume();
    const tap = new AudioWorkletNode(context, "tap");
    const nowhere = new GainNode(context, { gain: 0 });
    context.createMediaStreamSource(stream).connect(tap).connect(nowhere).connect(context.destination);

    const frameMs = (1024 / context.sampleRate) * 1000;
    let floor = 0.004;
    let loud = 0;
    await new Promise<void>((stop) => {
      if (done.aborted) return stop();
      done.addEventListener("abort", () => stop(), { once: true });
      tap.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
        frames.push(data);
        const level = loudness(data);
        // The room's own noise: follows quiet at once and loudness slowly.
        floor = level < floor ? floor * 0.7 + level * 0.3 : floor * 1.004;
        const talking = level > Math.max(0.009, floor * 3);
        onLevel(Math.min(1, level * 7));
        loud = talking ? loud + frameMs : 0;
        const at = frames.length;
        if (talking && (first >= 0 || loud >= STARTS_AFTER_MS)) {
          if (first < 0) first = at - Math.ceil(loud / frameMs);
          last = at;
        }
        const ms = at * frameMs;
        const silent = (at - last) * frameMs;
        if (first >= 0 && silent > READ_AHEAD_MS && ahead?.upTo !== last) ahead = { upTo: last, said: readSoFar() };
        if (first < 0 ? ms > GIVE_UP_MS : silent > PAUSE_MS || ms > LONGEST_MS) stop();
      };
    });
    tap.port.onmessage = null;
  } finally {
    for (const track of stream.getTracks()) track.stop();
    onLevel(0);
    onQuiet();
  }
  void context.close();
  if (first < 0) return null;
  return (ahead as { upTo: number; said: Promise<string> } | null)?.upTo === last ? ahead!.said : readSoFar();
}
