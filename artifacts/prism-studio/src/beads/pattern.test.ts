import assert from "node:assert/strict";
import { test } from "node:test";
import { EVERYONE } from "./buddy.ts";
import { beadCount, BOARD, patternOf } from "./pattern.ts";
import { FULL, WOOL_COLORS, WOOL_NAMES } from "./wool.ts";

for (const who of ["nora", ...EVERYONE] as const) {
  test(`${who} fits on the board, and is one piece`, () => {
    const pattern = patternOf(who);
    assert.ok(pattern.length <= BOARD && pattern.every((row) => row.length === 26));
    const left = new Set(pattern.flatMap((row, r) => row.flatMap((bead, c) => (bead ? [`${r},${c}`] : []))));
    const total = left.size;
    // Beads are ironed to the ones beside, above and below them. From any one of them the iron reaches all.
    const next = [[...left][0]];
    left.delete(next[0]);
    while (next.length) {
      const [r, c] = next.pop()!.split(",").map(Number);
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (left.delete(`${r + dr},${c + dc}`)) next.push(`${r + dr},${c + dc}`);
    }
    assert.equal(left.size, 0, `${left.size} of ${total} beads would fall off: ${[...left].join(" ")}`);
    assert.equal(beadCount(pattern).reduce((sum, { n }) => sum + n, 0), total);
  });
}

test("Nora's pattern shows every night of her coat, in the colour that was picked", () => {
  const coat = Array.from({ length: FULL }, (_, i) => WOOL_COLORS[i % 5]);
  const wool = patternOf("nora", coat).flat().filter((bead) => bead?.night !== undefined);
  for (let night = 0; night < FULL; night++) {
    const mine = wool.filter((bead) => bead!.night === night);
    assert.ok(mine.length >= 3, `night ${night + 1} has ${mine.length} beads`);
    assert.ok(mine.every((bead) => bead!.name === WOOL_NAMES[night % 5]));
  }
  // Without nights her wool is white.
  assert.deepEqual(beadCount(patternOf("nora")).map(({ name }) => name), ["White", "Tan", "Black", "Pink", "Brown"]);
});
