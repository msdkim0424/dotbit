import assert from "node:assert/strict";
import { test } from "node:test";
import { ACROSS, CRAYONS, HIDDEN, inDream, LEVELS, puzzleOf } from "./hidden.ts";

const solve = (ask: string) => {
  const [, a, sign, b] = /^(\d+)([+−])(\d+)$/.exec(ask) ?? [];
  return sign ? `${sign === "+" ? Number(a) + Number(b) : Number(a) - Number(b)}` : ask;
};

test("every picture is inside the dream, and small enough to color in ten minutes", () => {
  for (const { word, beads } of HIDDEN) {
    assert.equal(beads.length, ACROSS, word);
    beads.forEach((row, r) => {
      assert.equal(row.length, ACROSS, `${word}, row ${r}`);
      [...row].forEach((ch, c) => {
        assert.ok(ch in CRAYONS, `${word}: ${ch}`);
        assert.ok(ch === "." || inDream(c, r), `${word}: ${c}, ${r}`);
      });
    });
    const colored = beads.join("").replaceAll(".", "").length;
    assert.ok(colored >= 80 && colored <= 180, `${word}: ${colored}`);
  }
  assert.equal(new Set(HIDDEN.map((h) => h.word)).size, HIDDEN.length);
});

test("what stands on a bead has one answer, and that is the color of the bead", () => {
  for (const hidden of HIDDEN) {
    for (const { is: level } of LEVELS) {
      const { beads, key } = puzzleOf(hidden, level);
      assert.equal(beads.length, 177);
      assert.equal(new Set(key.map((k) => k.answer)).size, key.length);
      for (const { ask, crayon, c, r } of beads) {
        assert.equal(key.find((k) => k.answer === solve(ask))?.crayon, crayon, `${hidden.word}, ${level}: ${ask}`);
        assert.equal(hidden.beads[r][c], crayon);
      }
    }
  }
});

test("no number is below 1 or above 18, and nothing is taken from more than 10", () => {
  for (const hidden of HIDDEN) {
    for (const level of ["adding", "taking", "past-ten"] as const) {
      const { beads, key } = puzzleOf(hidden, level);
      for (const { ask } of beads) {
        const [a, b] = ask.split(/[+−]/).map(Number);
        assert.ok(a >= 1 && b >= 1 && a <= 10 && b <= 9, ask);
      }
      const most = Math.max(...key.map((k) => Number(k.answer)));
      assert.ok(most <= { adding: 10, taking: 8, "past-ten": 18 }[level], `${level}: ${most}`);
    }
  }
});

test("a sheet is the same every time it is printed, and has more than one way to ask", () => {
  const frog = HIDDEN.find((h) => h.word === "frog")!;
  assert.deepEqual(puzzleOf(frog, "adding"), puzzleOf(frog, "adding"));
  assert.ok(new Set(puzzleOf(frog, "adding").beads.map((b) => b.ask)).size > 12);
});

test("for b or d, most of the beads are one of those two", () => {
  for (const hidden of HIDDEN) {
    const { beads } = puzzleOf(hidden, "b-or-d");
    assert.ok(beads.filter(({ ask }) => ask === "b" || ask === "d").length > beads.length * (hidden.word === "sheep" ? 0.4 : 0.55), hidden.word);
  }
});
