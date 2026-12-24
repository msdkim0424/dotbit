// Where clips come from. Anything that can turn text into speech fits here: Gemini today, the owner's own model
// on their AWS server later. Only this build step talks to it; the app only ever plays the finished files.

import type { Speed } from "../../src/session/voicePieces.ts";

/** Raw mono 16-bit little-endian PCM. */
export interface Pcm {
  sampleRate: number;
  data: Buffer;
}

export interface ClipSource {
  /** Goes into every clip's file name, so changing the voice or the way it's asked makes new files. */
  id: string;
  /** Say a line the way the buddy says it. */
  speak(text: string, speed: Speed): Promise<Pcm>;
  /** One speech sound on its own, like "sss" or "sh". `hint` is a word that has it, e.g. "sun". */
  sound(sound: string, hint: SoundHint, attempt: number): Promise<Pcm>;
}

export interface SoundHint {
  /** A word that has the sound, and where: "the s at the start of sun". */
  example: string;
  /** How a phonics teacher writes it out: "sssss", "mmm", "b". */
  spelled: string;
  /** Long sounds can be held; short ones (b, t, k) are a quick puff. */
  long: boolean;
}

/** Checks a clip by listening to it. Also swappable; only the build uses it. */
export interface ClipChecker {
  /** What words does the clip say? */
  transcribe(mp3: Buffer): Promise<string>;
  /** A second listen when the transcript didn't match: does it say exactly this, every word clear? */
  confirm(mp3: Buffer, text: string): Promise<boolean>;
  /** Is this one pure speech sound? "PURE", "NEAR" (a tiny trailing vowel, allowed for b d g j), or "NOT". */
  judgeSound(mp3: Buffer, sound: string, hint: SoundHint): Promise<{ verdict: "PURE" | "NEAR" | "NOT"; heard: string }>;
}
