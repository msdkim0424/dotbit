// Listening to one answer, all on this device.
//
// The microphone is on only while the big microphone key is lit. What it picks up stays in this page's memory, is read
// once by a small speech model running here (ear.worker.ts), and is dropped. Nothing is saved and nothing is sent: once
// the model is loaded, all of this works with the internet off.

import { canListen, earSaved, saidYes } from "./ear";

/** Frames with sound in them, before anything counts as talking. */
const STARTS_AFTER_MS = 90;
/** Children stop to think in the middle. Waiting 1.5 s would cut off one answer in nine; 2.5 s, one in 23 (docs/TALK.md). */
const PAUSE_MS = 2500;
/** Reading starts this far into a pause, so the buddy can answer as soon as it is clear they have finished. */
const READ_AHEAD_MS = 900;
const GIVE_UP_MS = 7000;
const LONGEST_MS = 20_000;
/** No sound at all from the microphone, not even quiet, for this long: it isn't working. */
const SILENT_MIC_MS = 2500;

/** Off unless a grown-up turned it on, on this device. */
export const talkOn = () => canListen() && saidYes();

// ---------------------------------------------------------------------------
// The speech model
// ---------------------------------------------------------------------------

let ear: Worker | null = null;
let state: "none" | "loading" | "ready" | "failed" = "none";
const waiting = new Map<number, (said: string) => void>();
let asked = 0;

/** Starts the model, if it is saved on this device. Until it is ready nobody is asked to talk. */
export async function loadEar() {
  if (state !== "none") return;
  state = "loading";
  if (!(await earSaved())) {
    state = "none";
    return;
  }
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

/** Reads some of what the microphone handed over, `rate` samples a second. */
function read(frames: Float32Array[], rate: number): Promise<string> {
  if (!ear) return Promise.resolve("");
  const sound = new Float32Array(frames.reduce((n, f) => n + f.length, 0));
  let at = 0;
  for (const f of frames) {
    sound.set(f, at);
    at += f.length;
  }
  const id = ++asked;
  return new Promise((done) => {
    waiting.set(id, done);
    ear!.postMessage({ id, sound, rate }, [sound.buffer]);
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

interface Mic {
  stream: MediaStream;
  close: () => void;
}

/** Opens the microphone. null when it isn't allowed, there is none, or `done` came first. */
async function openMic(done?: AbortSignal): Promise<Mic | null> {
  // The buddy's voice asks iPhones and iPads for "playback" sound (voice.ts), and Safari refuses the microphone while
  // that stands. So it changes for as long as the microphone is open.
  const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
  const before = session?.type;
  const setType = (type?: string) => {
    try {
      if (session && type) session.type = type;
    } catch {
      // Older Safari: nothing to change.
    }
  };
  const close = (stream: MediaStream) => {
    for (const track of stream.getTracks()) track.stop();
    setType(before);
  };
  setType("play-and-record");
  const opening = navigator.mediaDevices
    .getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
    .catch(() => null);
  // The browser may still be asking when the child skips: then it is closed the moment it opens.
  const stream = await Promise.race([opening, new Promise<"skipped">((skip) => {
    if (done?.aborted) skip("skipped");
    done?.addEventListener("abort", () => skip("skipped"), { once: true });
  })]);
  if (stream === "skipped") {
    void opening.then((late) => (late ? close(late) : setType(before)));
    return null;
  }
  if (!stream) {
    setType(before);
    return null;
  }
  return { stream, close: () => close(stream) };
}

/**
 * Has the browser ask for the microphone, if it is going to ask. True when it is allowed. On the grown-up's page, and
 * as the night starts, because Safari asks again on every visit: better then than in the middle of a puzzle.
 */
export async function askForMic({ onlyIfAsking = false } = {}): Promise<boolean> {
  if (onlyIfAsking) {
    const now = await navigator.permissions?.query({ name: "microphone" as PermissionName }).then((p) => p.state, () => null);
    if (now !== "prompt") return now === "granted";
  }
  const mic = await openMic();
  mic?.close();
  return !!mic;
}

/**
 * Listens until the child has finished, then gives back what they said. "" is something said that couldn't be made
 * out, and null is nothing said (or no microphone). Aborting `done` means "that's all": what was said so far is read.
 */
export async function hearAnswer({ done, onOpen, onLevel, onQuiet }: {
  done: AbortSignal;
  /** The microphone is on now. Until then a child would be talking to nobody. */
  onOpen: () => void;
  /** How loud it is, 0 to 1, for the ring around the microphone. */
  onLevel: (level: number) => void;
  /** They stopped talking; the microphone is off again. */
  onQuiet: () => void;
}): Promise<string | null> {
  const mic = await openMic(done);
  if (!mic) return null;
  onOpen();
  const context = new AudioContext();
  const frames: Float32Array[] = [];
  let first = -1;
  let last = -1;
  // A little of what came just before and after, so no first or last sound is lost.
  const spare = Math.ceil(0.25 * (context.sampleRate / 1024));
  const readSoFar = () => read(frames.slice(Math.max(0, first - spare), last + spare), context.sampleRate);
  let ahead: { upTo: number; said: Promise<string> } | null = null;
  let listening = true;
  let watch: ReturnType<typeof setInterval> | undefined;
  try {
    await new Promise<void>((stop) => {
      if (done.aborted) return stop();
      done.addEventListener("abort", () => stop(), { once: true });
      // A microphone that hands nothing over, or a page not allowed to run one, must not hold up the night.
      let since = performance.now();
      watch = setInterval(() => performance.now() - since > SILENT_MIC_MS && stop(), 250);

      const frameMs = (1024 / context.sampleRate) * 1000;
      let floor = 0.004;
      let loud = 0;
      const onFrame = ({ data }: MessageEvent<Float32Array>) => {
        if (!listening) return;
        since = performance.now();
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
      void (async () => {
        const url = URL.createObjectURL(new Blob([TAP], { type: "text/javascript" }));
        await context.audioWorklet.addModule(url);
        URL.revokeObjectURL(url);
        await context.resume();
        const tap = new AudioWorkletNode(context, "tap");
        tap.port.onmessage = onFrame;
        const nowhere = new GainNode(context, { gain: 0 });
        context.createMediaStreamSource(mic.stream).connect(tap).connect(nowhere).connect(context.destination);
      })().catch(() => stop());
    });
  } finally {
    listening = false;
    clearInterval(watch);
    mic.close();
    onLevel(0);
    onQuiet();
  }
  void context.close();
  if (first < 0) return null;
  return (ahead as { upTo: number; said: Promise<string> } | null)?.upTo === last ? ahead!.said : readSoFar();
}
