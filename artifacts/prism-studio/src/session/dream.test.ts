import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { dreamIn, dreamOf, thingIn } from "./dream.ts";
import { ALL_SKILLS, type LogEntry, makeItem } from "./engine.ts";
import { parentNote } from "./lines.ts";
import { noteOf } from "./store.ts";

const e = (text: string | null, over: Partial<LogEntry> = {}): LogEntry =>
  ({ skill: "read-word", key: "k", ok: true, finding: "read-it", comeback: false, ...(text && { thing: { text, picture: "🐸" } }), ...over });

test("a puzzle with a word and its picture has a thing in it, and numbers and signs are not things", () => {
  const seen = new Set<string>();
  const said = new Set<string>();
  for (const skill of ALL_SKILLS) {
    for (let level = 1; level <= 3; level++) {
      for (let i = 0; i < 40; i++) {
        const item = makeItem(skill, level, []);
        const thing = thingIn(item);
        if (!thing) continue;
        assert.ok(thing.text && thing.picture, JSON.stringify(item));
        assert.ok(!["up", "ten", "red", "sad", "Sam", "Dad", "shark"].includes(thing.text));
        said.add(thing.text);
        seen.add(item.kind);
      }
    }
  }
  assert.deepEqual([...seen].sort(), ["decode", "letter", "match", "phrase", "pick-spelling", "question", "read", "sounds", "spell"]);
  // Pressing a dream says it, slowly, so there has to be a recording.
  const { clips } = JSON.parse(readFileSync(new URL("./clips.json", import.meta.url), "utf8"));
  assert.deepEqual([...said].filter((word) => !clips[`slow|${word}`]), []);
});

test("Nora dreams about the last word they read right. Then one they heard right, then any of tonight's", () => {
  const heard = { skill: "first-sound" as const };
  assert.equal(dreamOf([e("cat"), e("sun"), e("bus", { ok: false }), e("moon", heard), e(null)])?.text, "sun");
  assert.equal(dreamOf([e("cat", { ok: false }), e("moon", heard), e("bus", { ok: false })])?.text, "moon");
  assert.equal(dreamOf([e("cat", { ok: false }), e(null)])?.text, "cat");
  assert.equal(dreamOf([e(null)]), undefined);
});

test("she dreams about something else than this week, if there was anything else", () => {
  assert.equal(dreamOf([e("cat"), e("sun")], ["sun"])?.text, "cat");
  assert.equal(dreamOf([e("cat"), e("sun")], ["sun", "cat"])?.text, "sun");
});

test("the note asks about it in the morning, after everything else, and keeps it when it is saved", () => {
  const note = parentNote({ child: "Mina", minutes: 9, gained: [], addedBefore: null, log: [e("frog")] });
  assert.deepEqual(note.points.at(-1), {
    label: "Nora's dream", text: "“frog”. In the morning, ask Mina what Nora dreamed about.", dream: { text: "frog", picture: "🐸" },
  });
  const saved = { ...note, day: 20_000, at: "2027-01-01T11:00:00.000Z" };
  assert.deepEqual(noteOf(JSON.parse(JSON.stringify(saved))), saved);
  assert.deepEqual(dreamIn(noteOf(saved)), { text: "frog", picture: "🐸" });
  assert.equal(dreamIn(noteOf({ ...saved, points: [{ label: "x", text: "y", dream: "frog" }] })), undefined);
  assert.equal(dreamIn(null), undefined);
});
