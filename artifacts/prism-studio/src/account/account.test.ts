import assert from "node:assert/strict";
import { test } from "node:test";
import type { SkillState } from "../session/engine.ts";
import { applyView, emptyDevice, migrate, removeChild, viewOf, type SavedNote, type StoredChild } from "../session/store.ts";
import { mergeChild, mergeChildren, mergeNights, mergeNotes, mergeProgress, mergeSkill, noteKey } from "./merge.ts";

const skill = (days: [number, boolean][], step = -1, level = 1): SkillState => ({
  recent: days.map(([day, ok]) => ({ day, ok, finding: ok ? "knew-it" : "guess" })),
  level,
  step,
  due: null,
});
const note = (at: string, headline = "Counted to 7."): SavedNote => ({ headline, points: [{ label: "Good", text: "x" }], day: 20811, at });
const kid = (over: Partial<StoredChild> = {}): StoredChild => ({
  id: "k1", name: "Mina", buddy: "mochi", progress: {}, nights: [], notes: [], updatedAt: "2026-12-01T00:00:00.000Z", ...over,
});
const ids = (() => {
  let n = 0;
  return () => `id-${++n}`;
})();

// ---------------------------------------------------------------------------
// Old saves
// ---------------------------------------------------------------------------

test("a one-child save from before accounts becomes the first child, with nothing lost", () => {
  const v1 = {
    child: { name: "Mina", buddy: "lumi" },
    progress: { count: skill([[20800, true], [20801, true]], 0) },
    nights: [20801, 20800, 20800],
    notes: [note("2026-12-23T20:00:00.000Z")],
  };
  const d = migrate({ v1: JSON.stringify(v1) }, () => "new-id");
  assert.equal(d.version, 2);
  assert.equal(d.activeId, "new-id");
  assert.equal(d.accountId, null);
  assert.equal(d.children.length, 1);
  const c = d.children[0];
  assert.deepEqual([c.id, c.name, c.buddy], ["new-id", "Mina", "lumi"]);
  assert.deepEqual(c.progress, v1.progress);
  assert.deepEqual(c.nights, [20800, 20801]);
  assert.equal(c.notes.length, 1);
  // The session screen sees exactly what it saw before.
  assert.deepEqual(viewOf(d), { child: { name: "Mina", buddy: "lumi" }, progress: v1.progress, nights: [20800, 20801], notes: v1.notes });
});

test("a v1 save from before notes were kept still loads", () => {
  const d = migrate({ v1: JSON.stringify({ child: { name: "Leo", buddy: "pip" }, progress: {}, nights: [20790] }) }, () => "x");
  assert.deepEqual(d.children[0].notes, []);
  assert.deepEqual(viewOf(d).nights, [20790]);
});

test("a v2 save wins over a leftover v1 save, and garbage gives an empty device", () => {
  const v2 = { ...emptyDevice(), activeId: "a", children: [kid({ id: "a", name: "Ana" })] };
  const d = migrate({ v1: JSON.stringify({ child: { name: "Old", buddy: "pip" } }), v2: JSON.stringify(v2) });
  assert.deepEqual(d.children.map((c) => c.name), ["Ana"]);
  assert.deepEqual(migrate({ v1: "{not json", v2: "[]" }), emptyDevice());
  assert.deepEqual(migrate({}), emptyDevice());
  assert.deepEqual(migrate({ v1: JSON.stringify({ child: null, progress: {}, nights: [] }) }), emptyDevice());
});

test("a v2 save is cleaned on read: bad children dropped, active child kept valid", () => {
  const raw = {
    version: 2, activeId: "gone", accountId: "u1", deletedIds: ["z", 4],
    children: [kid({ id: "a" }), { id: "b", name: "  " }, { name: "no id" }, { ...kid({ id: "c" }), buddy: "dragon", nights: [3, 3, -1, 1.5, 2] }],
  };
  const d = migrate({ v2: JSON.stringify(raw) });
  assert.deepEqual(d.children.map((c) => c.id), ["a", "c"]);
  assert.equal(d.activeId, "a");
  assert.equal(d.children[1].buddy, "pip");
  assert.deepEqual(d.children[1].nights, [2, 3]);
  assert.deepEqual(d.deletedIds, ["z"]);
  assert.equal(d.accountId, "u1");
});

// ---------------------------------------------------------------------------
// Several children on one device
// ---------------------------------------------------------------------------

test("saving with no active child adds one; saving again changes only that child", () => {
  let d = applyView(emptyDevice(), { child: { name: "Mina", buddy: "pip" }, progress: {}, nights: [], notes: [] }, "2026-12-24T00:00:00.000Z", ids);
  const mina = d.activeId!;
  d = { ...d, children: [...d.children, kid({ id: "leo", name: "Leo" })] };
  d = applyView(d, { child: { name: "Mina", buddy: "pip" }, progress: {}, nights: [20811], notes: [] }, "2026-12-25T00:00:00.000Z");
  assert.deepEqual(d.children.find((c) => c.id === mina)!.nights, [20811]);
  assert.deepEqual(d.children.find((c) => c.id === "leo")!.nights, []);
  // Playing doesn't count as editing the profile; renaming does.
  assert.equal(d.children.find((c) => c.id === mina)!.updatedAt, "2026-12-24T00:00:00.000Z");
  d = applyView(d, { child: { name: "Mina Jo", buddy: "pip" }, progress: {}, nights: [20811], notes: [] }, "2026-12-26T00:00:00.000Z");
  assert.equal(d.children.find((c) => c.id === mina)!.updatedAt, "2026-12-26T00:00:00.000Z");
});

