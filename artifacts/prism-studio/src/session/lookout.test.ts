import assert from "node:assert/strict";
import { test } from "node:test";
import { type HabitOf, NAMES } from "../landing/friends.ts";
import * as E from "./engine.ts";
import { parentNote } from "./lines.ts";
import { answer, dealTurn, foundOut, HABIT, type Looking, looking, news, sawIn, sawTonight, total } from "./lookout.ts";
import type { SavedNote, StoredChild } from "./store.ts";

function seeded(seed: number): E.Rng {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
type Child = (item: E.Item) => E.Diagnosis;
/** Knows everything, and never does what Nora looks for. */
const sure: Child = () => ({ correct: true, finding: "count-on" });
/** Knows everything, and does it every time it can be done. */
const does = (who: HabitOf): Child => (item) => {
  if (!HABIT[who].could(item)) return sure(item);
  const finding = HABIT[who].shows[0];
  return { correct: finding === "count-all", finding };
};
/** Can't do any of it yet. */
const lost: Child = () => ({ correct: false, finding: "other" });

const at = (day: number) => new Date(Date.UTC(2027, 0, 1) + day * 86400000).toISOString();
/** Nights in a row with a pretend child, while Nora looks for `who`. */
function play(child: Child, nights: number, who: HabitOf | null, { progress = {}, seed = 7 }: { progress?: E.Progress; seed?: number } = {}) {
  const rng = seeded(seed);
  const notes: SavedNote[] = [];
  const logs: E.LogEntry[][] = [];
  const look = who && { who, at: Date.parse(at(0)) - 1 };
  for (let day = 0; day < nights; day++) {
    const on = looking({ look, notes }, day);
    const log: E.LogEntry[] = [];
    E.SESSION_PLAN.forEach((_, id) => {
      const { item, comeback } = dealTurn(id, progress, log, day, on?.on ? on.who : null, rng);
      const d = child(item);
      const saw = on?.on ? sawIn(on.who, item, d.finding) : undefined;
      progress = { ...progress, [item.skill]: E.applyResult(progress[item.skill], { day, ok: d.correct, finding: d.finding }) };
      log.push({ skill: item.skill, key: E.itemKey(item), ok: d.correct, finding: d.finding, comeback, ...(saw && { saw }) });
    });
    const note = parentNote({ child: "Ida", minutes: 9, log, gained: [], addedBefore: null, ...(on?.on && { look: sawTonight("Ida", on, log, day) }) });
    notes.push({ ...note, day, at: at(day) });
    logs.push(log);
  }
  return { progress, notes, logs, look: looking({ look, notes }, nights - 1) };
}
const strong = play(sure, 14, null).progress;
const text = (note: SavedNote) => note.points[0].text.replaceAll("\u00a0", " ");

test("three nights of looking give the true answer, for a beginner and for a child who knows a lot", () => {
  for (const who of NAMES) {
    for (const progress of [{}, strong]) {
      for (let seed = 1; seed <= 12; seed++) {
        const yes = play(does(who), 3, who, { progress, seed });
        const { chances, did } = total(yes.look!.nights);
        assert.ok(chances >= 9, `${who}: ${chances} chances in three nights`);
        assert.equal(did, chances, who);
        assert.equal(answer(yes.look!)[0], "Yes, often.");
        const no = play(sure, 3, who, { progress, seed });
        assert.ok(total(no.look!.nights).chances >= 9, who);
        assert.equal(answer(no.look!)[0], "No.");
      }
    }
  }
});

test("the night is as long as ever, and the other subjects are left alone", () => {
  for (const who of NAMES) {
    const { logs } = play(does(who), 3, who);
    for (const log of logs) {
      assert.deepEqual(log.map((e) => E.strandOf(e.skill)), E.SESSION_PLAN);
      assert.ok(log.every((e) => !e.saw || E.strandOf(e.skill) === HABIT[who].strand || who === "deb"), who);
      assert.equal(new Set(log.map((e) => e.key)).size, log.length, `${who}: nothing comes twice in a night`);
    }
  }
});

test("looking never holds a child back", () => {
  const far = (progress: E.Progress) => E.LADDERS.math.length + E.LADDERS.read.length - (["math", "read"] as const)
    .map((s) => E.LADDERS[s].length - 1 - E.topSolid(s, progress)).reduce((a, b) => a + b);
  for (const who of NAMES) {
    for (let seed = 1; seed <= 6; seed++) {
      const without = far(play(sure, 6, null, { seed }).progress);
      const looked = far(play(sure, 6, who, { seed }).progress);
      assert.ok(looked >= without - 2, `${who}: ${looked} rungs, ${without} without`);
    }
    // One who can't do any of it yet is back on what they can learn when she stops.
    const { progress } = play(lost, 5, who);
    assert.equal(E.topSolid("math", progress), -1);
    const next = play(sure, 1, null, { progress }).logs[0];
    assert.ok(next.some((e) => E.LADDERS[E.strandOf(e.skill)].indexOf(e.skill) <= 1), who);
  }
});

const night = (day: number, n: number, chances: number, did: number, who: HabitOf = "deb"): SavedNote =>
  ({ headline: "", day, at: at(day), points: [{ label: "", text: "", saw: { who, night: n, chances, did } }] });
const three = [night(10, 1, 3, 2), night(11, 2, 3, 1), night(13, 3, 3, 2)];
const asked: StoredChild["look"] = { who: "deb", at: Date.parse(at(10)) - 1 };

test("she looks on three nights, and again two weeks later if it happened", () => {
  assert.equal(looking({ look: undefined, notes: [] }, 10), null);
  assert.deepEqual(looking({ look: asked, notes: [] }, 10), { who: "deb", nights: [], before: null, on: true });
  assert.equal(looking({ look: asked, notes: three.slice(0, 2) }, 12)!.on, true);
  assert.equal(looking({ look: asked, notes: three }, 13)!.on, true, "playing again on the third night");
  assert.equal(looking({ look: asked, notes: three }, 14)!.on, false);
  assert.equal(looking({ look: asked, notes: three }, 26)!.on, false);
  const again = looking({ look: asked, notes: three }, 27)!;
  assert.deepEqual([again.on, again.nights.length, again.before!.length], [true, 0, 3]);
  const half = looking({ look: asked, notes: [...three, night(27, 1, 3, 0)] }, 28)!;
  assert.deepEqual([half.on, half.nights.length, half.before!.length], [true, 1, 3]);
  // It didn't happen: there is an answer, and after two weeks nothing more to say.
  const no = [night(10, 1, 3, 0), night(11, 2, 3, 1), night(13, 3, 3, 0)];
  assert.equal(looking({ look: asked, notes: no }, 26)!.nights.length, 3);
  assert.equal(looking({ look: asked, notes: no }, 27), null);
});

test("there is someone to tell on the night she knows, if it is so", () => {
  const no = [night(10, 1, 3, 0), night(11, 2, 3, 1), night(13, 3, 3, 0)];
  assert.deepEqual([12, 13, 14].map((day) => foundOut({ look: asked, notes: three.filter((n) => n.day <= day) }, day)), [null, "deb", null]);
  assert.equal(foundOut({ look: asked, notes: no }, 13), null);
  assert.equal(foundOut({ look: null, notes: three }, 13), null);
});

test("asking for nothing, for something else, or on another device", () => {
  assert.equal(looking({ look: null, notes: three }, 14), null);
  assert.deepEqual(looking({ look: { who: "hank", at: Date.parse(at(14)) }, notes: three }, 14), { who: "hank", nights: [], before: null, on: true });
  // Another device knows it from the notes alone, and the nights go on.
  assert.equal(looking({ look: undefined, notes: three.slice(0, 1) }, 11)!.nights.length, 1);
  // The same again: from the first night, next to what it was.
  const same = looking({ look: { who: "deb", at: Date.parse(at(14)) }, notes: three }, 14)!;
  assert.deepEqual([same.nights.length, same.before!.length], [0, 3]);
  // Played twice in one night: one night.
  const twice = looking({ look: asked, notes: [night(10, 1, 3, 1), { ...night(10, 1, 2, 2), at: at(10.02) }] }, 10)!;
  assert.deepEqual(twice.nights, [{ day: 10, night: 1, chances: 5, did: 3 }]);
});

test("what the note says, night by night", () => {
  const { notes } = play(does("deb"), 3, "deb");
  assert.equal(notes[0].points[0].label, "Does Ida mix up b and\u00a0d?");
  assert.equal(text(notes[0]), "b or d came up 3 times tonight. Every time, Ida mixed them up. Two nights to go.");
  assert.match(text(notes[2]), /^Yes, often\. In three nights: (\d+) of \1 times with b or d\. Nora looks again in two weeks\.$/);
  // One thing to try a night, as on Deb's page, and nothing else about letters turned round.
  assert.deepEqual(notes.map((n) => n.points.find((p) => p.label === "Try this tomorrow")!.text.split(".")[0]),
    ["One letter at a time", "Write it big", "The bat, then the ball"]);
  assert.ok(notes.every((n) => !n.points.some((p) => p.label === "Still tricky")));
  assert.equal(text(play(sure, 1, "hank").notes[0]), "3 problems tonight, and Ida never counted everything from one. Two nights to go.");
  assert.match(text(play(sure, 1, "jeff").notes[0]), /^\d+ things to count tonight, and Ida never answered before counting\./);
  // Went to bed after one puzzle
  const none = sawTonight("Ida", { who: "deb", nights: [], before: null, on: true }, [], 10);
  assert.equal(none.point.saw, undefined);
});

test("the answer is a word and the numbers, and the second time it says what has changed", () => {
  const nights = (...did: number[]) => did.map((d, i) => ({ day: 20 + i, night: i + 1, chances: 3, did: d }));
  const say = (now: number[], before: number[] | null = null) =>
    answer({ who: "hank", nights: nights(...now), before: before && nights(...before) }).join(" ").replaceAll("\u00a0", " ");
  assert.equal(say([0, 0, 0]), "No. In three nights: none of 9 problems.");
  assert.equal(say([0, 1, 0]), "Hardly ever. In three nights: 1 of 9 problems.");
  assert.equal(say([1, 1, 1]), "Sometimes. In three nights: 3 of 9 problems.");
  assert.equal(say([2, 1, 2]), "Yes, often. In three nights: 5 of 9 problems.");
  assert.equal(say([0, 0, 0], [3, 2, 2]), "Not anymore. In three nights: none of 9 problems. Last time it was 7 of 9.");
  assert.equal(say([1, 1, 1], [3, 2, 2]), "Less than last time. In three nights: 3 of 9 problems. Last time it was 7 of 9.");
  assert.equal(say([2, 2, 2], [2, 2, 3]), "As often as last time. In three nights: 6 of 9 problems. Last time it was 7 of 9.");
  const look: Looking = { who: "hank", nights: [], before: nights(3, 2, 2), on: true };
  assert.deepEqual(news(look), ["Nora is looking again.", "Three nights to go.", "Last time it was 7 of 9 problems."]);
  assert.deepEqual(news({ ...look, before: null }), ["Nora is looking.", "Three nights to go."]);
  assert.deepEqual(news({ ...look, nights: nights(1, 2) }), ["Nora is looking.", "One night to go."]);
});
