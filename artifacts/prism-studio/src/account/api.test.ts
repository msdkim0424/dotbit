// account/api.ts and account/sync.ts as the screens use them, against the fake account.
// One device per test file process; each test signs in fresh and starts from an empty device.
import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error: a plain JS test kit
import { FakeServer, FakeStorage, loadApp, note, signIn, useDevice, wait } from "./testkit/harness.mjs";

const { api, sync } = await loadApp();

async function fresh(uid: string | null = "P") {
  await sync.settle();
  const device = new FakeStorage();
  useDevice(device);
  const server = new FakeServer();
  signIn(server, uid);
  await sync.settle();
  return { device, server };
}
const passes = (server: InstanceType<typeof FakeServer>) => server.calls.filter((c: string) => c === "select:children").length;

test("regression #1: a screen that re-reads on every device change doesn't keep the sync running", async () => {
  const { server } = await fresh();
  await api.saveChild({ name: "Mina", buddy: "pip" });
  const states: string[] = [];
  const offState = api.onSyncState((s: string) => states.push(s));
  // What /parent does on every change, plus the worst case: a screen that asks for a sync.
  const offA = api.onDeviceChange(() => void api.listChildren({ sync: false }));
  const offB = api.onDeviceChange(() => void api.listChildren());
  const offC = api.onDeviceChange(() => void api.syncNow().catch(() => {}));
  const before = passes(server);
  await api.syncNow();
  await wait(200);
  offA();
  offB();
  offC();
  offState();
  const ran = passes(server) - before;
  assert.ok(ran <= 2, `${ran} passes`);
  assert.equal(api.syncState(), "idle");
  assert.equal(states.at(-1), "idle");
});

test("regression #1b: deleting a child resolves while a screen listens to the device", async () => {
  const { server } = await fresh();
  const mina = await api.saveChild({ name: "Mina", buddy: "pip" });
  await api.syncNow();
  const off = api.onDeviceChange(() => void api.listChildren());
  const done = await Promise.race([api.deleteChild(mina.id).then(() => "done"), wait(2000).then(() => "stuck")]);
  off();
  assert.equal(done, "done");
  assert.equal(server.tables.children.length, 0);
});

test("regression #4: 'delete everything' wins over a sync already running", async () => {
  const { device, server } = await fresh();
  await api.saveChild({ name: "Mina", buddy: "pip" });
  await api.syncNow();
  await api.saveChild({ name: "Leo", buddy: "bibo" });
  // A sync pulls; while it waits, the parent deletes everything.
  let deleting: Promise<void> | undefined;
  server.hooks["select:children"] = () => {
    server.hooks = {};
    deleting = api.deleteFamilyData();
  };
  await api.syncNow().catch(() => {});
  await deleting;
  await wait(50);
  assert.deepEqual(server.tables.children, []);
  assert.deepEqual(api.loadDevice().children, []);
  await api.syncNow();
  assert.deepEqual(server.tables.children, [], "nothing comes back on the next sync");
  assert.deepEqual(api.loadDevice().children, []);
  assert.equal(device.getItem("dotbit:ten-minutes:v1"), null);
});

test("regression #4b: 'delete everything' offline is sent at the next sync, even after another parent signed in", async () => {
  const { server } = await fresh();
  await api.saveChild({ name: "Mina", buddy: "pip" });
  await api.syncNow();
  server.offline = true;
  await assert.rejects(api.deleteFamilyData());
  assert.deepEqual(api.loadDevice().children, []);
  assert.equal(api.loadDevice().wipePending, true);
  server.offline = false;
  signIn(server, "Q");
  await api.syncNow();
  assert.equal(server.tables.children.length, 1, "Q can't wipe P's account");
  signIn(server, "P");
  await api.syncNow();
  assert.equal(server.tables.children.length, 0);
});

