import assert from "node:assert/strict";
import { test } from "node:test";
import { ALL_SKILLS, type Progress, type SkillId } from "../session/engine.ts";
import { pageFor } from "./page.ts";

const knows = (...skills: SkillId[]): Progress =>
  Object.fromEntries(skills.map((s) => [s, { level: 1, recent: [], step: 0, due: 0 }])) as unknown as Progress;

test("the page has math on it that the child can do already", () => {
  assert.equal(pageFor({}), "/numbers");
  assert.equal(pageFor(knows("count", "add-see"), "frog"), "frog/numbers");
  assert.equal(pageFor(knows("add-cover"), "frog"), "frog/adding");
  assert.equal(pageFor(knows("take-cover", "bonds-10")), "/taking");
  assert.equal(pageFor(knows("add-20")), "/past-ten");
  assert.equal(pageFor(knows(...ALL_SKILLS)), "/past-ten");
});
