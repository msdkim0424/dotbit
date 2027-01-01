import { expect, test } from "./fixtures";
import {
  backToReady, byeHold, DEVICE_KEY, fakeSpeech, freshStart, hold, listen, openGrownUps, playAgain, playButton, playSession, pressMoving, readActive, said, setUp, snap, start,
  stopSession, watchErrors, type Item, type Plan,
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
  // A family that plays somewhere else already has a way to it.
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/parent#sign-in");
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
  // One thing to do next. On the first night, that is a time for tomorrow, in the calendar of whoever is reading.
  await expect(page.locator(".step")).toHaveText(/^Remind me at \d+:(00|15|30|45) [AP]M every day/);
  await expect(page.locator(".step")).toHaveAttribute("href", /^\/api\/bedtime\.ics\?from=20\d{6}&at=\d{4}$/);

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

test("a parent says which friend they are like: Nora looks for it, the child plays as ever, and the note says how often", async ({ page }, info) => {
  test.setTimeout(480_000);
  const errors = watchErrors(page);
  await freshStart(page);
  await page.goto("/play");
  await page.getByLabel("Child's first name").fill("Ida");
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Which one sounds like Ida?");
  await expect(page.locator(".four button")).toHaveCount(4);
  expect(await snap(page, info, "02-which-one")).toEqual([]);
  await page.getByRole("button", { name: "Deb mixes up b and d." }).click();
  await expect(page.getByRole("heading", { name: "Hi Ida!" })).toBeVisible();
  expect((await readActive(page)).look).toMatchObject({ who: "deb" });

  await playButton(page).click();
  const starts = (item: Item) => item.kind === "letter" && /^[bd]/.test(item.word.text);
  const records = await playSession(page, (_, item) => (starts(item) ? "wrong-once" : "right"));
  expect(records.filter((r) => r.plan === "wrong-once").length).toBeGreaterThanOrEqual(3);
  expect((await said(page)).join(" ")).not.toMatch(/mix(es|ed)? (them )?up|Deb/);
  await page.getByRole("button", { name: "Pink" }).click();
  await hold(page, /Grown-ups: press and hold/);
  const first = page.locator(".points > div").first();
  await expect(first.locator("dt")).toHaveText("Does Ida mix up b and d?");
  await expect(first.locator("dd")).toHaveText(/^b or d came up \w+( times)? tonight\. .*Ida mixed them up\. Two nights to go\.$/);
  await expect(page.locator(".points > div", { hasText: "Try this tomorrow" })).toContainText("One letter at a time.");
  await snap(page, info, "05-note-answer");

  await page.goto("/parent");
  const looked = page.getByRole("region", { name: "Does Ida mix up b and d?" });
  await expect(looked).toContainText("Nora is looking.Two nights to go.");
  await expect(looked.getByRole("listitem")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("on the third night the note has the answer, and someone to tell", async ({ page }, info) => {
  test.setTimeout(480_000);
  const today = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / 86_400_000);
  const night = (n: number, ago: number) => ({
    headline: "Ida played for 9 minutes.", day: today - ago, at: new Date(Date.now() - ago * 86_400_000).toISOString(),
    points: [{ label: "Does Ida mix up b and d?", text: "Twice.", saw: { who: "deb", night: n, chances: 3, did: 2 } }],
  });
  // As on a device where nobody was asked: the nights before are in the notes.
  await freshStart(page, { child: { name: "Ida", buddy: "lumi" }, progress: {}, nights: [today - 2, today - 1], notes: [night(1, 2), night(2, 1)] });
  await page.goto("/play");
  await playButton(page).click();
  await playSession(page, (_, item) => (item.kind === "letter" && /^[bd]/.test(item.word.text) ? "wrong-once" : "right"));
  await page.getByRole("button", { name: "Pink" }).click();
  await hold(page, /Grown-ups: press and hold/);
  await expect(page.locator(".points dd").first()).toHaveText(/^Yes, often\. In three nights: \d+\u00a0of\u00a0\d+ times with b or\u00a0d\. Nora looks again in two weeks\.$/);
  await expect(page.locator(".step")).toHaveText(/^Tell a friend you have a Deb/);
  expect(await snap(page, info, "05-note-third-night")).toEqual([]);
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

/** Tonight, after so many nights before it. Needs page.clock, because it is over after three puzzles. */
async function playNight(page: Page, before: number) {
  await page.evaluate(([key, before]) => {
    const device = JSON.parse(localStorage.getItem(key as string)!);
    const today = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / 86_400_000);
    device.children[0].nights = Array.from({ length: before as number }, (_, i) => today - (before as number) + i);
    localStorage.setItem(key as string, JSON.stringify(device));
    localStorage.removeItem("dotbit:ten-minutes:tonight:v1");
  }, [DEVICE_KEY, before] as const);
  await page.goto("/play");
  await playButton(page).click();
  await playSession(page, () => "right", { stopAtTurn: 3 });
  await page.clock.fastForward("11:00");
  await playSession(page, () => "right", { maxTurns: 3 });
}

test("with the last bead of a coat a lamb comes, and Nora gives it all 25. Then everyone sleeps", async ({ page }, info) => {
  const errors = watchErrors(page);
  const heard = await listen(page);
  await page.clock.install();
  await freshStart(page);
  await setUp(page, "Mina");
  await playNight(page, 24);
  await page.getByRole("button", { name: "Pink" }).click();
  await expect.poll(heard, { timeout: 20_000 }).toEqual(["bleat", "lamb"]);
  await snap(page, info, "19-lamb");
  await expect.poll(heard, { timeout: 30_000 }).toContain("yawn");
  const kid = await readActive(page);
  expect(kid.nights).toHaveLength(25);
  expect(kid.wool).toEqual({ [kid.nights[24]]: 4 });
  await byeHold(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("That was bead number 25, and Nora gave her whole coat to a lamb. Ask Mina what it is called.")).toBeVisible();
  await expect(page.locator(".step")).toHaveText(/a picture of Nora and her lamb$/);
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("heading", { name: "Good night, Mina!" })).toBeVisible();
  await snap(page, info, "19-lamb-asleep");
  expect(errors).toEqual([]);
});

test("under the note there is one thing to do next: a time for it, then the beads kept safe, and now and then a picture", async ({ page }) => {
  await page.clock.install({ time: new Date(2027, 2, 2, 19) });
  await freshStart(page);
  await setUp(page, "Ida");
  const nights = async (before: number) => {
    await playNight(page, before);
    await byeHold(page).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Done" })).toBeVisible();
    return page.locator(".step");
  };
  const first = await nights(0);
  await expect(first).toHaveText(/^Remind me at/);
  await first.click();
  // Nothing changes under a finger. It just isn't offered again.
  await expect(first).toHaveText(/^Remind me at/);
  await expect(await nights(1)).toHaveText(/^Back up Nora's beads/);
  await expect(await nights(2)).toHaveText(/a picture of Nora$/);
  await expect(await nights(4)).toHaveText(/^Print Nora for the fridge/);
  await expect(await nights(4)).toHaveAttribute("href", "/chart/");
  await expect(await nights(7)).toHaveCount(0);
  const fourth = await nights(3);
  await fourth.click();
  await expect(page.getByRole("heading", { name: "Sign in or create an account" })).toBeVisible();
});

test("when the year of the sheep begins, it is a card for Grandma", async ({ page }) => {
  await page.clock.install({ time: new Date(2027, 1, 6, 19) });
  await freshStart(page);
  await setUp(page, "Ida");
  await playNight(page, 1);
  await byeHold(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".step")).toHaveText("Send Nora to GrandmaIt's the year of the sheep.");
  await page.locator(".step").click();
  await page.getByRole("button", { name: "Tell her" }).click();
  await expect(page.getByRole("textbox", { name: "From" })).toHaveValue("Ida");
});

test("on a Friday there is a page for the morning, with what she dreams about in it", async ({ page }) => {
  await page.clock.install({ time: new Date(2027, 2, 5, 19) });
  await freshStart(page);
  await setUp(page, "Ida");
  await playNight(page, 8);
  await byeHold(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".step")).toHaveText("Print a page for the morningColor it, and see what Nora dreams about.");
  await expect(page.locator(".step")).toHaveAttribute("href", /^\/color\/#[a-z]*\/(numbers|adding|taking|past-ten)$/);
  await page.locator(".step").click();
  await expect(page.getByRole("img", { name: /^A page to color: / })).toBeVisible();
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
  await start(page);
  await expect(page.getByRole("heading", { name: "Hi Ben!" })).toBeVisible();
  expect(Object.keys((await readActive(page)).progress)).toEqual([]);

  await page.getByRole("button", { name: "Not Ben?" }).click();
  await expect(page.getByRole("heading", { name: "Who's playing tonight?" })).toBeVisible();
  await snap(page, info, "08-pick");
  await page.locator("[data-child]", { hasText: "Ivy Rose" }).click();
  await expect(page.getByRole("heading", { name: "Good night, Ivy Rose!" })).toBeVisible();
  expect(errors).toEqual([]);
});
