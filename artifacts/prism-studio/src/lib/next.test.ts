import assert from "node:assert/strict";
import { test } from "node:test";
import { nextStep } from "./next.ts";

const offers = (remind: boolean, save: boolean, install: boolean) => Array.from({ length: 30 }, (_, n) => nextStep(n + 1, { remind, save, install }));
const later = (all: ReturnType<typeof offers>) => all.flatMap((what, i) => (i > 6 && what ? [`${i + 1} ${what}`] : []));

test("one thing a night, and after the first week a picture now and then, and a chart for every new coat", () => {
  const signedIn = offers(true, false, true);
  assert.deepEqual(signedIn.slice(0, 7), ["remind", "remind", "picture", "install", "chart", "install", "picture"]);
  assert.deepEqual(later(signedIn), ["14 picture", "25 picture", "26 chart"]);
});

test("beads that are only on this device are said to be, now and then, until they are safe", () => {
  const guest = offers(true, true, true);
  assert.deepEqual(guest.slice(0, 7), ["remind", "remind", "picture", "save", "chart", "save", "picture"]);
  assert.deepEqual(later(guest), ["10 save", "14 picture", "20 save", "25 picture", "26 chart", "30 save"]);
});

test("what is done isn't offered again", () => {
  assert.deepEqual(offers(false, true, true).slice(0, 7), ["save", "save", "picture", "save", "chart", "save", "picture"]);
  assert.deepEqual(offers(false, false, true).slice(0, 7), ["install", "install", "picture", "install", "chart", "install", "picture"]);
  assert.deepEqual(offers(true, false, false).slice(0, 7), ["remind", "remind", "picture", "remind", "chart", "remind", "picture"]);
  assert.deepEqual(offers(false, false, false).slice(0, 7), [null, null, "picture", null, "chart", null, "picture"]);
});
