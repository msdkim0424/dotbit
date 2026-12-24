// The buddy's voice. Nothing here listens: no microphone, and nothing about the child leaves the device.
//
// Most lines are recorded ahead of time (tools/voice/generate.ts) and ship as files in public/voice/, listed in
// public/voice/manifest.json. A line plays from its clips when every piece of it has one (voicePieces.ts);
// anything else, such as a line with the child's name, is read by the device's own voice. One line is never
// said in two voices. The clips are made at build time; nothing the child does is ever sent anywhere to be spoken.
//
// Single letter sounds ("sss", "mmm") are only ever played from a recording. Device voices read them as letter
// names or add an extra "uh", and that would teach the wrong thing. Without a recording, each sound is a note.
//
// One line at a time: a new line always cuts off the one before it, and the cut-off line's promise resolves false.

import { playTapSound, setSfxMuted, unlockSfx } from "../lib/sfx";
import { planClips, soundKey, speedOf } from "./voicePieces";
import { askLine, togetherLine } from "./lines";
import type { Item } from "./engine";

const MUTE_KEY = "dotbit:muted";

const hasSpeech = () => typeof window !== "undefined" && "speechSynthesis" in window;

let muted = readMuted();
let turn = 0;
/** Set once the device has shown it really speaks (an utterance started). */
let speechWorks: boolean | null = null;
setSfxMuted(muted);

