// Sync passes between devices and a fake account (testkit/harness.mjs applies the same rules as
// the migration's RLS, triggers and functions). Each device has its own localStorage.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { AccountServer } from "./server.ts";
import {
  deleteLocalChild, load, loadDevice, removeChild, save, saveDevice, updateChild, updateChildIn,
} from "../session/store.ts";
import { SyncRestart, syncOnce } from "./syncCore.ts";
// @ts-expect-error: a plain JS test kit
import { FakeServer, FakeStorage, note, onDevice, skill } from "./testkit/harness.mjs";

type Server = InstanceType<typeof FakeServer>;
const as = (server: Server, uid: string | null) => server.clientFor(uid) as unknown as AccountServer;
/** One sync pass on a device, run again if it was asked to restart. */
async function sync(device: FakeStorage, server: Server, uid: string | null) {
  await onDevice(device, async () => {
    for (let i = 0; i < 4; i++) {
      try {
        return await syncOnce(as(server, uid));
      } catch (e) {
        if (!(e instanceof SyncRestart)) throw e;
      }
    }
    throw new Error("sync kept restarting");
  });
}
const on = <T>(device: FakeStorage, fn: () => T): T => onDevice(device, fn);
const kids = (server: Server, uid: string) => server.tables.children.filter((c: { parent_id: string }) => c.parent_id === uid);

test("two devices and one parent end up with the same family, and nothing played is lost", async () => {
  const server = new FakeServer();
  const ipad = new FakeStorage();
  const phone = new FakeStorage();
  ipad.setItem("dotbit:ten-minutes:v1", JSON.stringify({
    child: { name: "Mina", buddy: "mochi" }, progress: { count: skill(20800, true, 0) }, nights: [20799, 20800],
    notes: [note(20800, "2026-12-22T20:00:00.000Z")],
  }));

  await sync(ipad, server, "P");
  const mina = on(ipad, () => loadDevice().children[0]);
  assert.equal(mina.synced, true);
  assert.equal(server.tables.child_nights.length, 2);
  // Regression #7: once the new save is written, the old one is gone.
  assert.equal(ipad.getItem("dotbit:ten-minutes:v1"), null);

  await sync(phone, server, "P");
  assert.equal(on(phone, () => loadDevice().children[0].id), mina.id);
  assert.deepEqual(on(phone, () => load().progress), { count: skill(20800, true, 0) });

  on(ipad, () => updateChild(mina.id, (c) => ({ progress: { count: skill(20812, true, 0) }, nights: [...c.nights, 20812], notes: [...c.notes, note(20812, "2026-12-24T20:00:00.000Z")] })));
  // A moment later (in the same millisecond the two stamps would tie, and the account's copy would win).
  await new Promise((r) => setTimeout(r, 5));
  on(phone, () => updateChild(mina.id, (c) => ({ progress: { count: skill(20813, false) }, nights: [...c.nights, 20813], notes: [...c.notes, note(20813, "2026-12-25T20:00:00.000Z")] })));
  await sync(ipad, server, "P");
  await sync(phone, server, "P");
  await sync(ipad, server, "P");

  for (const device of [ipad, phone]) {
    const f = on(device, () => load());
    assert.deepEqual(f.nights, [20799, 20800, 20812, 20813]);
    assert.deepEqual(f.notes.map((n) => n.day), [20800, 20812, 20813]);
    // The phone answered last: its stamp is larger.
    assert.deepEqual(f.progress.count, skill(20813, false));
  }
  assert.deepEqual(server.tables.child_progress[0].progress.count, skill(20813, false));
});

test("a child added on one device appears on the other; removed on one, removed on both", async () => {
  const server = new FakeServer();
  const ipad = new FakeStorage();
  const phone = new FakeStorage();
  on(ipad, () => save({ child: { name: "Mina", buddy: "pip" }, progress: {}, nights: [], wool: {}, notes: [] }));
  await sync(ipad, server, "P");
  await sync(phone, server, "P");
  on(phone, () => saveDevice({ ...loadDevice(), children: [...loadDevice().children, { id: "leo", name: "Leo", buddy: "bibo", progress: {}, nights: [], wool: {}, notes: [], revs: {}, profileRev: 1 }] }));
  await sync(phone, server, "P");
  await sync(ipad, server, "P");
  assert.deepEqual(on(ipad, () => loadDevice().children.map((c) => c.name)).sort(), ["Leo", "Mina"]);

  on(ipad, () => deleteLocalChild("leo"));
  await sync(ipad, server, "P");
  assert.equal(kids(server, "P").length, 1);
  await sync(phone, server, "P");
  assert.deepEqual(on(phone, () => loadDevice().children.map((c) => c.name)), ["Mina"]);
  assert.equal(kids(server, "P").length, 1);
});