test("removing the active child picks another and remembers the removal for the account", () => {
  const d = removeChild({ ...emptyDevice(), activeId: "a", children: [kid({ id: "a" }), kid({ id: "b" })] }, "a");
  assert.equal(d.activeId, "b");
  assert.deepEqual(d.deletedIds, ["a"]);
  // A save with no child is the old "start over": it removes the active child.
  const e = applyView(d, { child: null, progress: {}, nights: [], notes: [] });
  assert.deepEqual(e.children, []);
  assert.deepEqual(e.deletedIds, ["a", "b"]);
});

// ---------------------------------------------------------------------------
// Merging this device with the account
// ---------------------------------------------------------------------------

test("a skill keeps the copy that saw the child last, then the one with more evidence", () => {
  const older = skill([[20800, true], [20801, true], [20802, true]], 1, 3);
  const newer = skill([[20805, false]], -1, 1);
  // Newer evidence wins even when it says the child slipped: that is what the tutor saw last.
  assert.equal(mergeSkill(older, newer), newer);
  assert.equal(mergeSkill(newer, older), newer);
  const sameDayMore = skill([[20805, true], [20805, true]]);
  assert.equal(mergeSkill(newer, sameDayMore), sameDayMore);
  assert.equal(mergeSkill(undefined, older), older);
});

test("two devices merging the same two copies agree", () => {
  const a = skill([[20805, true]], 0, 2);
  const b = skill([[20805, false]], -1, 2);
  assert.deepEqual(mergeSkill(a, b), mergeSkill(b, a));
  const pa = { count: a, "add-see": skill([[20700, true]]) };
  const pb = { count: b, "sounds-2": skill([[20701, true]]) };
  const merged = mergeProgress(pa, pb);
  assert.deepEqual(merged, mergeProgress(pb, pa));
  assert.deepEqual(Object.keys(merged).sort(), ["add-see", "count", "sounds-2"]);
});

test("nights and notes are only ever added", () => {
  assert.deepEqual(mergeNights([20803, 20801], [20802, 20801]), [20801, 20802, 20803]);
  const local = [note("2026-12-23T20:00:00.000Z", "local wording"), note("2026-12-24T20:00:00.000Z")];
  // The server writes timestamps its own way; the same moment is the same note.
  const remote = [note("2026-12-23T20:00:00+00:00", "server wording"), note("2026-12-20T19:00:00+00:00")];
  const merged = mergeNotes(local, remote);
  assert.deepEqual(merged.map((n) => n.at), ["2026-12-20T19:00:00.000Z", "2026-12-23T20:00:00.000Z", "2026-12-24T20:00:00.000Z"]);
  assert.equal(merged[1].headline, "local wording");
  assert.equal(noteKey({ at: "2026-12-23T20:00:00+00:00" }), "2026-12-23T20:00:00.000Z");
});

test("the newest profile edit wins; progress, nights and notes merge either way", () => {
  const local = kid({ name: "Mina", updatedAt: "2026-12-02T00:00:00.000Z", nights: [1], notes: [note("2026-12-23T20:00:00.000Z")] });
  const remote = kid({ name: "Mina Jo", buddy: "bibo", birthYear: 2021, updatedAt: "2026-12-03T00:00:00+00:00", nights: [2], synced: true });
  const m = mergeChild(local, remote);
  assert.deepEqual([m.name, m.buddy, m.birthYear], ["Mina Jo", "bibo", 2021]);
  assert.deepEqual(m.nights, [1, 2]);
  assert.equal(m.notes.length, 1);
  assert.equal(m.synced, true);
  const m2 = mergeChild({ ...local, updatedAt: "2026-12-05T00:00:00.000Z" }, remote);
  assert.deepEqual([m2.name, m2.buddy, m2.birthYear], ["Mina", "mochi", undefined]);
});

test("the family: new children go up, removals stay removed, removals elsewhere reach this device", () => {
  const local = [kid({ id: "new" }), kid({ id: "both" }), kid({ id: "removed-here", synced: true }), kid({ id: "removed-elsewhere", synced: true })];
  const remote = [kid({ id: "both", synced: true }), kid({ id: "removed-here", synced: true }), kid({ id: "other-device", synced: true })];
  const merged = mergeChildren(local, remote, ["removed-here"], true);
  assert.deepEqual(merged.map((c) => c.id), ["new", "both", "other-device"]);
  // Without a complete view of the account, nothing is dropped for being missing.
  assert.deepEqual(mergeChildren(local, [], []).map((c) => c.id), ["new", "both", "removed-here", "removed-elsewhere"]);
});
