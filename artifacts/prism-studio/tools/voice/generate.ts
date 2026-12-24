// Records every scripted line and speech sound into public/voice/, checks each clip by listening to it, and
// writes public/voice/manifest.json. Safe to re-run: clips already made and checked are kept.
//
//   GOOGLE_API_KEY=… node tools/voice/generate.ts            all lines and sounds
//   … node tools/voice/generate.ts --limit 50               the first 50 missing, to try it out
//   … node tools/voice/generate.ts --only "Ten!"            one line again (also: --redo to remake checked clips)
//
// A clip only goes in the manifest once a listener heard exactly its words (or, for a sound, only that sound).
// Anything else is retried, then left out, and the app says that line with the device voice instead.

import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import { allLines, allSounds } from "./enumerate.ts";
import { gemini, geminiChecker } from "./gemini.ts";
import { NEAR_IS_FINE, SOUND_HINTS } from "./sounds.ts";
import type { ClipChecker, ClipSource, Pcm } from "./source.ts";
import { clipKey, sentencesOf, soundKey, type Speed } from "../../src/session/voicePieces.ts";

const ROOT = path.resolve(import.meta.dirname, "../..");
const OUT = path.join(ROOT, "public/voice");
const CHECKS = path.join(import.meta.dirname, "checks.json");
const MANIFEST = path.join(OUT, "manifest.json");
/**
 * The raw speech of every clip (about 650 MB), so a change of encoding never needs the voice again.
 * Kept outside the repo: set VOICE_RAW to keep it somewhere lasting.
 */
const RAW = process.env.VOICE_RAW ?? path.join(tmpdir(), "dotbit-voice-raw");

const source: ClipSource = gemini;
const checker: ClipChecker = geminiChecker;

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i < 0 ? undefined : process.argv[i + 1];
};
const LIMIT = Number(arg("--limit") ?? Infinity);
const ONLY = arg("--only");
const REDO = process.argv.includes("--redo");
const CONCURRENCY = Number(process.env.VOICE_CONCURRENCY ?? 6);
const TRIES = 3;

interface Check {
  file: string | null;
  ok: boolean;
  heard: string;
  tries: number;
}
type Checks = Record<string, Check>;

const checks: Checks = existsSync(CHECKS) ? JSON.parse(readFileSync(CHECKS, "utf8")) : {};
const saveChecks = () => writeFileSync(CHECKS, JSON.stringify(sortKeys(checks), null, 1) + "\n");
function sortKeys<T>(o: Record<string, T>): Record<string, T> {
  return Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
}

/** How clips are encoded. Part of every file name: a saved clip never changes, so a new encoding needs new names. */
const ENCODING = "mp3-24k-24kbps-r128";
const hash = (s: string) => createHash("sha1").update(s).digest("hex").slice(0, 12);
const fileFor = (key: string) => `${hash(`${source.id}\n${ENCODING}\n${key}`)}.mp3`;
/** The raw speech is the same whatever the encoding. */
const rawFor = (key: string) => hash(`${source.id}\n${key}`);

/** Trim the silence at both ends, even out loudness, and make a small mono MP3 that Safari and iOS play. */
function encode(pcm: Pcm, short: boolean): Buffer {
  const trim =
    "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04," +
    "areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse";
  const level = short ? "volume=0dB,alimiter=limit=0.8" : "loudnorm=I=-18:TP=-2:LRA=7";
  // 24 kbps: a listening check heard no difference from 32 kbps on s, f and th, and it keeps all clips near 36 MB.
  return execFileSync("ffmpeg", [
    "-v", "error", "-f", "s16le", "-ar", String(pcm.sampleRate), "-ac", "1", "-i", "-",
    "-af", `${trim},${level}`, "-ar", "24000", "-ac", "1", "-c:a", "libmp3lame", "-b:a", "24k", "-f", "mp3", "-",
  ], { input: pcm.data, maxBuffer: 64 * 1024 * 1024 });
}

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven",
  "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
