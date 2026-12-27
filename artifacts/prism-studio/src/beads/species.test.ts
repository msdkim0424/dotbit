// The buddies' grids are drawn by hand: a row that is one bead short, or an eye over a gap, is easy to miss.
import assert from "node:assert/strict";
import { test } from "node:test";
import { SPECIES_META, SPRITE_COLS, SPRITE_ROWS } from "./species.ts";

for (const [species, { grid, eyes }] of Object.entries(SPECIES_META)) {
  test(`${species}: every row of the grid is whole`, () => {
    assert.equal(grid.length, SPRITE_ROWS);
    for (const row of grid) assert.match(row, new RegExp(`^[.12]{${SPRITE_COLS}}$`));
  });

  test(`${species}: the face is on the body, whichever way it looks`, () => {
    // Eyes, cheeks and an open mouth, as in buddy.ts: across, down, radius, and how much it turns.
    const parts = [[-4.4, 0, 1.9, 1], [4.4, 0, 1.9, 1], [-7, 2.4, 1.45, 0.5], [7, 2.4, 1.45, 0.5], [0, 3.4, 1.2, 1]];
    for (const [c, r, radius, turn] of parts) {
      for (const x of [-1, 0, 1]) {
        for (const y of [-1, 0, 1]) {
          for (let n = 0; n < 16; n++) {
            const angle = (n / 16) * Math.PI * 2;
            const col = Math.floor(SPRITE_COLS / 2 + c + x * 0.9 * turn + Math.cos(angle) * radius);
            const row = Math.floor(eyes + r + y * 0.6 * turn + Math.sin(angle) * radius);
            assert.notEqual(grid[row][col], ".", `a gap at column ${col}, row ${row}`);
          }
        }
      }
    }
  });
}
