// The landing page: what a parent reads and tries, and the design rules every FiveStudy screen follows
// (few words, nothing that jumps, no coloured strips down the side of a card).
import { fakeSpeech } from "./helpers";
import { expect, test } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await fakeSpeech(page);
  await page.addInitScript(() => {
    const moved: string[] = [];
    (window as unknown as { __moved: string[] }).__moved = moved;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
        if (!e.hadRecentInput && e.value > 0.001) moved.push(e.value.toFixed(3));
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto("/");
});

test("says what it is in few words, and Play opens the app", async ({ page }) => {
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ten minutes a night.");
  await expect(page.getByText("Math, reading and writing for ages 4 to 8.")).toBeVisible();
  const words = (await page.locator("body").innerText()).trim().split(/\s+/).length;
  expect(words, "words on the page").toBeLessThan(160);
  await page.getByRole("link", { name: "Play" }).first().click();
  await expect(page.getByRole("heading", { name: "Who's playing?" })).toBeVisible();
});

test("nothing moves while it loads or scrolls, and no card has a coloured side", async ({ page }) => {
  await page.waitForLoadState("networkidle");
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 500) {
    await page.evaluate((to) => window.scrollTo({ top: to, behavior: "instant" }), y);
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => (window as unknown as { __moved: string[] }).__moved), "layout shifts").toEqual([]);
  const strips = await page.evaluate(() =>
    [...document.querySelectorAll("body *")].filter((el) => {
      const s = getComputedStyle(el);
      const [left, right, top] = [s.borderLeftWidth, s.borderRightWidth, s.borderTopWidth].map(parseFloat);
      return Math.max(left, right) > 1 && top === 0;
    }).length,
  );
  expect(strips, "borders on one side only").toBe(0);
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
    return [at(svg.querySelector(".k-next")!), ...[...svg.querySelectorAll<SVGCircleElement>(".k-peg")].map(at)];
  });
  await page.mouse.move(dots[0].x, dots[0].y);
  await page.mouse.down();
  for (const d of dots) await page.mouse.move(d.x, d.y, { steps: 6 });
  await page.mouse.up();
  await expect(write).toHaveAttribute("aria-label", "Trace the letter u");
});

test("touching the buddy brings the next one", async ({ page }) => {
  await page.getByRole("button", { name: "Bibo. Meet the next buddy" }).click();
  await expect(page.getByRole("button", { name: "Lumi. Meet the next buddy" })).toBeVisible();
});
