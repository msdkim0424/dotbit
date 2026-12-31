import assert from "node:assert/strict";
import { test } from "node:test";
import { CODE } from "./code.ts";

// What a camera does with it, for a code of this size: which mask it has, every square that carries a bit, and the letters.
const N = 29;
const dark = (r: number, c: number) => (CODE[r][c] === "#" ? 1 : 0);
const MASKS = [
  (r: number, c: number) => (r + c) % 2, (r: number) => r % 2, (_: number, c: number) => c % 3, (r: number, c: number) => (r + c) % 3,
  (r: number, c: number) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2, (r: number, c: number) => ((r * c) % 2) + ((r * c) % 3),
  (r: number, c: number) => (((r * c) % 2) + ((r * c) % 3)) % 2, (r: number, c: number) => (((r + c) % 2) + ((r * c) % 3)) % 2,
];

test("the code says where the ten minutes are", () => {
  assert.equal(CODE.length, N);
  assert.ok(CODE.every((row) => row.length === N && /^[#.]+$/.test(row)));

  const kind = [0, 1, 2, 3, 4].reduce((all, c) => all * 2 + dark(8, c), 0) ^ 0b10101;
  assert.equal(kind >> 3, 0b11, "a quarter of it can be covered");
  const mask = MASKS[kind & 7];

  const taken = (r: number, c: number) =>
    (r < 9 && (c < 9 || c > N - 9)) || (r > N - 9 && c < 9) || r === 6 || c === 6 || (Math.abs(r - 22) < 3 && Math.abs(c - 22) < 3);
  const bits: number[] = [];
  let up = true;
  for (let right = N - 1; right > 0; right -= 2) {
    if (right === 6) right--;
    for (let i = 0; i < N; i++) {
      const r = up ? N - 1 - i : i;
      for (const c of [right, right - 1]) if (!taken(r, c)) bits.push(dark(r, c) ^ (mask(r, c) === 0 ? 1 : 0));
    }
    up = !up;
  }
  const bytes = Array.from({ length: 34 }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((all, bit) => all * 2 + bit, 0));
  // Two halves, a byte from each in turn
  const data = [...bytes.filter((_, i) => i % 2 === 0), ...bytes.filter((_, i) => i % 2)].flatMap((byte) => [byte >> 4, byte & 15]);
  assert.equal(data[0], 4, "letters as bytes");
  const length = data[1] * 16 + data[2];
  const letters = Array.from({ length }, (_, i) => String.fromCharCode(data[3 + i * 2] * 16 + data[4 + i * 2])).join("");
  assert.equal(letters, "https://kids.fivestudy.com/play");
});
