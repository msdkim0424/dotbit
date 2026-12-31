// Puts a finished recording into the app: copies the clips the buddy can say into public/voice/, lists them in
// src/session/clips.json (and clips.txt, the same list as the app gets it), and deletes files nothing plays any more. See
// README.md for how they are recorded.
//
//   node tools/voice/publish.ts DIR    DIR: what gpu/finish.py made, MP3s and made.json
//   node tools/voice/publish.ts        only tidies up, after lines changed
//
// Recording a few lines is enough: the clips already in the app stay, as long as they are in the same voice.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { packClips } from "../../src/session/voicePieces.ts";
import { allKeys, CLIPS, LIST, readClips } from "./enumerate.ts";

const from = process.argv[2];
const made = from ? (JSON.parse(readFileSync(path.join(from, "made.json"), "utf8")) as { voice: string; clips: Record<string, { file: string }> }) : null;
const old = readClips();
const source = made?.voice ?? old.source;
const have = { ...(old.source === source ? old.clips : {}), ...Object.fromEntries(Object.entries(made?.clips ?? {}).map(([key, c]) => [key, c.file])) };

mkdirSync(CLIPS, { recursive: true });
const clips: Record<string, string> = {};
const missing: string[] = [];
for (const key of allKeys()) {
  const file = have[key];
  if (file && from && existsSync(path.join(from, file))) copyFileSync(path.join(from, file), path.join(CLIPS, file));
  if (file && existsSync(path.join(CLIPS, file))) clips[key] = file;
  else missing.push(key);
}
// One clip to a line, so git shows which ones changed.
writeFileSync(LIST, `{"source":${JSON.stringify(source)},"clips":{\n${Object.entries(clips).map(([key, file]) => `${JSON.stringify(key)}:${JSON.stringify(file)}`).join(",\n")}\n}}\n`);
writeFileSync(LIST.replace(/json$/, "txt"), packClips(clips));

const used = new Set(Object.values(clips));
const unused = readdirSync(CLIPS).filter((name) => name.endsWith(".mp3") && !used.has(name));
for (const name of unused) unlinkSync(path.join(CLIPS, name));
console.log(`${Object.keys(clips).length} clips in ${source}; ${unused.length} unused files deleted; ${missing.length} still to record`);
for (const key of missing.slice(0, 20)) console.log(`  ${key}`);