function readMuted(): boolean {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export const isMuted = () => muted;

/** Sound off silences the voice and every sound effect, and is remembered on this device. */
export const setMuted = (value: boolean) => {
  muted = value;
  setSfxMuted(value);
  try {
    localStorage.setItem(MUTE_KEY, value ? "1" : "0");
  } catch {
    // Private browsing: it still holds for tonight.
  }
  if (value) hush();
};

export function hush() {
  turn++;
  stopClip();
  if (hasSpeech()) window.speechSynthesis.cancel();
}

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
export const pause = wait;

// ---------------------------------------------------------------------------
// Picking a voice
// ---------------------------------------------------------------------------

/** macOS and iOS novelty voices, and the robotic "Eloquence" set. Never for a child's buddy. */
const NOVELTY =
  /\b(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Deranged|Good News|Hysterical|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Grandma|Grandpa|Eddy|Flo|Reed|Rocko|Sandy|Shelley|Fred|Junior|Ralph|Kathy)\b/i;
/** Warm, clear voices that ship on common devices, best first. */
const LIKED = ["Ava", "Samantha", "Allison", "Susan", "Zoe", "Evan", "Nicky", "Joelle", "Google US English", "Aria", "Jenny", "Libby", "Sonia", "Karen", "Moira", "Tessa", "Serena", "Daniel"];

let voices: SpeechSynthesisVoice[] = [];
let chosen: SpeechSynthesisVoice | undefined;

function score(v: SpeechSynthesisVoice): number {
  if (NOVELTY.test(v.name)) return -100;
  let s = 0;
  if (v.lang === "en-US" || v.lang === "en_US") s += 30;
  else if (/^en[-_](GB|AU|CA|IE|NZ)/i.test(v.lang)) s += 20;
  else s += 5;
  if (/premium|enhanced|neural|natural/i.test(v.name)) s += 25;
  const liked = LIKED.findIndex((n) => v.name.includes(n));
  if (liked >= 0) s += 20 - liked * 0.5;
  // Network voices can fail offline and lag; a voice on the device starts at once.
  if (v.localService) s += 6;
  return s;
}

function refreshVoices() {
  if (!hasSpeech()) return;
  voices = window.speechSynthesis.getVoices().filter((v) => /^en([-_]|$)/i.test(v.lang));
  chosen = [...voices].sort((a, b) => score(b) - score(a))[0];
}

if (hasSpeech()) {
  refreshVoices();
  // Voices often arrive after the page loads (Chrome, and Safari on a cold start).
  window.speechSynthesis.addEventListener?.("voiceschanged", refreshVoices);
}

/** The voice the buddy uses, for a settings screen or a test. */
export function currentVoice(): SpeechSynthesisVoice | undefined {
  if (!chosen) refreshVoices();
  return chosen;
}

// ---------------------------------------------------------------------------
// Unlocking audio
// ---------------------------------------------------------------------------

/**
 * Call inside the tap that starts a session. iOS only lets a page speak or play sound after a gesture,
 * and only if the first utterance is queued from inside that gesture.
 */
export function unlockAudio() {
  unlockSfx();
  unlockClips();
  if (!hasSpeech()) return;
  try {
    refreshVoices();
    const u = new SpeechSynthesisUtterance(" ");
    u.volume = 0;
    window.speechSynthesis.speak(u);
  } catch {
    // Speech isn't available; the buddy's words are always on screen too.
  }
}

// ---------------------------------------------------------------------------
// Speaking
// ---------------------------------------------------------------------------

/** Rough reading time, for when the device never says it has finished. */
const speakingTime = (text: string, rate: number) => 500 + (text.length * 75) / rate;

/** Says a line and resolves when it is done. A newer line cuts off an older one; then this resolves false. */
export async function say(text: string, { rate = 0.92 }: { rate?: number } = {}): Promise<boolean> {
  const wasSpeaking = hasSpeech() && (window.speechSynthesis.speaking || window.speechSynthesis.pending);
  hush();
  const mine = turn;
  if (!muted && !document.hidden && clipsOn) {
    const played = await sayFromClips(text, speedOf(rate), mine);
    if (played !== "none") return played === "done" && mine === turn;
  }
  if (mine !== turn) return false;
  // No sound, or a device that has shown it can't speak: give the child time to read the words instead.
  if (muted || !hasSpeech() || speechWorks === false || document.hidden) {
    await wait(Math.min(1400, speakingTime(text, rate) / 2.5));
    return mine === turn;
  }
  // Chrome and Safari can drop an utterance queued in the same tick as cancel().
  if (wasSpeaking) await wait(60);
  if (mine !== turn) return false;
  const synth = window.speechSynthesis;
  // Chrome sometimes leaves the queue paused after the tab was hidden.
  if (synth.paused) synth.resume();

  await new Promise<void>((done) => {
    let started = false;
    let finished = false;
    const end = () => {
      if (finished) return;
      finished = true;
      clearTimeout(noStart);
      clearTimeout(cap);
      clearInterval(watch);
      done();
    };
    const u = new SpeechSynthesisUtterance(text);
    const voice = currentVoice();
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? "en-US";
    u.rate = rate;
    u.pitch = 1.1;
    u.onstart = () => {
      started = true;
      speechWorks = true;
    };
    u.onend = end;
    u.onerror = end;
    synth.speak(u);
    // Locked audio on iOS, or a broken engine: nothing starts. Fall back to reading time instead of a long silence.
    const noStart = setTimeout(() => {
      if (started || finished) return;
      if (speechWorks !== true) speechWorks = false;
      synth.cancel();
      setTimeout(end, Math.min(1400, speakingTime(text, rate) / 2.5));
    }, 2500);
    // Some engines never fire onend.
    const cap = setTimeout(end, speakingTime(text, rate) * 1.6 + 2500);
    // A newer line, or hush(), ends this one at once.
    const watch = setInterval(() => {
      if (mine !== turn) end();
    }, 100);
  });
  return mine === turn;
}

/** Lets the device try speaking again, for example after the grown-up turns the sound back on. */
export function retrySpeech() {
  if (speechWorks === false) speechWorks = null;
}

/** One sound of a word: the recording if there is one, otherwise a rising note. */
export async function saySound(sound: string, index: number): Promise<void> {
  if (!muted) {
    // Sounds are only played while nothing else is said (the buddy showing how), so this cuts nothing off;
    // a new line still cuts the sound off, as any line does.
    const mine = turn;
    await manifestReady(400);
    const file = clipsOn ? clips[soundKey(sound)] : undefined;
    if (file && (await playFiles([file], mine, 0)) === "done") {
      await wait(180);
      return;
    }
    if (mine !== turn) return;
    playTapSound(index);
  }
  await wait(620);
}

// ---------------------------------------------------------------------------
// Recorded clips
// ---------------------------------------------------------------------------

const BASE = `${import.meta.env.BASE_URL}voice/`;

/**
 * Clips are on, except in automated browsers (navigator.webdriver), where the test suite replaces the device
 * voice with a fast fake and reads what was said. localStorage "dotbit:voice" = "clips" or "device" forces it.
 */
const clipsOn = (() => {
  try {
    const forced = typeof localStorage !== "undefined" ? localStorage.getItem("dotbit:voice") : null;
    if (forced === "clips") return true;
    if (forced === "device") return false;
  } catch {
    // Private browsing: fall through.
  }
  return !(typeof navigator !== "undefined" && navigator.webdriver);
})();
let clips: Record<string, string> = {};
let manifestLoaded = false;
const manifestPromise: Promise<void> =
  typeof window === "undefined" || typeof fetch === "undefined"
    ? Promise.resolve()
    : fetch(`${BASE}manifest.json`)
        .then((r) => (r.ok ? r.json() : null))
        .then((m: { clips?: Record<string, string> } | null) => {
          clips = m?.clips ?? {};
        })
        .catch(() => {})
        .finally(() => {
          manifestLoaded = true;
          warmCommon();
        });

/** Waits for the clip list, but not long: a slow first load falls back to the device voice. */
function manifestReady(ms: number): Promise<void> {
  if (manifestLoaded) return Promise.resolve();
  return Promise.race([manifestPromise, wait(ms)]);
}

let ctx: AudioContext | null = null;
let current: AudioBufferSourceNode | null = null;
/** Decoded clips, newest last; the oldest are dropped past MAX_BUFFERS so memory stays small on an old iPad. */
const buffers = new Map<string, Promise<AudioBuffer | null>>();
const MAX_BUFFERS = 160;

function audioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (ctx) return ctx;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
  } catch {
    return null;
  }
  return ctx;
}

