// The device save and the merge rules, without any server.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { SkillState } from "../session/engine.ts";
import {
  addChildIn, applyView, emptyDevice, idFromText, migrate, removeChild, updateChildIn, viewOf, wipeFamily,
  type SavedNote, type StoredChild,
} from "../session/store.ts";
import { mergeChild, mergeChildren, mergeNights, mergeNotes, mergeProgress, noteKey } from "./merge.ts";

const skill = (days: [number, boolean][], step = -1, level = 1): SkillState => ({
  recent: days.map(([day, ok]) => ({ day, ok, finding: ok ? "knew-it" : "guess" })),
  level,
  step,
  due: null,
});
const note = (at: string, headline = "Counted to 7.", day = 20811): SavedNote => ({ headline, points: [{ label: "Good", text: "x" }], day, at });
const kid = (over: Partial<StoredChild> = {}): StoredChild => ({
  id: "k1", name: "Mina", buddy: "mochi", progress: {}, nights: [], wool: {}, notes: [], revs: {}, profileRev: 0, ...over,
});
const withKids = (...children: StoredChild[]) => ({ ...emptyDevice(), activeId: children[0]?.id ?? null, children });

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
  const raw = JSON.stringify(v1);
  const d = migrate({ v1: raw });
  assert.equal(d.children.length, 1);
  const c = d.children[0];
  assert.deepEqual([c.name, c.buddy], ["Mina", "lumi"]);
  assert.deepEqual(c.progress, v1.progress);
  assert.deepEqual(c.nights, [20800, 20801]);
  assert.equal(c.notes.length, 1);
  assert.equal(d.activeId, c.id);
  assert.deepEqual(viewOf(d), { child: { name: "Mina", buddy: "lumi" }, progress: v1.progress, nights: [20800, 20801], wool: {}, notes: v1.notes });
});

