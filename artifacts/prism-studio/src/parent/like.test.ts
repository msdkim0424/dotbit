import assert from "node:assert/strict";
import { test } from "node:test";
import type { Evidence, Finding, Progress, SkillId } from "../session/engine.ts";
import { likeWhom, likeWords } from "./like.ts";

const TODAY = 1000;
/** Answers on one skill: a finding, and how many days ago. */
const saved = (answers: Partial<Record<SkillId, [Finding, daysAgo: number][]>>): Progress =>
  Object.fromEntries(Object.entries(answers).map(([skill, list]) => [skill, {
    level: 1, step: -1, due: null,
    recent: list.map(([finding, ago]): Evidence => ({ day: TODAY - ago, ok: ["count-all", "knew-it"].includes(finding), finding })),
  }]));

test("nobody, before there is anything to tell", () => {
  assert.equal(likeWhom({}, TODAY), null);
  assert.equal(likeWhom(saved({ "add-see": [["knew-it", 0], ["guess", 0], ["guess", 1]] }), TODAY), null, "two guesses are not a habit");
});

test("each friend is told by their own mistake", () => {
  assert.deepEqual(likeWhom(saved({ "add-see": [["count-all", 0], ["count-all", 2]], "one-more": [["count-all", 6]] }), TODAY), { who: "hank", times: 3, still: true });
  assert.deepEqual(likeWhom(saved({ "read-word": [["first-letter-only", 0]], "read-compound": [["first-part-only", 3]] }), TODAY), { who: "viv", times: 2, still: true });
  assert.deepEqual(likeWhom(saved({ "first-letter": [["mirror", 1]], "spell-cvc": [["letter-reversal", 1]] }), TODAY), { who: "deb", times: 2, still: true });
  assert.deepEqual(likeWhom(saved({ count: [["guess", 0], ["guess", 0]], "take-see": [["guess", 5]] }), TODAY), { who: "jeff", times: 3, still: true });
});

test("counting one by one is right when counting is the task, and a slow wrong answer is no guess", () => {
  assert.equal(likeWhom(saved({ count: [["count-all", 0], ["count-all", 0], ["count-all", 1], ["count-all", 1]] }), TODAY), null);
  assert.equal(likeWhom(saved({ compare: [["guess", 0], ["guess", 0], ["guess", 1]], "bonds-10": [["guess", 1], ["guess", 1]] }), TODAY), null);
});

test("the one it was most, for how easily it happens", () => {
  // Four times counting from one is a third over; three times b for d is half over.
  const both = saved({ "add-see": [["count-all", 0], ["count-all", 0], ["count-all", 1], ["count-all", 1]], "first-letter": [["mirror", 0], ["mirror", 1], ["mirror", 1]] });
  assert.equal(likeWhom(both, TODAY)?.who, "deb");
});

test("when it has stopped, that is said for a week, and only if the same was asked again", () => {
  const before: [Finding, number][] = [["guess", 9], ["guess", 9], ["guess", 8]];
  const stopped = saved({ "add-see": [...before, ["knew-it", 3], ["count-on", 2], ["knew-it", 1], ["guess", 0]] });
  assert.deepEqual(likeWhom(stopped, TODAY), { who: "jeff", times: 3, still: false });
  assert.equal(likeWhom(saved({ "add-see": before }), TODAY), null, "not asked since");
  assert.equal(likeWhom(saved({ "add-see": before, "read-word": [["read-it", 1], ["read-it", 1], ["read-it", 1], ["read-it", 1]] }), TODAY), null, "asked something else");
  assert.equal(likeWhom(stopped, TODAY + 7), null, "a week later it is old news");
});

test("in words", () => {
  assert.deepEqual(likeWords("Mina", { who: "jeff", times: 4, still: true }), ["Jeff answers before he counts.", "So did Mina, 4\u00a0times in the last 7\u00a0days."]);
  assert.deepEqual(likeWords("Mina", { who: "deb", times: 2, still: true }), ["Deb turns letters round.", "So did Mina, twice in the last 7\u00a0days."]);
  assert.deepEqual(likeWords("Mina", { who: "viv", times: 3, still: false }), ["The week before, Mina read the first letter and guessed 3\u00a0times.", "Hardly at all since."]);
});
