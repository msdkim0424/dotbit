// The buddy's voice. Nothing here listens: no microphone, and nothing about the child leaves the device.
//
// Lines are read by the device's own voice. A recorded clip wins when there is one: put
// public/voice/<name>.mp3 in place and list its name in RECORDED.
//
// Single letter sounds ("sss", "mmm") are only ever played from a recording. Device voices read them as letter
// names or add an extra "uh", and that would teach the wrong thing. Until they're recorded, each sound is a note.

import { playTapSound } from "../lib/sfx";

const RECORDED = new Set<string>([]);

let muted = false;
let turn = 0;
let audio: HTMLAudioElement | null = null;

export const setMuted = (value: boolean) => {
  muted = value;
  if (value) hush();
};

export function hush() {
  turn++;
  audio?.pause();
  audio = null;
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
export const pause = wait;

function bestVoice(): SpeechSynthesisVoice | undefined {
  const english = window.speechSynthesis.getVoices().filter((v) => v.lang.startsWith("en"));
  for (const name of ["Ava", "Samantha", "Google US English", "Aria", "Jenny"]) {
    const match = english.find((v) => v.name.includes(name));
    if (match) return match;
  }
  return english.find((v) => v.lang === "en-US") ?? english[0];
}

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
  hush();
  const mine = turn;
  if (muted || !("speechSynthesis" in window)) {
    await wait(Math.min(900, speakingTime(text, rate) / 3));
    return mine === turn;
  }
  await Promise.race([
    new Promise<void>((done) => {
      const u = new SpeechSynthesisUtterance(text);
      const voice = bestVoice();
      if (voice) u.voice = voice;
      u.lang = "en-US";
      u.rate = rate;
      u.pitch = 1.15;
      u.onend = u.onerror = () => done();
      window.speechSynthesis.speak(u);
    }),
    wait(speakingTime(text, rate) * 1.6 + 1200),
  ]);
  return mine === turn;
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
