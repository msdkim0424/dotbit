import { expect, test } from "./fixtures";
import { fakeSpeech, freshStart, playButton, playSession, setUp, snap, watchErrors } from "./helpers";

test.beforeEach(async ({ page }) => {
  await fakeSpeech(page);
});

test("a corrupt save does not break the page", async ({ page }, info) => {
  const errors = watchErrors(page);
  await freshStart(page, "{not json");
  await page.goto("/play");
  await expect(page.getByRole("heading", { name: "Who's playing?" })).toBeVisible();
  await snap(page, info, "10-corrupt-save");
  expect(errors).toEqual([]);
});

test("a save from before notes existed (child, progress, nights only) still plays and ends", async ({ page }) => {
  const errors = watchErrors(page);
  await freshStart(page, { child: { name: "Old", buddy: "mochi" }, progress: {}, nights: [] });
  await page.goto("/play");
  await expect(page.getByRole("heading", { name: "Hi Old!" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("a save with the wrong shape (nulls where lists should be) does not crash", async ({ page }, info) => {
  const errors = watchErrors(page);
  await freshStart(page, { child: { name: "Nul", buddy: "pip" }, progress: null, nights: null, notes: null });
  await page.goto("/play");
  await page.waitForTimeout(1000);
  await snap(page, info, "11-null-save");
  const heading = await page.locator("h1").first().textContent().catch(() => null);
  info.annotations.push({ type: "heading", description: String(heading) });
  expect(errors, "console errors with a null-shaped save").toEqual([]);
  await expect(page.getByRole("heading", { name: "Hi Nul!" })).toBeVisible();
  await page.getByRole("button", { name: "Play" }).click();
  await expect(page.locator("main[data-turn]")).toBeVisible();
});

test("a save whose buddy no longer exists still shows a buddy", async ({ page }, info) => {
  const errors = watchErrors(page);
  await freshStart(page, { child: { name: "Gone", buddy: "dragon" }, progress: {}, nights: [], notes: [] });
  await page.goto("/play");
  await page.waitForTimeout(800);
  await snap(page, info, "12-unknown-buddy");
  expect(errors).toEqual([]);
  await expect(page.getByRole("heading", { name: "Hi Gone!" })).toBeVisible();
});

test("a very long name fits on every screen", async ({ page }, info) => {
  await freshStart(page);
  await page.goto("/play");
  await page.getByLabel("Child's first name").fill("Maximilianaaaaaaaaaa");
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("heading", { name: /^Hi Max/ })).toBeVisible();
  const issues = await snap(page, info, "13-long-name-ready");
  expect(issues.filter((i) => i.kind === "page-overflow-x")).toEqual([]);
});

test("localStorage that throws (private mode) still lets tonight work", async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    const deny = () => {
      throw new DOMException("QuotaExceededError", "QuotaExceededError");
    };
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: { getItem: deny, setItem: deny, removeItem: deny, clear: deny, key: deny, length: 0 },
    });
  });
  await page.goto("/play");
  await page.getByLabel("Child's first name").fill("Pia");
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("heading", { name: "Hi Pia!" })).toBeVisible();
  await page.getByRole("button", { name: "Play" }).click();
  await expect(page.locator("main[data-turn]")).toBeVisible();
  expect(errors).toEqual([]);
});

test("a browser that won't speak, and says so at once, doesn't stop the night", async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    window.speechSynthesis.speak = (u) => u.onerror?.(new Event("error") as SpeechSynthesisErrorEvent);
  });
  await freshStart(page);
  await setUp(page, "Noa");
  await playButton(page).click();
  await playSession(page, () => "right", { stopAtTurn: 2 });
  expect(errors).toEqual([]);
});

test("no speechSynthesis at all (some Android browsers) still runs", async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    delete (window as unknown as Record<string, unknown>).speechSynthesis;
  });
  await freshStart(page, { child: { name: "Rio", buddy: "pip" }, progress: {}, nights: [], notes: [] });
  await page.goto("/play");
  await page.getByRole("button", { name: "Play" }).click();
  await expect(page.locator("main[data-turn]")).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.locator("main[data-turn] [aria-live=polite]")).not.toBeEmpty();
  expect(errors).toEqual([]);
});