test("regression #2: another parent signing in keeps the first parent's unsynced work and sends it later", async () => {
  const server = new FakeServer();
  const ipad = new FakeStorage();
  on(ipad, () => save({ child: { name: "Mina", buddy: "pip" }, progress: {}, nights: [20800], wool: {}, notes: [] }));
  await sync(ipad, server, "P");
  const mina = on(ipad, () => loadDevice().children[0].id);

  // P signs out. Mina plays two more nights; a cousin is added. None of it has reached P's account.
  on(ipad, () => updateChild(mina, (c) => ({ nights: [...c.nights, 20801, 20802], notes: [note(20802, "2026-12-24T20:00:00Z")] })));
  on(ipad, () => saveDevice({ ...loadDevice(), children: [...loadDevice().children, { id: "leo", name: "Leo", buddy: "bibo", progress: {}, nights: [20802], wool: {}, notes: [], revs: {}, profileRev: 1 }] }));

  // Q signs in: Q sees Q's own (empty) family; P's is set aside, not thrown away.
  await sync(ipad, server, "Q");
  const d = on(ipad, () => loadDevice());
  assert.deepEqual(d.children, []);
  assert.deepEqual(d.parked.P.children.map((c) => c.name).sort(), ["Leo", "Mina"]);
  assert.equal(kids(server, "Q").length, 0);

  // P signs in again: everything reaches P's account.
  await sync(ipad, server, "P");
  assert.deepEqual(kids(server, "P").map((c: { name: string }) => c.name).sort(), ["Leo", "Mina"]);
  assert.deepEqual(server.tables.child_nights.filter((n: { child_id: string }) => n.child_id === mina).map((n: { day: number }) => n.day).sort(), [20800, 20801, 20802]);
  assert.equal(server.tables.child_notes.length, 1);
  assert.deepEqual(on(ipad, () => Object.keys(loadDevice().parked)), []);
});

test("regression #6: a removal waiting to be sent survives another parent signing in", async () => {
  const server = new FakeServer();
  const ipad = new FakeStorage();
  on(ipad, () => save({ child: { name: "Mina", buddy: "pip" }, progress: {}, nights: [20800], wool: {}, notes: [] }));
  await sync(ipad, server, "P");
  // P removes Mina while offline: the removal waits.
  on(ipad, () => deleteLocalChild(loadDevice().children[0].id));
  await sync(ipad, server, "Q");
  assert.equal(kids(server, "P").length, 1, "not sent yet: Q can't touch P's account");
  await sync(ipad, server, "P");
  assert.equal(kids(server, "P").length, 0);
  assert.deepEqual(on(ipad, () => loadDevice().children), []);
});

test("regression #5: an answer saved while a sync is running is not undone by that sync", async () => {
  const server = new FakeServer();
  const ipad = new FakeStorage();
  const full = (ok: boolean, step: number) => ({
    recent: Array.from({ length: 10 }, (_, i) => ({ day: 20812, ok: i === 9 ? ok : true, finding: "knew-it" })), level: 3, step, due: null,
  });
  on(ipad, () => save({ child: { name: "Mina", buddy: "pip" }, progress: { count: full(true, 0) }, nights: [], wool: {}, notes: [] }));
  await sync(ipad, server, "P");
  const id = on(ipad, () => loadDevice().children[0].id);
  // The child slips while the next sync is waiting on the network.
  server.hooks["select:children"] = () => on(ipad, () => updateChild(id, () => ({ progress: { count: full(false, -1) } })));
  await sync(ipad, server, "P");
  server.hooks = {};
  await sync(ipad, server, "P");
  assert.equal(on(ipad, () => loadDevice().children[0].progress.count!.step), -1);
  assert.equal(server.tables.child_progress[0].progress.count.step, -1);
});

test("regression #3: a child removed on another device mid-session gets none of the rest of it, and no sibling does", async () => {
  const server = new FakeServer();
  const ipad = new FakeStorage();
  const phone = new FakeStorage();
  on(ipad, () => {
    save({ child: { name: "Ana", buddy: "pip" }, progress: {}, nights: [], wool: {}, notes: [] });
    saveDevice({ ...loadDevice(), children: [...loadDevice().children, { id: "ben", name: "Ben", buddy: "bibo", progress: {}, nights: [20800], wool: {}, notes: [], revs: {}, profileRev: 1 }] });
  });
  const ana = on(ipad, () => loadDevice().activeId!);
  await sync(ipad, server, "P");
  await sync(phone, server, "P");
  on(phone, () => deleteLocalChild(ana));
  await sync(phone, server, "P");
  await sync(ipad, server, "P");
  // Ana's session keeps answering on the iPad: nothing lands anywhere.
  assert.equal(on(ipad, () => updateChild(ana, (c) => ({ progress: { count: skill(20813, false) }, nights: [...c.nights, 20813] }))), false);
  await sync(ipad, server, "P");
  const ben = on(ipad, () => loadDevice().children.find((c) => c.id === "ben")!);
  assert.deepEqual([ben.name, ben.nights, ben.progress], ["Ben", [20800], {}]);
  assert.deepEqual(server.tables.child_nights.map((n: { child_id: string; day: number }) => [n.child_id, n.day]), [["ben", 20800]]);
});

