import assert from "node:assert/strict";
import { test } from "node:test";
import { ALL_SKILLS, applyResult, itemKey, makeItem, nextSkill, SESSION_PLAN, type LogEntry, type Progress } from "./engine.ts";
import { parentNote } from "./lines.ts";
import { ideaOf, plain, REPLY, sumOf, toldText, type Idea } from "./talk.ts";

/** Children in kindergarten and grade 1 explaining how they counted (JIBO Kids Corpus, CC BY 4.0). */
const SAID: [string, Idea | null][] = [
  ["I counted them.", "counted"],
  ["I counted by one and I got ten.", "counted"],
  ["One two three four. One two three four five six.", "counted"],
  ["Because if you count them with your finger you can know how many there are.", "counted"],
  ["Because I was counting by twos and that's all I know.", "groups"],
  ["Well I just put them in groups of three and then there's one odd.", "groups"],
  ["Count by twos. And then do it like two four six eight ten.", "groups"],
  ["Because then you can skip ahead instead of counting all day.", "groups"],
  ["I knew that three plus three equal six.", "fact"],
  ["Because three and three is six.", "fact"],
  ["I just knew it.", "knew"],
  ["Just calculate in my head.", "knew"],
  ["I don't know.", "unsure"],
  ["You just need to... I can't explain this.", "unsure"],
  // Said something, but not how. Better to thank them than to guess.
  ["Because it's easy. That's it.", null],
  ["To ten. And my dad counted to a hundred. My sister came to one.", null],
  ["Is Jibo connected to your laptop?", null],
  ["Because if you don't know how, using something helps more.", null],
  ["No.", null],
  ["", null],
];
/** What the model on the device made of answers like those. */
const HEARD: [string, Idea | null][] = [
  ["I COUNT BY FIVES AND I KNOW FIVE PLUS FIVE IS TEN", "fact"],
  ["BECAUSE I WAS COUNTING BY CHEWS AND IT'S ALL", "groups"],
  ["Because I was counting my shoes and... It's all... It's all...", "groups"],
  ["I counted my toes.", "counted"],
  ["you can count by too", "groups"],
  ["I stuck them into", "groups"],
  ["i come to it by one and i got ten", "counted"],
  ["I just want to 3, 4, 5, 6.", "counted"],
  ["5+5=10", "fact"],
  ["Okay, turn up.", null],
  ["I helded them", null],
];

test("finds the idea in what children really say, and in what the model mishears", () => {
  for (const [said, idea] of [...SAID, ...HEARD]) assert.equal(ideaOf(said), idea, said);
});

test("numbers come out as words, and misheard ones are put right", () => {
  assert.equal(plain("4 + 3 = 7!"), "four plus three equals seven");
  assert.equal(plain("two plus for"), "two plus four");
  assert.equal(plain("in 2s"), "in twos");
});

test("only sums are asked about, and the note says the idea and nothing else", () => {
  for (const skill of ALL_SKILLS) {
    const item = makeItem(skill, 1, []);
    const sum = sumOf(item);
    if (sum) assert.match(sum, /^\d+ [+−] \d+$/, skill);
  }
  const log = [{ skill: "add-see" as const, key: "k", ok: true, finding: "knew-it" as const, comeback: false, told: { idea: "groups" as const, sum: "4 + 4" } }];
  const note = parentNote({ child: "Mina", minutes: 9, log, gained: [], addedBefore: null });
  assert.deepEqual(note.points[1], { label: "How they did it", text: "Said they made groups to work out 4 + 4." });
  // Not knowing how is fine, and isn't something to report.
  assert.equal(toldText("unsure", "4 + 4"), null);
});

test("a new child who keeps getting it right is asked on the first night", () => {
  const progress: Progress = {};
  const log: LogEntry[] = [];
  const used: string[] = [];
  const asked = SESSION_PLAN.some((strand) => {
    const { skill, comeback } = nextSkill(strand, progress, log, 100);
    const item = makeItem(skill, progress[skill]?.level ?? 1, used);
    used.push(itemKey(item));
    progress[skill] = applyResult(progress[skill], { day: 100, ok: true, finding: "knew-it" });
    log.push({ skill, key: itemKey(item), ok: true, finding: "knew-it", comeback });
    return sumOf(item) !== null;
  });
  assert.ok(asked, `no sum in ${log.map((e) => e.skill).join(", ")}`);
});

test("nothing the buddy says back is ever a telling-off", () => {
  for (const reply of Object.values(REPLY)) assert.doesNotMatch(reply, /\b(wrong|no|not|but|should|try again|didn't)\b/i, reply);
});
