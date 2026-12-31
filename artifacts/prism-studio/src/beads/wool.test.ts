import assert from "node:assert/strict";
import { test } from "node:test";
import { WOOL_BEADS } from "./nora.ts";
import { coat, FULL, WOOL_COLORS } from "./wool.ts";

test("a bead for each night, in the colour that was picked", () => {
  assert.equal(FULL, WOOL_BEADS);
  assert.deepEqual(coat([], {}), []);
  assert.deepEqual(coat([20800, 20803], { 20800: 1, 20803: 4 }), [WOOL_COLORS[1], WOOL_COLORS[4]]);
  // Nothing picked: still a colour, and always the same one.
  assert.deepEqual(coat([20801], {}), coat([20801], {}));
});

test("after a full coat the next night starts a new one", () => {
  const nights = Array.from({ length: 60 }, (_, i) => 20800 + i);
  assert.equal(coat(nights.slice(0, FULL), {}).length, FULL);
  assert.equal(coat(nights.slice(0, FULL + 1), {}).length, 1);
  assert.equal(coat(nights, {}).length, 10);
});