test("regression #4: a removal on this device stops a running sync before it pushes or saves", async () => {
  const server = new FakeServer();
  const ipad = new FakeStorage();
  on(ipad, () => save({ child: { name: "Mina", buddy: "pip" }, progress: {}, nights: [], wool: {}, notes: [] }));
  await sync(ipad, server, "P");
  on(ipad, () => saveDevice({ ...loadDevice(), children: [...loadDevice().children, { id: "leo", name: "Leo", buddy: "bibo", progress: {}, nights: [], wool: {}, notes: [], revs: {}, profileRev: 1 }] }));
  // While this pass pulls, the parent removes Leo (who isn't in the account yet).
  server.hooks["select:children"] = () => on(ipad, () => deleteLocalChild("leo"));
  await assert.rejects(onDevice(ipad, () => syncOnce(as(server, "P"))), SyncRestart);
  assert.equal(kids(server, "P").length, 1, "Leo was never pushed");
  assert.deepEqual(on(ipad, () => loadDevice().children.map((c) => c.name)), ["Mina"]);
  server.hooks = {};
  await sync(ipad, server, "P");
  assert.deepEqual(kids(server, "P").map((c: { name: string }) => c.name), ["Mina"]);
});

test("regression #8: two devices pushing different skills at once keep both in the account", async () => {
  const server = new FakeServer();
  const ipad = new FakeStorage();
  const phone = new FakeStorage();
  on(ipad, () => save({ child: { name: "Mina", buddy: "pip" }, progress: {}, nights: [], wool: {}, notes: [] }));
  await sync(ipad, server, "P");
  await sync(phone, server, "P");
  const id = on(ipad, () => loadDevice().children[0].id);
  on(ipad, () => updateChild(id, () => ({ progress: { count: skill(20812, true) } })));
  on(phone, () => updateChild(id, () => ({ progress: { "sounds-2": skill(20812, true) } })));
  // Both pull before either pushes.
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  let first = true;
  server.hooks["rpc:merge_child_progress"] = async () => {
    if (first) {
      first = false;
      await gate;
    }
  };
  const a = sync(ipad, server, "P");
  await new Promise((r) => setTimeout(r, 20));
  await sync(phone, server, "P");
  release();
  await a;
  assert.deepEqual(Object.keys(server.tables.child_progress[0].progress).sort(), ["count", "sounds-2"]);
});

test("regression #9: a device with a fast clock doesn't win every later edit", async () => {
  const server = new FakeServer();
  const ipad = new FakeStorage();
  const phone = new FakeStorage();
  on(ipad, () => save({ child: { name: "Mina", buddy: "pip" }, progress: {}, nights: [], wool: {}, notes: [] }));
  await sync(ipad, server, "P");
  await sync(phone, server, "P");
  const id = on(ipad, () => loadDevice().children[0].id);
  // The phone's clock is two days fast.
  on(phone, () => saveDevice(updateChildIn(loadDevice(), id, () => ({ name: "Mina J" }), Date.now() + 2 * 86400000)!));
  await sync(phone, server, "P");
  await sync(ipad, server, "P");
  // A day later the parent fixes it on the iPad, whose clock is right. It sticks, everywhere.
  on(ipad, () => updateChild(id, () => ({ name: "Mina" })));
  await sync(ipad, server, "P");
  await sync(phone, server, "P");
  assert.equal(on(phone, () => loadDevice().children[0].name), "Mina");
  assert.equal(kids(server, "P")[0].name, "Mina");
});

test("regression #10: the same child on two devices from before accounts becomes one child", async () => {
  const server = new FakeServer();
  const ipad = new FakeStorage();
  const phone = new FakeStorage();
  ipad.setItem("dotbit:ten-minutes:v1", JSON.stringify({ child: { name: "Mina", buddy: "pip" }, progress: {}, nights: [20800] }));
  phone.setItem("dotbit:ten-minutes:v1", JSON.stringify({ child: { name: "Mina", buddy: "pip" }, progress: {}, nights: [20801] }));
  const phoneId = on(phone, () => loadDevice().children[0].id);
  await sync(ipad, server, "P");
  await sync(phone, server, "P");
  await sync(ipad, server, "P");
  assert.equal(kids(server, "P").length, 1);
  assert.deepEqual(on(phone, () => load().nights), [20800, 20801]);
  // A session still running under the phone's old id keeps writing to the same child.
  assert.equal(on(phone, () => updateChild(phoneId, (c) => ({ nights: [...c.nights, 20802] }))), true);
  assert.deepEqual(on(phone, () => load().nights), [20800, 20801, 20802]);
});

