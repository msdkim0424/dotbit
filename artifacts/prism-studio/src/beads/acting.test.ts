// The poses an animal goes through are springs and timers: easy to break in a way nobody sees until it is on a screen.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Actor, type Cue } from "./acting.ts";
import { nameOf, castBeads, type Who } from "./cast.ts";
import { noraBeads, WOOL_BEADS } from "./nora.ts";
import { ASLEEP, AWAKE, type Pose } from "./pose.ts";

const EVERYBODY: Who[] = ["nora", "pip", "mochi", "bibo", "lumi"];
/** Always the same numbers, so a failure happens again. */
const dice = (n: number) => () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
function play(actor: Actor, seconds: number, cue: Cue, each: (p: Pose) => void = () => {}): Pose {
  let pose = AWAKE;
  for (let t = 0; t < seconds; t += 1 / 60) each((pose = actor.step(1 / 60, cue)));
  return pose;
}

test("every name can be read in the first weeks: one vowel sound, no silent letters", () => {
  assert.deepEqual(EVERYBODY.map(nameOf), ["Nora", "Jeff", "Deb", "Hank", "Viv"]);
});

test("nobody flies apart, whatever they are told", () => {
  for (const who of EVERYBODY) {
    const actor = new Actor("idle", 1, dice(who.length));
    for (const mood of ["idle", "speaking", "listening", "celebrating", "asleep", "idle", "asleep", "celebrating"] as const) {
      play(actor, 9, { mood, tired: 1 }, (p) => {
        assert.ok(Math.abs(p.squash) < 0.35 && Math.abs(p.tilt) < 0.4 && Math.abs(p.lean) < 0.3, JSON.stringify(p));
        assert.ok(p.hop >= 0 && p.hop < 4 && Math.abs(p.headX) < 2.5 && Math.abs(p.headY) < 4, JSON.stringify(p));
        assert.ok(p.bubble >= 0 && p.bubble < 4, JSON.stringify(p));
      });
    }
  }
});

test("falling asleep starts with a yawn, and ends lying down with a bubble", () => {
  const actor = new Actor("idle", 1, dice(3));
  play(actor, 1, { mood: "idle" });
  let widest = 0;
  play(actor, 2, { mood: "asleep" }, (p) => (widest = Math.max(widest, p.yawn)));
  assert.ok(widest > 0.95);
  const pose = play(actor, 6, { mood: "asleep" });
  assert.ok(pose.lid > 0.95 && pose.lie > 0.95 && pose.bubble > 1.5);
});

test("someone already asleep doesn't yawn first", () => {
  const actor = new Actor("asleep", 1, dice(5));
  play(actor, 3, { mood: "asleep" }, (p) => assert.ok(p.yawn === 0 && p.lid > 0.95 && p.lie > 0.9));
});

test("woken up: the bubble bursts at once, and the eyes are open within half a second", () => {
  const actor = new Actor("asleep", 1, dice(7));
  assert.ok(play(actor, 4, { mood: "asleep", snore: 4.6 }).bubble > 4);
  assert.equal(actor.step(1 / 60, { mood: "idle" }).bubble, 0);
  assert.ok(actor.drops.length > 5);
  assert.ok(play(actor, 0.5, { mood: "idle" }).lid < 0.1);
  play(actor, 1, { mood: "idle" });
  assert.equal(actor.drops.length, 0);
});

test("the same beads in every pose, so nothing appears or goes missing between two frames", () => {
  for (const who of EVERYBODY) {
    const counts = [AWAKE, ASLEEP, { ...AWAKE, joy: true }, { ...AWAKE, yawn: 1 }, { ...AWAKE, talk: 1 }].map((pose) => castBeads(who, 0, 0, 260, pose).length);
    assert.equal(new Set(counts).size, 1, `${who}: ${counts}`);
  }
});

test("each night colours one more bead of Nora's wool", () => {
  const colored = (n: number) => noraBeads(0, 0, 260, AWAKE, Array(n).fill("#123456")).filter((s) => s.color === "#123456").length;
  for (const n of [0, 1, 12, WOOL_BEADS]) assert.equal(colored(n), n);
});