test("regression #7: removing a child removes every key kept for them, including the old save", async () => {
  const { device } = await fresh(null);
  device.setItem("dotbit:ten-minutes:v1", JSON.stringify({ child: { name: "Mina", buddy: "pip" }, progress: {}, nights: [20800] }));
  const [mina] = await api.listChildren({ sync: false });
  await api.saveChild({ name: "Leo", buddy: "bibo" });
  const leo = (await api.listChildren({ sync: false })).find((c: { name: string }) => c.name === "Leo")!;
  device.setItem("dotbit:ten-minutes:tonight:v1", JSON.stringify({ v: 1, child: mina.id, log: [] }));
  device.setItem(`dotbit:number-stairs:best:${mina.id}`, "12");
  device.setItem("dotbit:number-stairs:best:Mina", "9");
  device.setItem(`dotbit:number-stairs:best:${leo.id}`, "4");
  device.setItem("dotbit:parent:selected", mina.id);
  await api.deleteChild(mina.id);
  for (const k of ["dotbit:ten-minutes:v1", "dotbit:ten-minutes:tonight:v1", `dotbit:number-stairs:best:${mina.id}`, "dotbit:number-stairs:best:Mina", "dotbit:parent:selected"]) {
    assert.equal(device.getItem(k), null, k);
  }
  assert.equal(device.getItem(`dotbit:number-stairs:best:${leo.id}`), "4", "the sibling's keys stay");
  await api.deleteFamilyData();
  assert.equal(device.getItem(`dotbit:number-stairs:best:${leo.id}`), null);
});

test("regression #7b: deleting the account removes the sign-in and everything in it", async () => {
  const { server } = await fresh();
  await api.saveChild({ name: "Mina", buddy: "pip" });
  await api.syncNow();
  await api.deleteAccount();
  assert.equal(server.users.has("P"), false);
  assert.equal(server.tables.children.length, 0);
  assert.deepEqual(api.loadDevice().children, []);
});

test("deleting the account offline: the children never come back, the UI hears it's pending, and it's sent later", async () => {
  const { server } = await fresh();
  await api.saveChild({ name: "Mina", buddy: "pip" });
  await api.syncNow();
  server.offline = true;
  const err = await api.deleteAccount().then(() => null, (e: unknown) => e);
  assert.ok(err instanceof api.DeletionPending, `got ${err}`);
  assert.deepEqual(api.pendingDeletions(), { account: true, family: true });
  assert.deepEqual(api.loadDevice().children, []);
  // Still offline: a sync fails without bringing anyone back.
  await api.syncNow().catch(() => {});
  assert.deepEqual(api.loadDevice().children, []);
  // Back online: the next sync deletes the account before it pulls anything, and signs out.
  server.offline = false;
  const before = server.calls.length;
  await api.syncNow();
  assert.equal(server.users.has("P"), false);
  assert.equal(server.tables.children.length, 0);
  assert.deepEqual(api.loadDevice().children, []);
  assert.equal(server.calls.slice(before).includes("select:children"), false, "nothing pulled from a deleted account");
  assert.deepEqual(api.pendingDeletions(), { account: false, family: false });
  assert.equal(globalThis.__signedOut, true);
});

test("a pending account deletion survives another parent signing in, and only goes to its own account", async () => {
  const { server } = await fresh();
  await api.saveChild({ name: "Mina", buddy: "pip" });
  await api.syncNow();
  server.offline = true;
  await api.deleteAccount().catch(() => {});
  server.offline = false;
  globalThis.__signedOut = false;
  signIn(server, "Q");
  await api.syncNow();
  assert.equal(server.users.has("P"), true, "Q can't delete P's account");
  assert.equal(server.users.has("Q"), true);
  assert.equal(globalThis.__signedOut, false);
  signIn(server, "P");
  await api.syncNow();
  assert.equal(server.users.has("P"), false);
  assert.equal(server.tables.children.length, 0);
});

test("'delete everything' offline tells the UI it's pending too", async () => {
  const { server } = await fresh();
  await api.saveChild({ name: "Mina", buddy: "pip" });
  await api.syncNow();
  server.offline = true;
  const err = await api.deleteFamilyData().then(() => null, (e: unknown) => e);
  assert.ok(err instanceof api.DeletionPending);
  assert.deepEqual(api.pendingDeletions(), { account: false, family: true });
});

// QA round 2, finding 1: coming back online didn't sync.
function autoSync(opts: { signedIn?: boolean } = {}) {
  const win = new EventTarget();
  const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
  let now = 1_000_000;
  const stop = sync.installAutoSync(win, doc, { now: () => now, signedIn: () => opts.signedIn ?? true });
  return {
    online: () => win.dispatchEvent(new Event("online")),
    visible: () => doc.dispatchEvent(new Event("visibilitychange")),
    advance: (ms: number) => (now += ms),
    stop,
  };
}