/** Inside a tap: iOS only lets audio start after a gesture, and a context made outside one stays suspended. */
function unlockClips() {
  // iPhone and iPad mute Web Audio when the side switch is on silent, though the device voice still speaks.
  // Asking for "playback" (Safari 17+) keeps the recorded voice audible in the same way.
  try {
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (session && session.type !== "playback") session.type = "playback";
  } catch {
    // Older Safari: nothing to do.
  }
  const c = audioContext();
  if (!c) return;
  try {
    if (c.state !== "running") void c.resume().catch(() => {});
    const src = c.createBufferSource();
    src.buffer = c.createBuffer(1, 1, 22050);
    src.connect(c.destination);
    src.start(0);
  } catch {
    // Nothing to unlock.
  }
  warmCommon();
}

function stopClip() {
  const playing = current;
  current = null;
  try {
    playing?.stop();
  } catch {
    // Already stopped.
  }
}

/** Fetches and decodes one clip once; later calls share the same promise. */
function load(file: string): Promise<AudioBuffer | null> {
  const known = buffers.get(file);
  if (known) {
    buffers.delete(file);
    buffers.set(file, known);
    return known;
  }
  const c = audioContext();
  if (!c) return Promise.resolve(null);
  const p = fetch(BASE + file)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
    .then(
      (bytes) =>
        // The callback form also works on older Safari, where decodeAudioData returns nothing.
        new Promise<AudioBuffer>((ok, fail) => {
          const back = c.decodeAudioData(bytes, ok, fail);
          (back as Promise<AudioBuffer> | undefined)?.catch?.(() => {});
        }),
    )
    .catch(() => {
      buffers.delete(file);
      return null;
    });
  buffers.set(file, p);
  while (buffers.size > MAX_BUFFERS) buffers.delete(buffers.keys().next().value!);
  return p;
}

