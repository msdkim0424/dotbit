// The landing page: what a parent reads and tries. The design rules for every page are in rules.spec.ts.
import { fakeSpeech } from "./helpers";
import { expect, test } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await fakeSpeech(page);
  await page.goto("/");
});

test("says what it is in few words, and Play opens the app", async ({ page }) => {
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ten minutes a night.");
  await expect(page.getByText("Math, reading and writing for ages 4 to 8.")).toBeVisible();
  const words = (await page.locator("body").innerText()).trim().split(/\s+/).length;
  expect(words, "words on the page").toBeLessThan(205);
  await page.getByRole("link", { name: "Play" }).first().click();
  await expect(page.getByRole("heading", { name: "Who's playing?" })).toBeVisible();
});

test("the three puzzles can be played", async ({ page }) => {
  // Counting: a wrong number is taken away and the beads are counted; the right one brings a new puzzle.
  const math = page.locator(".k-math");
  const beads = math.getByRole("button", { name: /^Bead/ });
  await expect(beads).toHaveCount(7);
  await math.getByRole("button", { name: "8", exact: true }).click();
  await expect(math.getByRole("button", { name: "8", exact: true })).toBeDisabled();
  await expect(math.locator('.bead[aria-pressed="true"]')).toHaveCount(7);
  await math.getByRole("button", { name: "7", exact: true }).click();
  await expect(beads).not.toHaveCount(7);

  // Reading: the picture of the word.
  const read = page.locator(".k-read");
  await expect(read.getByText("frog", { exact: true })).toBeVisible();
  await read.getByRole("button", { name: "sun" }).click();
  await expect(read.getByRole("button", { name: "sun" })).toBeDisabled();
  await read.getByRole("button", { name: "frog" }).click();
  await expect(read.getByText("bus", { exact: true })).toBeVisible();

  // Writing: a finger along the dots finishes the letter, and the next one comes.
  const write = page.locator(".k-write svg");
  await write.scrollIntoViewIfNeeded();
  await expect(write).toHaveAttribute("aria-label", "Trace the letter s");
  const dots = await write.evaluate((svg: SVGSVGElement) => {
    const m = svg.getScreenCTM()!;
    const at = (c: SVGCircleElement) => ({ x: c.cx.baseVal.value * m.a + m.e, y: c.cy.baseVal.value * m.d + m.f });
    return [at(svg.querySelector(".trace-next")!), ...[...svg.querySelectorAll<SVGCircleElement>(".trace-peg")].map(at)];
  });
  await page.mouse.move(dots[0].x, dots[0].y);
  await page.mouse.down();
  for (const d of dots) await page.mouse.move(d.x, d.y, { steps: 6 });
  await page.mouse.up();
  await expect(write).toHaveAttribute("aria-label", "Trace the letter u");
});

test("Nora falls asleep, a tap wakes her, and she falls asleep again", async ({ page }) => {
  const sleeping = page.getByRole("button", { name: "Wake Nora" });
  await expect(sleeping).toBeVisible({ timeout: 25_000 });
  await sleeping.click();
  await expect(page.getByRole("button", { name: "Nora and her friends" })).toBeVisible();
  await expect(sleeping).toBeVisible({ timeout: 25_000 });
});

test("after the ten minutes Nora dreams about a word, and the note asks about the same one", async ({ page }) => {
  await page.locator(".k-sleeper").scrollIntoViewIfNeeded();
  await expect(page.locator(".k-note")).toContainText("“frog”. In the morning, ask Leo what Nora dreamed about.");
  await expect(page.locator(".k-sleeper").getByRole("button", { name: "Nora dreams about: frog" })).toBeVisible({ timeout: 25_000 });
});

test("each of Nora's friends shows its habit", async ({ page }) => {
  await page.locator(".k-hank").scrollIntoViewIfNeeded();
  // Hank counts the first five as well, Viv sees a fish in "frog", Deb turns her b round, and Jeff says nine to six.
  await expect(page.locator(".k-hank .k-says")).toHaveText("8", { timeout: 15_000 });
  await page.locator(".k-viv").scrollIntoViewIfNeeded();
  await expect(page.getByRole("img", { name: "a fish" })).toBeVisible({ timeout: 15_000 });
  await page.locator(".k-deb").scrollIntoViewIfNeeded();
  await expect(page.locator(".k-name b[data-turned]")).toBeVisible({ timeout: 15_000 });
  await page.locator(".k-jeff").scrollIntoViewIfNeeded();
  await expect(page.locator(".k-jeff .k-says")).toHaveText("9!", { timeout: 15_000 });
  await expect(page.locator(".k-jeff .k-says")).toHaveText("6?", { timeout: 15_000 });
});
