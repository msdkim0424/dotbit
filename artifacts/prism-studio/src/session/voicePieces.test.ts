import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { listItemsOf, planClips, sentencesOf } from "./voicePieces.ts";
import { ALL_SKILLS, makeItem, type Rng } from "./engine.ts";
import { AFTER_HELP, askLine, hintLine, line, PRAISE, togetherLine } from "./lines.ts";
import { allLines, allSounds, FINDINGS, math2Lines, RECORD_LATER } from "../../tools/voice/enumerate.ts";

const keys = (...k: string[]) => new Set(k);

test("a line plays whole when it can, else sentence by sentence, else not at all", () => {
  const has = keys("normal|Ten. How many?", "normal|Ten.", "normal|How many?");
  assert.deepEqual(planClips("Ten. How many?", "normal", (k) => has.has(k)), ["normal|Ten. How many?"]);
  const parts = keys("normal|Ten.", "normal|How many?");
  assert.deepEqual(planClips("Ten. How many?", "normal", (k) => parts.has(k)), ["normal|Ten.", "normal|How many?"]);
  assert.equal(planClips("Ten. How many?", "normal", (k) => k === "normal|Ten."), null);
  assert.equal(planClips("Ten.", "slow", (k) => parts.has(k)), null);
});

test("a list of options splits into its words", () => {
  assert.deepEqual(sentencesOf("Which one starts like dog? dig, sun, or cat?"), ["Which one starts like dog?", "dig, sun, or cat?"]);
  assert.deepEqual(listItemsOf("dig, sun, or cat?"), ["dig", "sun", "or cat?"]);
  assert.deepEqual(listItemsOf("yo-yo, sun, or x-ray?"), ["yo-yo", "sun", "or x-ray?"]);
  assert.deepEqual(listItemsOf("dog, dig."), ["dog", "dig"]);
  assert.equal(listItemsOf("I think one got counted twice."), null);
  assert.equal(listItemsOf("Ooh, close. Have another look."), null);
  assert.equal(listItemsOf("Hi Mina, ready to play?"), null);
});

test("the enumerator knows every finding the engine has", () => {
  const src = readFileSync(path.join(import.meta.dirname, "engine.ts"), "utf8");
  const union = /export type Finding =([\s\S]*?);/.exec(src)![1];
  const inEngine = [...union.matchAll(/"([a-z-]+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual([...FINDINGS].sort(), inEngine);
});

function seeded(seed: number): Rng {
  let s = seed >>> 0;
  return () => ((s = (s * 22695477 + 1) >>> 0) / 4294967296);
}

test("every line a night can say without the child's name has a recording planned", () => {
  const planned = new Set(allLines().map((l) => `${l.speed}|${l.text}`));
  const has = (k: string) => planned.has(k);
  const rng = seeded(99);
  const missing = new Set<string>();
  // Different random items from the enumerator's own, so a gap in its sampling shows up here.
  for (let i = 0; i < 3000; i++) {
    const skill = ALL_SKILLS[Math.floor(rng() * ALL_SKILLS.length)];
    const item = makeItem(skill, 1 + Math.floor(rng() * 3), [], rng);
    // Reading skills waiting for their first recording: sentences and stories have too many combinations for the
    // enumerator's sampling to promise every one. Drop this with RECORD_LATER once generate.ts has run.
    if (RECORD_LATER.includes(skill)) continue;
    for (const text of [askLine(item), togetherLine(item), ...FINDINGS.map((f) => hintLine(f, item))]) {
      if (!planClips(text, "normal", has)) missing.add(text);
    }
    if (item.kind === "read") {
      const said = `${item.word.text[0].toUpperCase()}${item.word.text.slice(1)}! ${AFTER_HELP[0]}`;
      if (!planClips(said, "normal", has)) missing.add(said);
    }
    if (item.kind === "match") {
      const shown = `${item.word.text}, ${item.options.find((o) => o.text !== item.word.text)!.text}.`;
      if (!planClips(shown, "slow", has)) missing.add(shown);
    }
  }
  for (const text of [...Object.values(PRAISE).flat(), ...AFTER_HELP, line.comeback, line.sameAgain, line.showMe, line.letGo]) {
    if (!planClips(text!, "normal", has)) missing.add(text!);
  }
  assert.deepEqual([...missing], []);
  // Lines with the child's name are left to the device voice on purpose.
  assert.equal(planClips(line.hello("Mina"), "normal", has), null);
});

test("the shipped clip list points at files that exist, and covers nearly every planned line", (t) => {
  const dir = path.join(import.meta.dirname, "../../public/voice");
  const file = path.join(dir, "manifest.json");
  if (!existsSync(file)) return t.skip("no recordings yet: run tools/voice/generate.ts");
  const { clips } = JSON.parse(readFileSync(file, "utf8")) as { clips: Record<string, string> };
  for (const [key, name] of Object.entries(clips)) assert.ok(existsSync(path.join(dir, name)), `${key} → ${name} is missing`);
  // A line counts as covered when it can be played, whole or sentence by sentence.
  // Skills added since the last recording use the device voice until generate.ts runs again: the reading
  // skills in RECORD_LATER, and the grade 1-2 math lines. Drop both once clips are recorded.
  const fresh = math2Lines();
  const lines = allLines(RECORD_LATER).filter((l) => !fresh.has(`${l.speed}|${l.text}`) || planClips(l.text, l.speed, (k) => k in clips));
  const playable = lines.filter((l) => planClips(l.text, l.speed, (k) => k in clips)).length;
  const covered = playable / lines.length;
  assert.ok(covered >= 0.97, `only ${(covered * 100).toFixed(1)}% of planned lines can be played from clips`);
  const recorded = allSounds(RECORD_LATER);
  const sounds = recorded.filter((s) => `sound|${s.sound}` in clips).length;
  assert.ok(sounds >= recorded.length - 2, `only ${sounds} of ${recorded.length} speech sounds are recorded`);
});
