import assert from "node:assert/strict";
import { test } from "node:test";
import type { Finding, LogEntry } from "./engine.ts";
import { ALL_SKILLS, makeItem } from "./engine.ts";
import { askLine, hintLine, parentNote, togetherLine } from "./lines.ts";

const e = (over: Partial<LogEntry>): LogEntry => ({ skill: "add-cover", key: "k", ok: true, finding: "count-on", comeback: false, ...over });
const base = { child: "Mina", minutes: 9, gained: [] };
const text = (n: ReturnType<typeof parentNote>) => n.points.map((p) => p.text).join(" ");

test("the note only calls adding on new when they used to count everything", () => {
  assert.match(text(parentNote({ ...base, log: [e({})], addedBefore: "all" })), /Started adding on/);
  assert.match(text(parentNote({ ...base, log: [e({})], addedBefore: null })), /Already adds on/);
  assert.doesNotMatch(text(parentNote({ ...base, log: [e({})], addedBefore: "on" })), /adding on from a number instead/);
});

test("the note picks the slip that happened most, with something to do about it", () => {
  const log = [e({ ok: false, finding: "guess" }), e({ ok: false, finding: "two-chunks" }), e({ ok: false, finding: "two-chunks" })];
  const note = parentNote({ ...base, log, addedBefore: null });
  assert.deepEqual(note.points.map((p) => p.label), ["Going well", "Still tricky", "Try this tomorrow"]);
  assert.match(text(note), /m-ap/);
});

test("the buddy never says the answer", () => {
  const adding: Finding[] = ["double-count", "skipped-one", "one-group", "only-visible", "recount-start", "off-by-one", "guess"];
  const slips: Record<string, Finding[]> = {
    count: ["double-count", "skipped-one", "off-by-one", "guess"],
    add: adding,
    read: ["first-letter-only", "end-only", "picture-guess"],
    letter: ["hears-end", "mirror", "letter-mixup"],
    sounds: ["whole-word", "two-chunks", "missed-sound", "extra-sound"],
    write: ["starts-low", "backwards", "lost-path"],
  };
  for (const skill of ALL_SKILLS) for (let i = 0; i < 150; i++) {
    const item = makeItem(skill, 1 + (i % 3), []);
    const said = [askLine(item), togetherLine(item), ...slips[item.kind].map((f) => hintLine(f, item))].join(" ").toLowerCase();
    if (item.kind === "read") assert.ok(!new RegExp(`\\b${item.word.text}\\b`).test(said), item.word.text);
    if (item.kind === "count") assert.doesNotMatch(said, new RegExp(`\\b${item.n}\\b`));
    if (item.kind === "add") assert.doesNotMatch(said, new RegExp(`\\b${item.a + item.b}\\b`));
  }
});
