// Every skill on its own, through tasks/harness.dev.tsx: one task mounted over /play, answered right and wrong,
// shown ("together") to the end, at every level, with the layout checked. The skill list comes from the engine
// itself, so a new skill is tested without changing this file (its name just has to be in SKILLS below too,
// which the first test checks).
import { answer, audit, fakeSpeech, snap, type Item } from "./helpers";
import { expect, test } from "./fixtures";
import type { Page } from "@playwright/test";

const SKILLS = [
  "count", "subitize", "compare", "one-more", "one-less", "add-see", "count-20", "add-cover",
  "take-see", "bonds-5", "take-cover", "bonds-10", "make-ten",
  "sounds-2", "first-sound", "first-letter", "sounds-3", "last-sound", "read-word", "sight-words",
  "digraph", "read-digraph", "read-blend",
  "write-letter", "write-letter-2", "write-number",
  // Grade 1-2 math
  "doubles", "add-20", "take-20", "missing-part", "word-problem", "tens-ones", "compare-100",
  "skip-count", "ten-more", "shapes", "clock", "add-2digit", "coins", "take-2digit",
  // Grade 1-2 reading
  "read-ng-nk", "read-phrase", "read-magic-e", "sight-words-2", "read-teams-1", "read-sentence", "read-teams-2",
  "read-r-vowels", "read-rhyme", "read-suffix", "read-compound", "read-order", "read-story",
  // Grade 1-2 writing
  "write-capital", "write-sound", "spell-cvc", "sentence-build", "spell-digraph", "sentence-fix",
  "spell-tricky", "look-cover-write", "spell-long", "missing-word",
];
const ROOT = "#harness";

test.beforeEach(async ({ page }) => {
  await fakeSpeech(page);
  await page.goto("/play");
  await page.waitForFunction(() => document.querySelector("#root")?.childElementCount);
});

async function make(page: Page, skill: string, level: number, seed: number): Promise<Item> {
  return page.evaluate(
    async ([s, l, seed]) => {
      const e = await import(/* @vite-ignore */ "/src/session/engine.ts");
      let x = seed as number;
      const rng = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296);
      return e.makeItem(s, l, [], rng);
    },
    [skill, level, seed] as const
  );
}

async function mount(page: Page, item: Item) {
  await page.evaluate(async (it) => {
    const h = await import(/* @vite-ignore */ "/src/session/tasks/harness.dev.tsx");
    h.mount(it);
  }, item);
  await expect(page.locator(`${ROOT} main[data-phase="ask"]`)).toBeVisible();
  // Let entrance animations and flash timers start.
  await page.waitForTimeout(350);
}

const answers = (page: Page) => page.evaluate(() => (window as unknown as { __answers: { correct: boolean; finding: string }[] }).__answers);

test("the engine's skills are the ones this file tests", async ({ page }) => {
  const all = await page.evaluate(async () => (await import(/* @vite-ignore */ "/src/session/engine.ts")).ALL_SKILLS);
  expect([...all].sort()).toEqual([...SKILLS].sort());
});

for (const skill of SKILLS) {
  test(`skill ${skill}: right at every level, wrong, shown, and it fits`, async ({ page }, info) => {
    test.setTimeout(120_000);
    const notes: string[] = [];
    for (const level of [1, 2, 3]) {
      const item = await make(page, skill, level, 7 + level);
      await mount(page, item);
      if (level === 1) {
        await snap(page, info, `40-skill-${skill}`, { root: ROOT });
        // The task must fit in the window: no scrolling inside the task, nothing off the side.
        const fit = await page.locator(ROOT).evaluate((el) => ({ h: el.scrollHeight, ch: el.clientHeight, w: el.scrollWidth, cw: el.clientWidth }));
        notes.push(`fit L1: ${fit.w}x${fit.h} in ${fit.cw}x${fit.ch}`);
        expect.soft(fit.w, `${skill}: wider than the window`).toBeLessThanOrEqual(fit.cw + 1);
        expect.soft(fit.h, `${skill}: taller than the window (the child would have to scroll)`).toBeLessThanOrEqual(fit.ch + 1);
        const small = (await audit(page, { root: ROOT, allowScrollY: false })).filter((i) => i.kind !== "page-overflow-y");
        expect.soft(small, `${skill}: layout problems`).toEqual([]);
      }
      await answer(page, item, true, page.locator(ROOT));
      await expect.poll(async () => (await answers(page)).length, { message: `${skill} L${level}: no answer registered` }).toBeGreaterThan(0);
      const [first] = await answers(page);
      expect(first.correct, `${skill} L${level} right answer marked wrong (${first.finding}): ${JSON.stringify(item)}`).toBe(true);
    }

    // Wrong, then the buddy shows how, then right.
    const item = await make(page, skill, 1, 99);
    await mount(page, item);
    await answer(page, item, false, page.locator(ROOT));
    await expect.poll(async () => (await answers(page)).length).toBeGreaterThan(0);
    const [wrong] = await answers(page);
    expect(wrong.correct, `${skill}: a wrong answer was marked right: ${JSON.stringify(item)}`).toBe(false);
    notes.push(`wrong -> ${wrong.finding}`);
    await expect(page.locator(`${ROOT} main[data-phase="retry"]`)).toBeVisible();

    await page.evaluate(() => (window as unknown as { __phase: (p: string) => void }).__phase("together"));
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __shown: number }).__shown), { timeout: 45_000, message: `${skill}: the buddy never finished showing how` })
      .toBe(1);
    await expect(page.locator(`${ROOT} main[data-phase="final"]`)).toBeVisible();
    await page.waitForTimeout(300);
    const before = (await answers(page)).length;
    await answer(page, item, true, page.locator(ROOT));
    await expect.poll(async () => (await answers(page)).length).toBeGreaterThan(before);
    expect((await answers(page)).at(-1)!.correct, `${skill}: right answer after being shown was marked wrong`).toBe(true);
    info.annotations.push({ type: "notes", description: notes.join("; ") });
  });
}
