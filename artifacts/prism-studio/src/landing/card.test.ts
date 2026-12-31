import assert from "node:assert/strict";
import { test } from "node:test";
import { above, lands } from "../beads/fall.ts";
import { nameIn, WORDS, yearLink, yearPage } from "./card.ts";

test("a name comes out of a link as it went in", () => {
  for (const name of ["Mina", "미나", "Grandma & Grandpa", "José-María", "O'Neil", "Mina and Jun", "ミナ", "Zoë 2"]) {
    const link = yearLink("2027", name);
    assert.ok(link.startsWith("https://kids.fivestudy.com/2027/#"), link);
    assert.equal(nameIn(new URL(link).hash), name);
  }
});

test("without a name there is no #", () => {
  assert.equal(yearLink("2027", ""), "https://kids.fivestudy.com/2027/");
  assert.equal(yearLink("2027-ko", "  "), "https://kids.fivestudy.com/2027-ko/");
});

test("only a name gets out of a link, however strange the link is", () => {
  assert.equal(nameIn(""), "");
  assert.equal(nameIn("#"), "");
  assert.equal(nameIn("#%"), "");
  assert.equal(nameIn("#%E0%A4%A"), "");
  assert.equal(nameIn(`#${encodeURIComponent("<b>Mina</b>")}`), "bMinab");
  assert.equal(nameIn(`#${encodeURIComponent("https://a.example/x?y=1")}`), "httpsa.examplexy1");
  assert.equal(nameIn(`#${encodeURIComponent("a\n\u202e  b")}`), "a b");
  assert.equal(nameIn(`#${"x".repeat(400)}`).length, 28);
});

test("the build can lift the function out of here: it needs nothing from outside", () => {
  assert.equal(new Function(`return (${nameIn})("#Mina")`)(), "Mina");
});

test("each language leads to the other one", () => {
  assert.equal(yearPage("/2027/"), "2027");
  assert.equal(yearPage("/2027-ko/"), "2027-ko");
  for (const { other: [page, name], lang } of Object.values(WORDS)) {
    assert.equal(WORDS[page].other[0], page === "2027" ? "2027-ko" : "2027");
    assert.notEqual(WORDS[page].lang, lang);
    assert.ok(name);
  }
});

test("a bead falls onto its place, bounces lower each time and stays there", () => {
  const [high, v, g] = [700, 400, 1500];
  const hit = lands(high, v, g);
  assert.ok(Math.abs(above(0, high, v, g) - high) < 1e-9);
  assert.ok(above(hit - 1e-4, high, v, g) < 0.3);
  const peaks: number[] = [];
  let before = 0;
  let rising = false;
  for (let t = hit; t < hit + 3; t += 0.001) {
    const now = above(t, high, v, g);
    assert.ok(now >= -1e-6, `below its place at ${t}`);
    if (rising && now < before) peaks.push(before);
    rising = now > before;
    before = now;
  }
  assert.equal(peaks.length, 2);
  assert.ok(peaks[0] < high / 5 && peaks[1] < peaks[0] / 5);
  assert.equal(above(hit + 3, high, v, g), 0);
});
