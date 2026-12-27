import assert from "node:assert/strict";
import { test } from "node:test";
import { accountDeletionWords, listNames, parkedNotice, pendingNotice } from "./safety.ts";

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