test("regression #12: the same old save read twice gives the same child id", () => {
  const raw = JSON.stringify({ child: { name: "Mina", buddy: "pip" }, progress: {}, nights: [20800] });
  assert.equal(migrate({ v1: raw }).children[0].id, migrate({ v1: raw }).children[0].id);
  assert.equal(idFromText(raw), migrate({ v1: raw }).children[0].id);
  assert.match(idFromText(raw), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.notEqual(idFromText(raw), idFromText(raw.replace("20800", "20801")));
});

test("a v2 save wins over a leftover v1 save, and garbage gives an empty device", () => {
  const v2 = withKids(kid({ id: "a", name: "Ana" }));
  const d = migrate({ v1: JSON.stringify({ child: { name: "Old", buddy: "pip" } }), v2: JSON.stringify(v2) });
  assert.deepEqual(d.children.map((c) => c.name), ["Ana"]);
  assert.deepEqual(migrate({ v1: "{not json", v2: "[]" }), emptyDevice());
  assert.deepEqual(migrate({}), emptyDevice());
});

test("regression #11: malformed saved data is repaired or dropped on read, so it can't block a sync", () => {
  const raw = {
    version: 2, activeId: "gone", accountId: "u1", deletedIds: ["z", 4],
    children: [
      kid({ id: "a" }),
      { id: "b", name: "  " },
      {
        ...kid({ id: "c" }),
        buddy: "dragon",
        nights: [3, 3, -1, 1.5, 2, null],
        progress: { count: skill([[20800, true]]), broken: { recent: "no" }, "add-see": { recent: [{ day: null }], level: 1, step: 0, due: null } },
        notes: [
          note("2026-12-23T20:00:00+00:00"),
          { headline: "no day", points: [], at: "2026-12-23T20:00:00Z" },
          { headline: "bad time", points: [], day: 20800, at: "yesterday" },
          { ...note("2026-12-24T20:00:00Z"), points: Array.from({ length: 12 }, () => ({ label: "x", text: "y" })) },
        ],
      },
    ],
  };
  const d = migrate({ v2: JSON.stringify(raw) });
  assert.deepEqual(d.children.map((c) => c.id), ["a", "c"]);
  assert.equal(d.activeId, "a");
  const c = d.children[1];
  assert.equal(c.buddy, "pip");
  assert.deepEqual(c.nights, [2, 3]);
  assert.deepEqual(Object.keys(c.progress), ["count"]);
  assert.deepEqual(c.notes.map((n) => n.at), ["2026-12-23T20:00:00.000Z", "2026-12-24T20:00:00.000Z"]);
  assert.equal(c.notes[1].points.length, 8);
  assert.deepEqual(d.deletedIds, ["z"]);
});

test("what Nora looks for: read back as it was asked, and anything odd is dropped", () => {
  const look = { who: "deb", at: 5 } as const;
  const saw = { who: "deb", night: 2, chances: 3, did: 1 } as const;
  const withSaw = (at: string, seen: unknown) => ({ ...note(at), points: [{ label: "x", text: "y", saw: seen }] });
  const read = (child: unknown) => migrate({ v2: JSON.stringify({ version: 2, children: [child] }) }).children[0];
  assert.deepEqual(read(kid({ look })).look, look);
  assert.equal(read(kid({ look: null })).look, null);
  assert.equal("look" in read(kid()), false);
  assert.equal("look" in read({ ...kid(), look: { who: "nobody", at: 5 } }), false);
  const notes = read({ ...kid(), notes: [
    withSaw("2026-12-20T20:00:00Z", saw),
    withSaw("2026-12-21T20:00:00Z", { ...saw, did: 4 }),
    withSaw("2026-12-22T20:00:00Z", { ...saw, night: "2" }),
    withSaw("2026-12-23T20:00:00Z", { ...saw, who: "nora" }),
  ] }).notes;
  assert.deepEqual(notes.map((n) => n.points[0].saw), [saw, undefined, undefined, undefined]);
  // It changes like the rest of the child, and stays on this device when the account's copy comes in.
  const d = updateChildIn(withKids(kid({ look })), "k1", () => ({ look: null }), 10)!;
  assert.equal(d.children[0].look, null);
  assert.deepEqual(mergeChild(kid({ look }), kid({ synced: true })).look, look);
  assert.equal(mergeChild(kid({ look: null }), kid({ look })).look, null);
  assert.equal("look" in mergeChild(kid(), kid()), false);
});

// ---------------------------------------------------------------------------
// Writes go to one child, by id
// ---------------------------------------------------------------------------

test("regression #3: a write names its child; a removed child's write is dropped, never given to another", () => {
  let d = withKids(kid({ id: "ana", name: "Ana" }), kid({ id: "ben", name: "Ben" }));
  // Ben becomes the active child mid-session: Ana's answers still go to Ana.
  d = { ...d, activeId: "ben" };
  d = updateChildIn(d, "ana", () => ({ progress: { count: skill([[20812, false]]) } }), 1000)!;
  assert.ok(d.children.find((c) => c.id === "ana")!.progress.count);
  assert.deepEqual(d.children.find((c) => c.id === "ben")!.progress, {});
  // Ana is removed: her next write goes nowhere.
  d = removeChild(d, "ana");
  assert.equal(updateChildIn(d, "ana", () => ({ name: "Ana", nights: [20812] })), null);
  assert.deepEqual(d.children.map((c) => [c.name, c.nights]), [["Ben", []]]);
});

test("a write stamps only what changed, and stamps never go backwards", () => {
  let d = withKids(kid({ id: "a", progress: { count: skill([[20800, true]]) } }));
  d = { ...d, clock: 5000 };
  // The clock says 1000, but this device has seen 5000: the stamp is after both.
  d = updateChildIn(d, "a", () => ({ progress: { count: skill([[20800, true]]), "add-see": skill([[20801, true]]) } }), 1000)!;
  const a = d.children[0];
  assert.equal(a.revs.count, undefined, "unchanged skill isn't stamped");
  assert.equal(a.revs["add-see"], 5001);
  d = updateChildIn(d, "a", () => ({ name: "Mina Jo" }), 1000)!;
  assert.equal(d.children[0].profileRev, 5002);
  assert.equal(d.clock, 5002);
  // Playing doesn't touch the profile stamp.
  d = updateChildIn(d, "a", () => ({ nights: [20801] }), 9000)!;
  assert.equal(d.children[0].profileRev, 5002);
});

test("removals bump the epoch so a running sync gives way; a wipe keeps parked families", () => {
  let d = { ...withKids(kid({ id: "a" }), kid({ id: "b" })), accountId: "P", parked: { Q: { children: [kid({ id: "q" })], deletedIds: [], wipePending: false } } };
  d = removeChild(d, "a");
  assert.equal(d.epoch, 1);
  assert.equal(d.activeId, "b");
  assert.deepEqual(d.deletedIds, ["a"]);
  const w = wipeFamily(d, true);
  assert.deepEqual([w.children, w.deletedIds, w.wipePending, w.epoch], [[], [], true, 2]);
  assert.deepEqual(Object.keys(w.parked), ["Q"]);
  // The old one-child API: a save with no child removes the active child.
  const e = applyView(addChildIn(emptyDevice(), { name: "Leo", buddy: "pip" }, "leo"), { child: null, progress: {}, nights: [], wool: {}, notes: [] });
  assert.deepEqual(e.children, []);
});

// ---------------------------------------------------------------------------
// Merging this device with the account
// ---------------------------------------------------------------------------

test("regression #5: the larger stamp wins, even when the evidence window is full and from the same day", () => {
  const full = (ok: boolean, step: number) => skill(Array.from({ length: 10 }, (_, i) => [20812, i === 9 ? ok : true] as [number, boolean]), step, 3);
  const before = full(true, 0);
  const slip = full(false, -1);
  // The slip is newer: it wins on either side.
  assert.equal(mergeProgress({ count: slip }, { count: 200 }, { count: before }, { count: 100 }).progress.count, slip);
  assert.equal(mergeProgress({ count: before }, { count: 100 }, { count: slip }, { count: 200 }).progress.count, slip);
  assert.equal(mergeProgress({ count: before }, { count: 100 }, { count: slip }, { count: 200 }).revs.count, 200);
});

test("copies from before stamps fall back to the old rule; the winner gets a stamp so the account takes it", () => {
  const older = skill([[20800, true], [20801, true], [20802, true]], 1, 3);
  const newer = skill([[20805, false]]);
  const r1 = mergeProgress({ count: newer }, {}, { count: older }, {}, () => 777);
  assert.deepEqual([r1.progress.count, r1.revs.count], [newer, 777]);
  const r2 = mergeProgress({ count: older }, {}, { count: newer }, {}, () => 777);
  assert.deepEqual([r2.progress.count, r2.revs.count], [newer, undefined]);
  // Equal stamps: the account's copy settles it, on every device.
  const a = skill([[20805, true]]);
  const b = skill([[20805, false]]);
  assert.equal(mergeProgress({ count: a }, { count: 50 }, { count: b }, { count: 50 }).progress.count, b);
});

test("nights and notes are only ever added", () => {
  assert.deepEqual(mergeNights([20803, 20801], [20802, 20801]), [20801, 20802, 20803]);
  const local = [note("2026-12-23T20:00:00.000Z", "local wording"), note("2026-12-24T20:00:00.000Z")];
  const remote = [note("2026-12-23T20:00:00+00:00", "server wording"), note("2026-12-20T19:00:00+00:00")];
  const merged = mergeNotes(local, remote);
  assert.deepEqual(merged.map((n) => n.at), ["2026-12-20T19:00:00.000Z", "2026-12-23T20:00:00.000Z", "2026-12-24T20:00:00.000Z"]);
  assert.equal(merged[1].headline, "local wording");
  assert.equal(noteKey({ at: "2026-12-23T20:00:00+00:00" }), "2026-12-23T20:00:00.000Z");
});

test("regression #9: the profile with the larger stamp wins, whatever the clocks", () => {
  const local = kid({ name: "Mina", profileRev: 300, nights: [1] });
  const remote = kid({ name: "Mina J", buddy: "bibo", profileRev: 200, nights: [2], synced: true });
  const m = mergeChild(local, remote);
  assert.deepEqual([m.name, m.buddy, m.profileRev, m.nights, m.synced], ["Mina", "mochi", 300, [1, 2], true]);
});

test("the family: new children go up, removals stay removed, removals elsewhere reach this device", () => {
  const local = [kid({ id: "new", name: "New" }), kid({ id: "both" }), kid({ id: "removed-here", synced: true }), kid({ id: "removed-elsewhere", synced: true })];
  const remote = [kid({ id: "both", synced: true }), kid({ id: "removed-here", synced: true }), kid({ id: "other-device", name: "Other", synced: true })];
  const merged = mergeChildren(local, remote, ["removed-here"], true);
  assert.deepEqual(merged.map((c) => c.id), ["new", "both", "other-device"]);
  assert.deepEqual(mergeChildren(local, [], []).map((c) => c.id), ["new", "both", "removed-here", "removed-elsewhere"]);
});

test("regression #10: a never-synced child with the same name as an account child becomes that child", () => {
  const local = [kid({ id: "ipad-mina", name: "mina ", nights: [1], notes: [note("2026-12-20T19:00:00Z")] })];
  const remote = [kid({ id: "phone-mina", name: "Mina", nights: [2], synced: true })];
  const aliases: Record<string, string> = {};
  const merged = mergeChildren(local, remote, [], true, undefined, aliases);
  assert.equal(merged.length, 1);
  assert.deepEqual([merged[0].id, merged[0].nights, merged[0].notes.length], ["phone-mina", [1, 2], 1]);
  assert.deepEqual(aliases, { "ipad-mina": "phone-mina" });
  // A child already synced is never joined by name: two children can share a name in one family.
  assert.equal(mergeChildren([kid({ id: "x", name: "Mina", synced: true })], remote, [], true).length, 1);
  assert.equal(mergeChildren([kid({ id: "x", name: "Mina", synced: true }), ...remote], remote, [], false).length, 2);
});
