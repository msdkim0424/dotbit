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

test("around New Year a card can go to Grandma, but not instead of the first reminder or a night worth showing", () => {
  const all = { remind: true, save: true, install: true };
  const on = (date: string) => [1, 2, 3, 5, 9, 25].map((nights) => nextStep(nights, all, date));
  assert.deepEqual(on("2027-01-01"), ["remind", "card", "picture", "card", "card", "picture"]);
  assert.deepEqual(on("2027-02-07"), on("2027-01-01"));
  for (const date of ["2026-12-31", "2027-01-03", "2027-02-04", "2027-02-08", "2028-01-01", ""]) {
    assert.deepEqual(on(date), ["remind", "remind", "picture", "chart", null, "picture"], date);
  }
});

test("what is done isn't offered again", () => {
  assert.deepEqual(offers(false, true, true).slice(0, 7), ["save", "save", "picture", "save", "chart", "save", "picture"]);
  assert.deepEqual(offers(false, false, true).slice(0, 7), ["install", "install", "picture", "install", "chart", "install", "picture"]);
  assert.deepEqual(offers(true, false, false).slice(0, 7), ["remind", "remind", "picture", "remind", "chart", "remind", "picture"]);
  assert.deepEqual(offers(false, false, false).slice(0, 7), [null, null, "picture", null, "chart", null, "picture"]);
});
