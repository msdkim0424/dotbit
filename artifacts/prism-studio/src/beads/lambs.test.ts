import assert from "node:assert/strict";
import { test } from "node:test";
import { castBeads } from "./cast.ts";
import { arrived, BESIDE, comingOut, flying, GIVEN, GIVING, type Lamb, lambBeads, peeking, shared } from "./lambs.ts";
import { noraBeads, WOOL, woolIn } from "./nora.ts";
import { ASLEEP, AWAKE } from "./pose.ts";
import { FULL, WOOL_COLORS } from "./wool.ts";

const coat = Array.from({ length: FULL }, (_, i) => WOOL_COLORS[i % 5]);
const lamb = (wool = coat): Lamb => ({ wool, pose: ASLEEP });

test("a bead is always in one place: in Nora's wool, on its way, or in the lamb's", () => {
  const [from, to] = [noraBeads(0, 0, 260), lambBeads(0, 0, 260, lamb(), 0, 1)];
  for (let t = 0; t < GIVING; t += 0.05) {
    const { nora, lamb: theirs } = shared(coat, t);
    const between = flying(coat, t, from, to, 10);
    const count = (color: string) => [...nora, ...theirs].filter((c) => c === color).length + between.filter((b) => b.color === color).length;
    for (const color of WOOL_COLORS) assert.equal(count(color), 5, `${color} at ${t.toFixed(2)} s`);
    assert.equal(theirs.filter((c) => c !== WOOL).length, arrived(t));
  }
  assert.deepEqual(shared(coat, 0), { nora: coat, lamb: coat.map(() => WOOL) });
  assert.deepEqual(shared(coat, GIVEN + 0.01), { nora: coat.map(() => WOOL), lamb: coat });
});

test("each bead goes to the same place in the smaller wool", () => {
  const [big, small] = [noraBeads(0, 0, 260, AWAKE, coat), lambBeads(0, 0, 260, { wool: coat, pose: AWAKE }, 0, 1)];
  coat.forEach((color, n) => {
    assert.equal(woolIn(big, n).color, color);
    assert.equal(woolIn(small, n).color, color);
    assert.ok(woolIn(small, n).r < woolIn(big, n).r / 2);
  });
});

test("the lamb looks out first, and has come round before it gets a bead", () => {
  assert.equal(comingOut(0), 0);
  assert.equal(comingOut(1.5), 0.5);
  const first = Array.from({ length: 100 }, (_, i) => i / 20).find((t) => arrived(t) > 0)!;
  assert.equal(comingOut(first), 1);
  // Before its night it is only seen now and then, and never all of it.
  const looks = Array.from({ length: 160 }, (_, i) => peeking(i / 10));
  assert.equal(Math.max(...looks), 0.5);
  assert.ok(looks.filter((out) => out === 0).length > 80);
});

test("only the last four fit next to her, and none of them moves to another place when more come", () => {
  const spots = (n: number) => castBeads("nora", 0, 0, 260, ASLEEP, [], [], 0, Array.from({ length: n }, () => lamb())).length;
  const each = spots(1) - spots(0);
  assert.equal(spots(BESIDE), spots(0) + BESIDE * each);
  assert.equal(spots(BESIDE + 3), spots(BESIDE));
  const at = (i: number, all: number) => lambBeads(0, 0, 260, lamb(), i, all)[0].x;
  for (const all of [5, 6, 7]) for (let i = all - BESIDE; i < 4; i++) assert.equal(at(i, all), at(i, BESIDE));
});
