// The buddy's voice. Nothing here listens: no microphone, and nothing about the child leaves the device.
//
// Lines are read by the device's own voice. A recorded clip wins when there is one: put
// public/voice/<name>.mp3 in place and list its name in RECORDED.
//
// Single letter sounds ("sss", "mmm") are only ever played from a recording. Device voices read them as letter
// names or add an extra "uh", and that would teach the wrong thing. Until they're recorded, each sound is a note.
//
// One line at a time: a new line always cuts off the one before it, and the cut-off line's promise resolves false.

import { playTapSound, setSfxMuted, unlockSfx } from "../lib/sfx";

const RECORDED = new Set<string>([]);
const MUTE_KEY = "dotbit:muted";

const hasSpeech = () => typeof window !== "undefined" && "speechSynthesis" in window;

let muted = readMuted();
let turn = 0;
let audio: HTMLAudioElement | null = null;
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
  audio?.pause();
  audio = null;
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

async function playClip(name: string): Promise<void> {
  const clip = new Audio(`${import.meta.env.BASE_URL}voice/${name}.mp3`);
  audio = clip;
  await new Promise<void>((done) => {
    clip.onended = clip.onerror = clip.onpause = () => done();
    clip.play().catch(() => done());
  });
}

/** Says a line and resolves when it is done. A newer line cuts off an older one; then this resolves false. */
export async function say(text: string, { rate = 0.92 }: { rate?: number } = {}): Promise<boolean> {
  const wasSpeaking = hasSpeech() && (window.speechSynthesis.speaking || window.speechSynthesis.pending);
  hush();
  const mine = turn;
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
  if (RECORDED.has(`sound-${sound}`) && !muted) {
    await playClip(`sound-${sound}`);
    await wait(180);
    return;
  }
  if (!muted) playTapSound(index);
  await wait(620);
}
