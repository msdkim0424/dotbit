import assert from "node:assert/strict";
import { test } from "node:test";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { listItemsOf, packClips, planClips, sentencesOf, unpackClips } from "./voicePieces.ts";
import { ALL_SKILLS, makeItem, type Rng } from "./engine.ts";
import { AFTER_HELP, askLine, hintLine, line, PRAISE, read2ShowingLines, togetherLine } from "./lines.ts";
import { allKeys, CLIPS, FINDINGS, readClips } from "../../tools/voice/enumerate.ts";

/** Everything that is recorded, by its name in clips.json. */
const planned = new Set(allKeys());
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

test("the app's list has every clip, and nothing else", () => {
  const { clips } = readClips();
  const list = readFileSync(path.join(import.meta.dirname, "clips.txt"), "utf8");
  assert.ok(list === packClips(clips), "clips.txt is old: node tools/voice/publish.ts");
  const fileOf = unpackClips(list);
  for (const [key, file] of Object.entries(clips)) assert.equal(fileOf(key), file, key);
  for (const key of ["normal|Hi Mina!", "slow|How many?", "normal|", "", "sound|how"]) assert.equal(fileOf(key), undefined, key);
});

function seeded(seed: number): Rng {
  let s = seed >>> 0;
  return () => ((s = (s * 22695477 + 1) >>> 0) / 4294967296);
}

test("every line a night can say without the child's name has a recording planned", () => {
  const has = (k: string) => planned.has(k);
  const rng = seeded(99);
  const missing = new Set<string>();
  // Different random items from the enumerator's own, so a gap in its sampling shows up here.
  for (let i = 0; i < 20_000; i++) {
    const skill = ALL_SKILLS[Math.floor(rng() * ALL_SKILLS.length)];
    const item = makeItem(skill, 1 + Math.floor(rng() * 3), [], rng);
    for (const text of [askLine(item), togetherLine(item), ...FINDINGS.map((f) => hintLine(f, item))]) {
      if (!planClips(text, "normal", has)) missing.add(text);
    }
    for (const text of read2ShowingLines(item)) if (!planClips(text, item.kind === "rhyme" ? "slow" : "normal", has)) missing.add(text);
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

test("every planned line and sound has its clip, and there are no others", () => {
  const { clips } = readClips();
  assert.deepEqual([...planned].filter((k) => !(k in clips)), [], "still to record: see tools/voice/README.md");
  assert.deepEqual(Object.keys(clips).filter((k) => !planned.has(k)), [], "nothing says these any more: run tools/voice/publish.ts");
  const files = new Set(readdirSync(CLIPS).filter((f) => f.endsWith(".mp3")));
  assert.deepEqual(Object.values(clips).filter((f) => !files.has(f)), []);
  assert.equal(files.size, new Set(Object.values(clips)).size);
});