test("the bead picked for a night follows the child, and the first one picked stays", async () => {
  const server = new FakeServer();
  const ipad = new FakeStorage();
  const phone = new FakeStorage();
  on(ipad, () => save({ child: { name: "Mina", buddy: "pip" }, progress: {}, nights: [20800], wool: {}, notes: [] }));
  // The night is saved, and sent, before its bead is picked.
  await sync(ipad, server, "P");
  const mina = on(ipad, () => loadDevice().children[0].id);
  on(ipad, () => updateChild(mina, () => ({ wool: { 20800: 3 } })));
  await sync(ipad, server, "P");
  assert.equal(server.tables.child_nights[0].bead, 3);
  await sync(phone, server, "P");
  assert.deepEqual(on(phone, () => load().wool), { 20800: 3 });
  // Another colour for the same night, here or on another device, changes nothing.
  on(phone, () => updateChild(mina, () => ({ wool: { 20800: 1, 20801: 0 }, nights: [20800, 20801] })));
  await sync(phone, server, "P");
  await sync(ipad, server, "P");
  for (const device of [ipad, phone]) assert.deepEqual(on(device, () => load().wool), { 20800: 3, 20801: 0 });
});

test("regression #11: one row the account refuses doesn't stop the rest from syncing", async () => {
  const server = new FakeServer();
  const ipad = new FakeStorage();
  server.rejectRow = (table: string, row: { headline?: string }) => table === "child_notes" && row.headline === "Night 20801";
  on(ipad, () => save({
    child: { name: "Mina", buddy: "pip" }, progress: {}, nights: [20800, 20801],
    notes: [note(20800, "2026-12-22T20:00:00Z"), note(20801, "2026-12-23T20:00:00Z")],
  }));
  await sync(ipad, server, "P");
  await sync(ipad, server, "P");
  assert.equal(server.tables.child_nights.length, 2);
  assert.deepEqual(server.tables.child_notes.map((n: { day: number }) => n.day), [20800]);
  assert.equal(on(ipad, () => loadDevice().children[0].notes.length), 2, "kept on the device");
});

test("an 11th child the account refuses stays on the device and is never taken for a removal", async () => {
  const server = new FakeServer();
  const ipad = new FakeStorage();
  on(ipad, () => {
    save({ child: { name: "Kid 0", buddy: "pip" }, progress: {}, nights: [], wool: {}, notes: [] });
    const extra = Array.from({ length: 10 }, (_, i) => ({ id: `k${i + 1}`, name: `Kid ${i + 1}`, buddy: "pip" as const, progress: {}, nights: [], wool: {}, notes: [], revs: {}, profileRev: 1 }));
    saveDevice({ ...loadDevice(), children: [...loadDevice().children, ...extra] });
  });
  await sync(ipad, server, "P");
  await sync(ipad, server, "P");
  assert.equal(kids(server, "P").length, 10);
  assert.equal(on(ipad, () => loadDevice().children.length), 11);
});

test("regression #12: a device that can't save anything sends nothing", async () => {
  const server = new FakeServer();
  const ipad = new FakeStorage();
  ipad.setItem("dotbit:ten-minutes:v1", JSON.stringify({ child: { name: "Mina", buddy: "pip" }, progress: {}, nights: [20800] }));
  ipad.failWrites = true;
  await sync(ipad, server, "P");
  await sync(ipad, server, "P");
  assert.equal(kids(server, "P").length, 0);
  ipad.failWrites = false;
  await sync(ipad, server, "P");
  await sync(ipad, server, "P");
  assert.equal(kids(server, "P").length, 1);
});

test("signed out, a sync does nothing at all", async () => {
  const server = new FakeServer();
  const ipad = new FakeStorage();
  on(ipad, () => save({ child: { name: "Mina", buddy: "pip" }, progress: {}, nights: [20800], wool: {}, notes: [] }));
  const before = ipad.getItem("dotbit:device:v2");
  await sync(ipad, server, null);
  assert.equal(ipad.getItem("dotbit:device:v2"), before);
  assert.equal(server.tables.children.length, 0);
});

test("a removal stays removed: removeChild then sync deletes it from the account", async () => {
  const server = new FakeServer();
  const ipad = new FakeStorage();
  on(ipad, () => save({ child: { name: "Mina", buddy: "pip" }, progress: {}, nights: [20800], wool: {}, notes: [] }));
  await sync(ipad, server, "P");
  on(ipad, () => saveDevice(removeChild(loadDevice(), loadDevice().children[0].id)));
  await sync(ipad, server, "P");
  assert.equal(server.tables.children.length, 0);
  assert.equal(server.tables.child_nights.length, 0);
});