/** Words only, for comparing what was asked with what was heard. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .map((w) => (/^\d+$/.test(w) && Number(w) <= 20 ? NUMBER_WORDS[Number(w)] : w))
    .join(" ")
    .replace(/\bmom\b/g, "mum");
}

/** Same number of words, so a second listen can only fix a misheard word, never a missing or added one. */
const sameLength = (a: string, b: string) => a.split(" ").length === b.split(" ").length;

/** A stretched word ("dooog") may be heard with its letters doubled; squeeze repeats before comparing. */
const squeeze = (s: string) => s.replace(/([a-z])\1+/g, "$1");

async function makeLine(text: string, speed: Speed): Promise<Check> {
  const key = clipKey(text, speed);
  const file = fileFor(key);
  let heard = "";
  for (let attempt = 1; attempt <= TRIES; attempt++) {
    try {
      const pcm = await source.speak(text, speed);
      const mp3 = encode(pcm, false);
      heard = await checker.transcribe(mp3);
      const want = normalize(text);
      const got = normalize(heard);
      let ok = got === want || (speed === "slow" && squeeze(got) === squeeze(want));
      // Short words in a line ("Bath! …") are sometimes misheard by the transcriber, not misspoken:
      // ask again, this time naming the words, and keep the clip only on a clear yes.
      if (!ok && sameLength(got, want) && (await checker.confirm(mp3, text))) {
        ok = true;
        heard = `confirmed (first heard: ${heard})`;
      }
      if (ok) {
        writeFileSync(path.join(OUT, file), mp3);
        keepRaw(key, pcm);
        return { file, ok: true, heard, tries: attempt };
      }
    } catch (e) {
      heard = `error: ${(e as Error).message.slice(0, 200)}`;
    }
  }
  return { file: null, ok: false, heard, tries: TRIES };
}

async function makeSound(sound: string): Promise<Check> {
  const hint = SOUND_HINTS[sound];
  if (!hint) return { file: null, ok: false, heard: "no hint for this sound", tries: 0 };
  const key = soundKey(sound);
  const file = fileFor(key);
  let heard = "";
  let near: Buffer | null = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const pcm = await source.sound(sound, hint, attempt);
      const mp3 = encode(pcm, !hint.long);
      const judged = await checker.judgeSound(mp3, sound, hint);
      heard = judged.heard;
      if (judged.verdict === "PURE") {
        writeFileSync(path.join(OUT, file), mp3);
        keepRaw(key, pcm);
        return { file, ok: true, heard, tries: attempt + 1 };
      }
      if (judged.verdict === "NEAR" && NEAR_IS_FINE.has(sound) && !near) {
        near = mp3;
        keepRaw(key, pcm);
      }
    } catch (e) {
      heard = `error: ${(e as Error).message.slice(0, 200)}`;
    }
  }
  if (near) {
    writeFileSync(path.join(OUT, file), near);
    return { file, ok: true, heard: `NEAR accepted: ${heard}`, tries: 5 };
  }
  return { file: null, ok: false, heard, tries: 5 };
}

function keepRaw(key: string, pcm: Pcm) {
  mkdirSync(RAW, { recursive: true });
  writeFileSync(path.join(RAW, `${rawFor(key)}.${pcm.sampleRate}.pcm`), pcm.data);
}

function readRaw(key: string): Pcm | null {
  const base = rawFor(key);
  const name = existsSync(RAW) ? readdirSync(RAW).find((n) => n.startsWith(`${base}.`)) : undefined;
  if (!name) return null;
  return { sampleRate: Number(name.split(".")[1]), data: readFileSync(path.join(RAW, name)) };
}

/** Re-encodes every checked clip from its raw speech: no new recordings, no new checks. */
function reencode(keys: string[]): number {
  let n = 0;
  for (const key of keys) {
    const c = checks[key];
    if (!c?.ok) continue;
    const pcm = readRaw(key);
    if (!pcm) continue;
    const sound = key.startsWith("sound|") ? SOUND_HINTS[key.slice(6)] : undefined;
    const file = fileFor(key);
    writeFileSync(path.join(OUT, file), encode(pcm, !!sound && !sound.long));
    checks[key] = { ...c, file };
    n++;
  }
  return n;
}

