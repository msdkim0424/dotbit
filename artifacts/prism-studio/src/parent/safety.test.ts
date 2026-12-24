import assert from "node:assert/strict";
import { test } from "node:test";
import { accountDeletionWords, listNames, parkedNotice, pendingNotice, unsentReason, type UnsentInput } from "./safety.ts";

const clean: UnsentInput = { sync: "idle", lastSynced: 1, deletedIds: [], wipePending: false, children: [{ synced: true }] };

test("removing from this device waits until everything is in the account", () => {
  assert.equal(unsentReason(clean), null);
  assert.match(unsentReason({ ...clean, sync: "syncing" })!, /syncing/i);
  assert.match(unsentReason({ ...clean, sync: "offline" })!, /offline/);
  assert.match(unsentReason({ ...clean, sync: "error" })!, /didn't finish/);
  assert.match(unsentReason({ ...clean, lastSynced: 0 })!, /first sync/);
  assert.match(unsentReason({ ...clean, deletedIds: ["x"] })!, /deletion/);
  assert.match(unsentReason({ ...clean, wipePending: true })!, /deletion/);
  assert.match(unsentReason({ ...clean, accountDeletePending: true })!, /account is still being deleted/);
  assert.match(unsentReason({ ...clean, children: [{ synced: true }, {}] })!, /added here/);
});

test("names read like a sentence", () => {
  assert.equal(listNames([]), "");
  assert.equal(listNames(["Mina"]), "Mina");
  assert.equal(listNames(["Mina", "Theo"]), "Mina and Theo");
  assert.equal(listNames(["Mina", "Theo", "Ada"]), "Mina, Theo and Ada");
});

test("parked families get one notice, or none", () => {
  assert.equal(parkedNotice([]), null);
  assert.match(parkedNotice([{ children: [{ name: "Ana" }] }])!, /^Ana is from another parent's account\. It's kept .* until that parent signs in/);
  assert.match(parkedNotice([{ children: [{ name: "Ana" }, { name: "Leo" }] }, { children: [{ name: "Kai" }] }])!,
    /^Ana, Leo and Kai are .* They're kept .* until those parents sign in/);
});

test("account deletion names what goes", () => {
  const words = accountDeletionWords("p@example.com", ["Mina", "Theo"]);
  assert.match(words, /p@example\.com/);
  assert.match(words, /Mina and Theo, all their progress and every nightly note/);
  assert.match(words, /can't be undone/);
  assert.match(accountDeletionWords(undefined, []), /everything saved in it/);
});

test("a queued deletion explains itself", () => {
  assert.equal(pendingNotice({ family: false, account: false }), null);
  assert.match(pendingNotice({ family: true, account: false })!, /deleted from your account as soon as this device is back online/);
  // An account deletion covers the family too: one notice, about the account.
  assert.match(pendingNotice({ family: true, account: true })!, /^Your account will be deleted as soon as this device is back online/);
});
