import { expect, test } from "./fixtures";
import {
  backToReady, byeHold, fakeSpeech, freshStart, hold, listen, openGrownUps, playAgain, playButton, playSession, pressMoving, readActive, said, setUp, snap,
  stopSession, watchErrors, type Plan,
} from "./helpers";

test.beforeEach(async ({ page }) => {
  await fakeSpeech(page);
});

test("first night: setup, a whole session answered right and wrong, a bead for Nora, parent note", async ({ page }, info) => {
  test.setTimeout(480_000);
  const started = Date.now();
  const errors = watchErrors(page);
  await freshStart(page);
  await page.goto("/play");
  await expect(page.getByRole("heading", { name: "Who's playing?" })).toBeVisible();
  await snap(page, info, "01-setup");

  // Start stays off until there is a name.
  await expect(page.getByRole("button", { name: "Start" })).toBeDisabled();
  await page.getByLabel("Child's first name").fill("   ");
  await expect(page.getByRole("button", { name: "Start" })).toBeDisabled();
  await setUp(page, "Maya");
  await snap(page, info, "02-ready");

  await playButton(page).click();
  await expect(page.locator("main[data-turn]")).toBeVisible();

  const seenKinds = new Set<string>();
  // Mix it up so every task sees right answers, a miss with a hint, and a "let me show you".
  const plans: Plan[] = ["right", "wrong-once", "wrong-twice"];
  const records = await playSession(page, (turn) => plans[turn % 3], {
    onTurn: async (_turn, item) => {
      if (!seenKinds.has(item.kind)) {
        seenKinds.add(item.kind);
        await page.waitForTimeout(150);
        await snap(page, info, `03-task-${item.kind}`, { allowScrollY: false });
      }
    },
  });
  info.annotations.push({ type: "turns", description: JSON.stringify(records) });

  await expect(byeHold(page)).toBeVisible();
  expect(records.length).toBeGreaterThanOrEqual(12);
  // A child who misses a lot stays on the first rung of each ladder: counting, two-sound words, writing.
  expect(seenKinds.size).toBeGreaterThanOrEqual(3);
  info.annotations.push({ type: "session-seconds", description: String(Math.round((Date.now() - started) / 1000)) });
  // Every turn that was missed twice must have shown how ("together") before the last try.
  for (const r of records.filter((r) => r.plan === "wrong-twice")) {
    expect(r.phases, `turn ${r.turn} (${r.kind})`).toContain("together");
  }
  await snap(page, info, "04-bye");

  // A bead of their own choice, and it is in her wool. There is only one a night.
  await expect(page.getByRole("heading", { name: "Great thinking, Maya! Pick a bead for my wool." })).toBeVisible();
  await expect(page.getByRole("group", { name: "Beads for Nora" }).getByRole("button")).toHaveCount(5);
  await page.getByRole("button", { name: "Pink" }).click();
  await expect(page.getByRole("heading", { name: "Good night, Maya! See you tomorrow!" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Beads for Nora" })).toHaveCount(0);
  await snap(page, info, "04-good-night");

  // A tap is not enough to open the grown-up page.
  await byeHold(page).click();
  await page.waitForTimeout(400);
  await expect(byeHold(page)).toBeVisible();
  await hold(page, /Grown-ups: press and hold/);
  await expect(page.getByRole("button", { name: "Done" })).toBeVisible();
  await snap(page, info, "05-note");

  const kid = await readActive(page);
  expect(kid.name).toBe("Maya");
  expect(kid.nights.length).toBe(1);
  expect(kid.wool).toEqual({ [kid.nights[0]]: 4 });
  expect(kid.notes.length).toBe(1);
  expect(Object.keys(kid.progress).length).toBeGreaterThan(0);

  await page.getByRole("button", { name: "Done" }).click();
  // Nora is asleep, and nothing here starts the puzzles again.
  await expect(page.getByRole("heading", { name: "Good night, Maya!" })).toBeVisible();
  await expect(playButton(page)).toHaveCount(0);
  await snap(page, info, "05-asleep");
  expect(errors).toEqual([]);
});

test("all right answers: Nora never has to show how. She bleats when she is woken, and yawns and snores as she goes to sleep", async ({ page }) => {
  const errors = watchErrors(page);
  const heard = await listen(page);
  await freshStart(page);
  await setUp(page, "Leo");
  await playButton(page).click();
  await expect.poll(heard).toEqual(["bleat"]);
  const records = await playSession(page, () => "right");
  expect(records.every((r) => !r.phases.includes("together"))).toBe(true);
  await expect(byeHold(page)).toBeVisible();
  // Nothing of hers during the puzzles
  expect(await heard()).toEqual(["bleat"]);
  await page.getByRole("button", { name: "Blue" }).click();
  await expect.poll(heard, { timeout: 30_000 }).toEqual(["bleat", "yawn", "snore", "snore", "snore"]);
  // Then it is quiet.
  await page.waitForTimeout(7000);
  expect((await heard()).length).toBe(5);
  expect(errors).toEqual([]);
});

test("asleep, Nora dreams about a word from tonight. Pressing it says it, and the note has a question for the morning", async ({ page }, info) => {
  const errors = watchErrors(page);
  await freshStart(page);
  await setUp(page, "Mina");
  await playButton(page).click();
  await playSession(page, () => "right");
  const dream = page.getByRole("button", { name: /^Nora dreams about: / });
  await expect(dream).toHaveCount(0);
  await page.getByRole("button", { name: "Green" }).click();
  await expect(dream).toBeVisible({ timeout: 30_000 });
  const word = (await dream.getAttribute("aria-label"))!.split(": ")[1];
  // Its picture is in the bubble she snores.
  await expect.poll(async () => (await dream.locator("canvas").boundingBox())!.width).toBeGreaterThan(30);
  await snap(page, info, "04-dream", { allowScrollY: false });
  await pressMoving(dream);
  await expect.poll(async () => (await said(page)).at(-1)).toBe(word);

  await hold(page, /Grown-ups: press and hold/);
  await expect(page.getByText(`“${word}”. In the morning, ask Mina what Nora dreamed about.`)).toBeVisible();
  await expect(page.getByRole("img", { name: word, exact: true })).toBeVisible();
  await snap(page, info, "05-note-dream");
  await page.getByRole("button", { name: "Done" }).click();
  await expect(dream).toBeVisible();

  // Opened again later tonight, she is still dreaming about it, and the note is still there.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Good night, Mina!" })).toBeVisible();
  await expect(page.getByRole("button", { name: `Nora dreams about: ${word}` })).toBeVisible();
  await expect.poll(async () => (await dream.locator("canvas").boundingBox())!.width).toBeGreaterThan(30);
  await snap(page, info, "05-asleep-dream", { allowScrollY: false });
  await page.goto("/parent");
  await expect(page.getByText(`“${word}”. In the morning, ask Mina what Nora dreamed about.`)).toBeVisible();
  await snap(page, info, "05-parent-dream");
  expect(errors).toEqual([]);
});

test("a second session keeps the first one's progress", async ({ page }) => {
  await freshStart(page);
  await setUp(page, "Ana");
  await playButton(page).click();
  await playSession(page, () => "right");
  const night1 = await readActive(page);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Good night, Ana!" })).toBeVisible();
  await playAgain(page);
  await expect(page.locator("main[data-turn]")).toHaveAttribute("data-turn", "0");
  const night2 = await readActive(page);
  expect(Object.keys(night2.progress).length).toBeGreaterThanOrEqual(Object.keys(night1.progress).length);
});

test("reload in the middle of a session picks up at the same puzzle", async ({ page }, info) => {
  const errors = watchErrors(page);
  await freshStart(page);
  await setUp(page, "Sam");
  await playButton(page).click();
  await playSession(page, () => "right", { stopAtTurn: 4 });
  const before = await readActive(page);
  expect(Object.keys(before.progress).length).toBeGreaterThan(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Hi Sam!" })).toBeVisible();
  await expect(page.getByText("4 of 12 done tonight")).toBeVisible();
  await snap(page, info, "06-after-reload");
  await page.getByRole("button", { name: "Keep playing" }).click();
  await expect(page.locator("main[data-turn]")).toHaveAttribute("data-turn", "4");
  const after = await readActive(page);
  expect(after.progress).toEqual(before.progress);
  // And it still finishes.
  await playSession(page, () => "right");
  await expect(byeHold(page)).toBeVisible();
  expect(errors).toEqual([]);
});

test("stopping: X asks first, Keep playing goes back, a grown-up's hold stops and nothing keeps talking", async ({ page }) => {
  const errors = watchErrors(page);
  await freshStart(page);
  await setUp(page, "Kai");
  await playButton(page).click();
  await playSession(page, () => "right", { stopAtTurn: 2 });
  await page.getByRole("button", { name: "Stop playing" }).click();
  await page.getByRole("button", { name: "Keep playing" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("main[data-turn]")).toHaveAttribute("data-turn", "2");
  await stopSession(page);
  const count = (await said(page)).length;
  await page.waitForTimeout(1500);
  expect((await said(page)).length, "lines spoken after stopping").toBe(count);
  expect(errors).toEqual([]);
});

test("sound off: no more speech, the words still show, and Nora falls asleep without a sound", async ({ page }) => {
  const heard = await listen(page);
  await freshStart(page);
  await setUp(page, "Zoe");
  await playButton(page).click();
  await expect.poll(heard).toEqual(["bleat"]);
  await page.getByRole("button", { name: "Turn sound off" }).click();
  await expect(page.getByRole("button", { name: "Turn sound on" })).toBeVisible();
  // A tap also wakes the device's voice, with a blank line that nobody hears.
  const lines = async () => (await said(page)).filter((line) => line.trim());
  const before = await lines();
  await playSession(page, () => "right", { stopAtTurn: 4 });
  await expect(page.locator("main[data-turn] [aria-live=polite]").first()).not.toBeEmpty();
  await playSession(page, () => "right");
  await page.getByRole("button", { name: "Blue" }).click();
  await expect(page.getByRole("button", { name: /^Nora dreams about: / })).toBeVisible({ timeout: 30_000 });
  expect(await lines()).toEqual(before);
  expect(await heard()).toEqual(["bleat"]);
});

test("grown-ups' corner: change name keeps progress; add a second child; pick between them", async ({ page }, info) => {
  const errors = watchErrors(page);
  await freshStart(page);
  await setUp(page, "Ivy");
  await playButton(page).click();
  await playSession(page, () => "right", { stopAtTurn: 3 });
  await stopSession(page);
  await backToReady(page);
  const before = await readActive(page);

  await openGrownUps(page);
  await snap(page, info, "07-grown-ups-open");
  await page.getByRole("button", { name: "Change name or buddy" }).click();
  await expect(page.getByLabel("Child's first name")).toHaveValue("Ivy");
  await page.getByLabel("Child's first name").fill("Ivy Rose");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Good night, Ivy Rose!" })).toBeVisible();
  expect((await readActive(page)).progress).toEqual(before.progress);

  await openGrownUps(page);
  await page.getByRole("button", { name: "Add a child" }).click();
  await page.getByLabel("Child's first name").fill("Ben");
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("heading", { name: "Hi Ben!" })).toBeVisible();
  expect(Object.keys((await readActive(page)).progress)).toEqual([]);

  await page.getByRole("button", { name: "Not Ben?" }).click();
  await expect(page.getByRole("heading", { name: "Who's playing tonight?" })).toBeVisible();
  await snap(page, info, "08-pick");
  await page.locator("[data-child]", { hasText: "Ivy Rose" }).click();
  await expect(page.getByRole("heading", { name: "Good night, Ivy Rose!" })).toBeVisible();
  expect(errors).toEqual([]);
});
