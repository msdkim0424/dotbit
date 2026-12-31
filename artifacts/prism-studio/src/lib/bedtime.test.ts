import assert from "node:assert/strict";
import { test } from "node:test";
import { beganAt, clock, reminderLink, USUAL } from "./bedtime.ts";

const ANDROID = "Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Mobile Safari/537.36";

test("the time is when tonight began, to the quarter of an hour", () => {
  const at = (hours: number, minutes: number) => beganAt(new Date(2027, 0, 1, hours, minutes));
  assert.equal(at(19, 41), 19 * 60 + 30);
  assert.equal(at(19, 30), 19 * 60 + 15);
  assert.equal(at(20, 9), 20 * 60);
  // Past midnight, it began the day before.
  assert.equal(at(0, 2), 23 * 60 + 45);
  assert.equal(at(0, 9), 0);
  assert.equal(clock(USUAL).replace(/\s/g, " "), "7:30 PM");
});

test("on Android it opens Google Calendar with ten minutes every day, from the next time it is that late", () => {
  const link = (now: Date) => new URL(reminderLink(USUAL, now, ANDROID)).searchParams;
  const early = link(new Date(2026, 11, 31, 12, 0));
  assert.equal(early.get("dates"), "20261231T193000/20261231T194000");
  assert.equal(early.get("recur"), "RRULE:FREQ=DAILY");
  assert.equal(link(new Date(2026, 11, 31, 19, 41)).get("dates"), "20270101T193000/20270101T194000");
  const late = new URL(reminderLink(23 * 60 + 55, new Date(2026, 11, 31, 12, 0), ANDROID)).searchParams;
  assert.equal(late.get("dates"), "20261231T235500/20270101T000500");
});