async function pool<T>(jobs: (() => Promise<T>)[], n: number) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, jobs.length) }, async () => {
    while (next < jobs.length) await jobs[next++]();
  }));
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const lines = allLines();
  const sounds = allSounds();
  const wanted = new Map<string, () => Promise<Check>>();
  for (const l of lines) wanted.set(clipKey(l.text, l.speed), () => makeLine(l.text, l.speed));
  for (const s of sounds) wanted.set(soundKey(s.sound), () => makeSound(s.sound));

  if (process.argv.includes("--reencode")) {
    console.log(`re-encoded ${reencode([...wanted.keys()])} clips from their raw speech`);
  }
  const todo = [...wanted.keys()].filter((key) => {
    if (ONLY) return key.endsWith(`|${ONLY}`);
    const c = checks[key];
    const kept = c?.ok && c.file === fileFor(key) && existsSync(path.join(OUT, c.file));
    return REDO || !kept;
  }).slice(0, LIMIT);

  console.log(`${wanted.size} clips wanted, ${todo.length} to make with ${source.id}, ${CONCURRENCY} at a time`);
  let done = 0;
  let failed = 0;
  const started = Date.now();
  await pool(todo.map((key) => async () => {
    const result = await wanted.get(key)!();
    checks[key] = result;
    done++;
    if (!result.ok) {
      failed++;
      console.log(`  ✗ ${key}  heard: ${result.heard}`);
    }
    if (done % 25 === 0 || done === todo.length) {
      const rate = done / ((Date.now() - started) / 60000);
      console.log(`${done}/${todo.length} (${failed} failed, ${rate.toFixed(1)}/min)`);
      saveChecks();
    }
  }), CONCURRENCY);
  saveChecks();

  // A line that never came out right ("Lock! You read it!" heard as "Look…") can still be played sentence by
  // sentence (planClips), so record its sentences on their own.
  const pieces = new Map<string, () => Promise<Check>>();
  for (const l of lines) {
    const key = clipKey(l.text, l.speed);
    if (checks[key]?.ok) continue;
    const sentences = sentencesOf(l.text);
    if (sentences.length < 2) continue;
    for (const sentence of sentences) {
      const k = clipKey(sentence, l.speed);
      if (!wanted.has(k) && !pieces.has(k)) pieces.set(k, () => makeLine(sentence, l.speed));
    }
  }
  for (const [k, make] of pieces) wanted.set(k, make);
  const pieceTodo = [...pieces.keys()].filter((key) => {
    const c = checks[key];
    return !(c?.ok && c.file === fileFor(key) && existsSync(path.join(OUT, c.file)));
  });
  if (pieceTodo.length) {
    console.log(`${pieceTodo.length} sentences to record for lines that failed as a whole`);
    await pool(pieceTodo.map((key) => async () => {
      const result = await pieces.get(key)!();
      checks[key] = result;
      if (!result.ok) console.log(`  ✗ ${key}  heard: ${result.heard}`);
    }), CONCURRENCY);
    saveChecks();
  }

  // Forget results for lines nothing says any more.
  for (const key of Object.keys(checks)) if (!wanted.has(key)) delete checks[key];
  saveChecks();

  // The manifest lists only checked clips that the current enumeration still wants.
  const clips: Record<string, string> = {};
  for (const key of [...wanted.keys()].sort()) {
    const c = checks[key];
    if (c?.ok && c.file && existsSync(path.join(OUT, c.file))) clips[key] = c.file;
  }
  writeFileSync(MANIFEST, JSON.stringify({ version: 1, source: source.id, clips }) + "\n");

  // Clips nothing points at any more (a line changed, or the voice did) are removed.
  const used = new Set(Object.values(clips));
  let removed = 0;
  for (const name of readdirSync(OUT)) {
    if (name.endsWith(".mp3") && !used.has(name)) {
      unlinkSync(path.join(OUT, name));
      removed++;
    }
  }
  const missing = [...wanted.keys()].filter((k) => !clips[k]);
  console.log(`manifest: ${Object.keys(clips).length}/${wanted.size} clips; ${missing.length} without a clip; removed ${removed} unused files`);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
