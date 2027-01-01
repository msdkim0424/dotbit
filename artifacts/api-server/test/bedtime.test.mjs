// The reminder for a grown-up's calendar (no database needed).
import { test } from "node:test";
import assert from "node:assert/strict";
import { bedtime } from "../src/lib/bedtime.ts";

test("every night at the same time by the clock on the wall, for ten minutes", () => {
  const event = bedtime("20270102", "1930");
  for (const line of ["DTSTART:20270102T193000", "DTEND:20270102T194000", "RRULE:FREQ=DAILY", "TRIGGER:PT0M", "URL:https://kids.fivestudy.com/play"]) {
    assert.ok(event.includes(`\r\n${line}\r\n`), line);
  }
  assert.ok(event.startsWith("BEGIN:VCALENDAR\r\n") && event.endsWith("END:VCALENDAR\r\n"));
  assert.ok(!/[^\r]\n/.test(event), "a calendar wants both ends of a line");
});

test("ten minutes can go past midnight, into the next year", () => {
  assert.match(bedtime("20271231", "2355"), /DTEND:20280101T000500/);
});

test("asking again is the same event, so nobody is reminded twice a night", () => {
  const id = (event) => /\r\nUID:(.+)\r\n/.exec(event)[1];
  assert.equal(id(bedtime("20270102", "1930")), id(bedtime("20270310", "2000")));
});

test("for one of Nora's friends it is three nights, with the way back to that one", () => {
  const event = bedtime("20270102", "1930", "deb");
  for (const line of ["RRULE:FREQ=DAILY;COUNT=3", "URL:https://kids.fivestudy.com/play#deb", "DESCRIPTION:https://kids.fivestudy.com/play#deb"]) {
    assert.ok(event.includes(`\r\n${line}\r\n`), line);
  }
  for (const other of ["nora", "Deb", "", "deb\r\nX:1"]) assert.equal(bedtime("20270102", "1930", other), null, other);
});

test("nothing but a day and a time", () => {
  for (const [from, at] of [["20270230", "1930"], ["20271301", "1930"], ["20270102", "2460"], ["20270102", "930"], ["2027-01-02", "1930"], ["20270102\r\nX:1", "1930"], ["", ""]]) {
    assert.equal(bedtime(from, at), null, `${from} ${at}`);
  }
});
