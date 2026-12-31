import assert from "node:assert/strict";
import { test } from "node:test";
import { WOOL_BEADS } from "./nora.ts";
import { beadsOf, flock, FULL, SOON, WOOL_COLORS } from "./wool.ts";

const nights = Array.from({ length: 60 }, (_, i) => 20800 + i);

test("a bead for each night, in the colour that was picked", () => {
  assert.equal(FULL, WOOL_BEADS);
  assert.deepEqual(beadsOf([], {}), []);
  assert.deepEqual(beadsOf([20800, 20803], { 20800: 1, 20803: 4 }), [WOOL_COLORS[1], WOOL_COLORS[4]]);
  // Nothing picked: still a colour, and always the same one.
  assert.deepEqual(beadsOf([20801], {}), beadsOf([20801], {}));
});

test("a full coat goes to a lamb, and no bead is ever lost", () => {
  const beads = beadsOf(nights, { 20800: 3, 20824: 1, 20825: 2 });
  for (let n = 0; n <= nights.length; n++) {
    const { wool, lambs } = flock(beads.slice(0, n));
    assert.deepEqual([...lambs.flat(), ...wool], beads.slice(0, n));
    assert.ok(lambs.every((coat) => coat.length === FULL));
    assert.ok(wool.length < FULL);
  }
  assert.equal(flock(beads.slice(0, FULL - 1)).lambs.length, 0);
  assert.deepEqual(flock(beads.slice(0, FULL)), { wool: [], lambs: [beads.slice(0, FULL)] });
  assert.equal(flock(beads).lambs.length, 2);
  assert.ok(SOON < FULL);
});