test("QA2 #1: a night played offline is sent when the browser comes back online, with no reload or new change", async () => {
  const { server } = await fresh();
  const mina = await api.saveChild({ name: "Mina", buddy: "pip" });
  await api.syncNow();
  const auto = autoSync();
  server.offline = true;
  const { updateChild } = await import("../session/store.ts");
  updateChild(mina.id, (c: { nights: number[] }) => ({ nights: [...c.nights, 20812], notes: [note(20812, "2026-12-24T20:00:00Z")] }));
  await api.syncNow().catch(() => {});
  assert.notEqual(api.syncState(), "idle");
  server.offline = false;
  auto.online();
  await wait(100);
  await sync.settle();
  auto.stop();
  assert.equal(server.tables.child_nights.length, 1);
  assert.equal(server.tables.child_notes.length, 1);
  assert.equal(api.syncState(), "idle");
});

test("QA2 #1: back in view after a failed sync, it tries again, waiting longer after each failure", async () => {
  const { server } = await fresh();
  await api.saveChild({ name: "Mina", buddy: "pip" });
  const auto = autoSync();
  server.offline = true;
  await api.syncNow().catch(() => {});
  const pulls = () => server.calls.length;
  // Seen again at once: too soon after the failure, nothing is sent.
  let before = pulls();
  auto.visible();
  await wait(50);
  assert.equal(pulls(), before, "no retry inside the first 5 s");
  // After 5 s: one retry, which fails again (still offline).
  auto.advance(5_000);
  auto.visible();
  await wait(50);
  await sync.settle();
  assert.ok(pulls() > before, "retried after the wait");
  // The next wait is longer: 5 s more is not enough, 10 s is.
  before = pulls();
  auto.advance(5_000);
  auto.visible();
  await wait(50);
  assert.equal(pulls(), before, "second wait is longer");
  auto.advance(5_000);
  server.offline = false;
  auto.visible();
  await wait(100);
  await sync.settle();
  auto.stop();
  assert.equal(server.tables.children.length, 1);
  assert.equal(api.syncState(), "idle");
  // Once it worked, being seen again doesn't sync again.
  before = pulls();
  const again = autoSync();
  again.visible();
  await wait(50);
  again.stop();
  assert.equal(pulls(), before);
});

test("QA2 #1: a flaky connection can't keep the sync busy, and the reconnect can't start the endless loop", async () => {
  const { server } = await fresh();
  await api.saveChild({ name: "Mina", buddy: "pip" });
  await api.syncNow();
  const auto = autoSync();
  const off = api.onDeviceChange(() => void api.listChildren());
  const before = passes(server);
  // Twenty quick "online" and "visible" events in a row.
  for (let i = 0; i < 20; i++) {
    auto.online();
    auto.visible();
  }
  await wait(200);
  await sync.settle();
  off();
  auto.stop();
  assert.ok(passes(server) - before <= 2, `${passes(server) - before} passes`);
  assert.equal(api.syncState(), "idle");
});

test("QA2 #1: signed out, coming back online sends nothing", async () => {
  const { server } = await fresh(null);
  await api.saveChild({ name: "Mina", buddy: "pip" });
  const auto = autoSync({ signedIn: false });
  auto.online();
  auto.visible();
  await wait(50);
  auto.stop();
  assert.deepEqual(server.calls, []);
});

test("regression #15: no birth year anywhere", async () => {
  await fresh(null);
  const c = await api.saveChild({ name: "Mina", buddy: "pip", birthYear: 2020 } as never);
  assert.deepEqual(Object.keys(c).sort(), ["buddy", "id", "name"]);
  assert.equal(JSON.stringify(api.loadDevice()).includes("birth"), false);
});

test("regression #16: sign out can remove the family from this device, only once it is safe in the account", async () => {
  const { server } = await fresh();
  const mina = await api.saveChild({ name: "Mina", buddy: "pip" });
  await api.syncNow();
  // Something new that isn't in the account yet, and the account can't be reached: nothing is removed.
  const { updateChild } = await import("../session/store.ts");
  updateChild(mina.id, (c: { nights: number[] }) => ({ nights: [...c.nights, 20812], notes: [note(20812, "2026-12-24T20:00:00Z")] }));
  server.offline = true;
  await assert.rejects(api.signOut({ forgetDevice: true }));
  assert.equal(api.loadDevice().children.length, 1);
  server.offline = false;
  await api.signOut({ forgetDevice: true });
  assert.deepEqual(api.loadDevice().children, []);
  assert.equal(server.tables.child_nights.length, 1, "tonight reached the account first");
});

test("reads with { sync: false } never reach the account", async () => {
  const { server } = await fresh();
  await api.saveChild({ name: "Mina", buddy: "pip" });
  await sync.settle();
  const before = server.calls.length;
  await api.listChildren({ sync: false });
  await api.loadChildData("x", { sync: false });
  assert.equal(server.calls.length, before);
});