/** How long to wait for a clip before giving up on it and using the device voice. */
const LOAD_MS = 2500;

type Played = "done" | "cut" | "none";

/** Plays clips one after another. "none" means nothing started, so the caller can still use the device voice. */
async function playFiles(files: string[], mine: number, gapMs: number): Promise<Played> {
  const c = audioContext();
  if (!c) return "none";
  if (c.state !== "running") {
    await c.resume().catch(() => {});
    // Still locked (no tap yet on iOS): let the device voice try instead.
    if ((c.state as AudioContextState) !== "running") return "none";
  }
  // Every piece first, so a line never stops halfway because one piece is slow to arrive.
  const loaded = await Promise.race([Promise.all(files.map(load)), wait(LOAD_MS).then(() => null)]);
  if (mine !== turn) return "cut";
  if (!loaded || loaded.some((b) => !b)) return "none";
  for (let i = 0; i < loaded.length; i++) {
    if (mine !== turn) return "cut";
    if (i > 0 && gapMs) await wait(gapMs);
    if (mine !== turn) return "cut";
    const src = c.createBufferSource();
    src.buffer = loaded[i];
    src.connect(c.destination);
    current = src;
    await new Promise<void>((done) => {
      const watch = setInterval(() => {
        if (mine !== turn) finish();
      }, 100);
      const cap = setTimeout(finish, loaded[i]!.duration * 1000 + 1500);
      function finish() {
        clearInterval(watch);
        clearTimeout(cap);
        done();
      }
      src.onended = finish;
      src.start();
    });
    if (current === src) current = null;
  }
  return mine === turn ? "done" : "cut";
}

async function sayFromClips(text: string, speed: ReturnType<typeof speedOf>, mine: number): Promise<Played> {
  await manifestReady(400);
  const plan = planClips(text, speed, (key) => key in clips);
  if (!plan) {
    stats.device++;
    if (stats.misses.length < 200 && !stats.misses.includes(text)) stats.misses.push(text);
    return "none";
  }
  // A list of options gets a little more room between them than sentences do.
  const gap = plan.length > 2 ? 220 : 150;
  const played = await playFiles(plan.map((key) => clips[key]), mine, gap);
  if (played === "none") stats.failed++;
  else stats.clips++;
  return played;
}

/** What the voice has done this visit, for testing on a device: open the console and read window.__dotbitVoice. */
const stats = { clips: 0, device: 0, failed: 0, misses: [] as string[] };
if (typeof window !== "undefined") (window as unknown as { __dotbitVoice: typeof stats }).__dotbitVoice = stats;

function warm(texts: string[]) {
  // Nothing to fetch ahead when clips are off, or when offline (only saved clips can play then).
  if (!clipsOn || (typeof navigator !== "undefined" && navigator.onLine === false)) return;
  for (const text of texts) {
    for (const speed of ["normal", "slow"] as const) {
      const plan = planClips(text, speed, (key) => key in clips);
      if (plan) for (const key of plan) void load(clips[key]);
    }
  }
}

/** The lines heard every night, fetched once the clip list arrives. */
function warmCommon() {
  // Only once there is a context: making one before the first tap only earns a browser warning.
  if (!ctx || !manifestLoaded) return;
  warm(["You got it!", "Your turn!", "Have another go.", "Let's try one more like that."]);
}

/** Fetches an item's question and its "let's do it together" line before they're needed. */
export function preloadItem(item: Item) {
  void manifestReady(2000).then(() => {
    if (!ctx) return;
    const texts = [askLine(item), togetherLine(item)];
    if ("word" in item) texts.push(item.word.text);
    warm(texts);
  });
}
