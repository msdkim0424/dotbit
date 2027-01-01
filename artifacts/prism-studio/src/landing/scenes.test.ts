import assert from "node:assert/strict";
import { test } from "node:test";
import { result, SCENES, weHave, yours } from "./scenes.ts";

test("everyone is in every scene once, and never in the same place", () => {
  for (const { then } of SCENES) assert.deepEqual(then.map(([who]) => who).sort(), ["deb", "hank", "jeff", "viv"]);
  for (const place of [0, 1, 2, 3]) assert.equal(new Set(SCENES.map(({ then }) => then[place][0])).size, 4);
});

test("an answer fits in one line on a phone", () => {
  for (const { then } of SCENES) for (const [, does] of then) assert.ok(does.length <= 34, `${does} is ${does.length} letters`);
});

test("the one picked most often is yours", () => {
  assert.deepEqual(yours(["jeff", "jeff", "jeff", "jeff"]), ["jeff"]);
  assert.deepEqual(yours(["deb", "hank", "viv", "hank"]), ["hank"]);
  assert.deepEqual(yours(["deb", "jeff", "jeff", "deb"]), ["deb", "jeff"]);
  assert.deepEqual(yours(["viv", "deb", "jeff", "hank"]), ["viv", "deb", "jeff", "hank"]);
});

test("what it says", () => {
  assert.equal(result(["jeff"], "You").join(" "), "You have a Jeff.");
  assert.equal(result(["deb", "jeff"], "We").join(" "), "Half Deb, half Jeff.");
  assert.equal(result(["viv", "deb", "jeff", "hank"], "We").join(" "), "We have all four.");
});

test("what a parent sends says who they have, and nothing about the child", () => {
  assert.deepEqual(weHave(["deb"]), ["We have a Deb. Which one is yours?", "https://kids.fivestudy.com/a-deb/"]);
  assert.deepEqual(weHave(["hank", "viv"]), ["Half Hank, half Viv. Which one is yours?", "https://kids.fivestudy.com/which/"]);
});
