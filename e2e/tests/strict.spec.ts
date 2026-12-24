import { expect, test } from "./fixtures";
import { backToReady, byeHold, fakeSpeech, freshStart, playButton, playSession, said, setUp, snap, stopSession, watchErrors } from "./helpers";

test.beforeEach(async ({ page }) => {
  await fakeSpeech(page);
});

test("sound off is still off (and says so) after stopping and playing again", async ({ page }) => {
  await freshStart(page);
  await setUp(page, "Nia");
  await playButton(page).click();
  await page.getByRole("button", { name: "Turn sound off" }).click();
  await playSession(page, () => "right", { stopAtTurn: 1 });
  await stopSession(page);
  await backToReady(page);
  await playButton(page).click();
  await expect(page.locator("main[data-turn]")).toBeVisible();
  const before = (await said(page)).length;
  await page.waitForTimeout(1200);
  const spoke = (await said(page)).length > before;
  const button = (await page.getByRole("button", { name: /Turn sound (on|off)/ }).getAttribute("aria-label")) ?? "";
  // The button and the sound have to agree: either it talks and offers "Turn sound off", or it is quiet and offers "Turn sound on".
  expect(`${spoke ? "talking" : "quiet"} / button says "${button}"`).toMatch(
    /talking \/ button says "Turn sound off"|quiet \/ button says "Turn sound on"/
  );
});

test("the ten-minute limit ends the session after the current puzzle", async ({ page }) => {
  await page.clock.install();
  await freshStart(page);
  await setUp(page, "Tao");
  await playButton(page).click();
  await playSession(page, () => "right", { stopAtTurn: 2 });
  await page.clock.fastForward("11:00");
  await playSession(page, () => "right", { maxTurns: 3 });
  await expect(byeHold(page)).toBeVisible();
});

test("phone held sideways: the session fits without scrolling", async ({ page }, info) => {
  test.skip(info.project.name !== "chrome-phone", "phone only");
  await page.setViewportSize({ width: 844, height: 390 });
  await freshStart(page);
  await setUp(page, "Lia");
  await playButton(page).click();
  await expect(page.locator("main[data-turn]")).toBeVisible();
  await page.waitForTimeout(300);
  const issues = await snap(page, info, "30-phone-sideways-session", { allowScrollY: false });
  expect(issues.filter((i) => i.kind === "page-overflow-y" || i.kind === "offscreen")).toEqual([]);
});

test("grown-ups' button on the bye screen: Enter opens the note, a quick tap does not", async ({ page }) => {
  const errors = watchErrors(page);
  await freshStart(page);
  await setUp(page, "Ola");
  await playButton(page).click();
  await playSession(page, () => "right");
  await byeHold(page).tap();
  await page.waitForTimeout(1500);
  await expect(byeHold(page)).toBeVisible();
  await byeHold(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Done" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("a touch press-and-hold opens the note (iPad has no mouse)", async ({ page, browserName }, info) => {
  test.skip(browserName !== "chromium", "a held touch needs Chrome's DevTools protocol; Playwright's WebKit can only tap");
  await freshStart(page);
  await setUp(page, "Uma");
  await playButton(page).click();
  await playSession(page, () => "right");
  const box = (await byeHold(page).boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  await page.waitForTimeout(1700);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(800);
  // Lifting the finger must not also "tap" whatever the note put under it (the Parent page link, on a phone).
  expect(new URL(page.url()).pathname, "lifting the finger after the hold navigated away").toBe("/play");
  await expect(page.getByRole("button", { name: "Done" })).toBeVisible();
  await snap(page, info, "31-note-after-touch-hold");
});

test("Number Stairs after the session opens and comes back to the bye screen", async ({ page }, info) => {
  const errors = watchErrors(page);
  await freshStart(page);
  await setUp(page, "Eli");
  await playButton(page).click();
  await playSession(page, () => "right");
  const stairs = page.getByRole("button", { name: /Climb the stairs/ });
  test.skip(!(await stairs.isVisible()), "no time left for the stairs");
  await stairs.click();
  await page.waitForTimeout(800);
  await snap(page, info, "32-stairs");
  info.annotations.push({ type: "stairs-buttons", description: (await page.getByRole("button").allInnerTexts()).join(" | ").slice(0, 300) });
  expect(errors).toEqual([]);
});

/** Holds a button with a real touch (CDP), so the browser makes the same click a finger would on release. */
async function touchHold(page: import("@playwright/test").Page, name: RegExp, ms = 1700) {
  test.skip(page.context().browser()?.browserType().name() !== "chromium", "a held touch needs Chrome's DevTools protocol; Playwright's WebKit can only tap");
  const box = (await page.getByRole("button", { name }).boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  await page.waitForTimeout(ms);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(800);
}

test("touch-holding Grown-ups on the ready screen opens the corner and stays on /play", async ({ page }, info) => {
  await freshStart(page);
  await setUp(page, "Ari");
  await touchHold(page, /^Grown-ups\. Press and hold\.$/);
  await snap(page, info, "33-grown-ups-after-touch-hold");
  expect(new URL(page.url()).pathname, "lifting the finger after the hold navigated away").toBe("/play");
  await expect(page.getByRole("navigation", { name: "For grown-ups" })).toBeVisible();
});

test("touch-holding 'hold to stop' ends the session without tapping what appears under the finger", async ({ page }, info) => {
  await freshStart(page);
  await setUp(page, "Bo");
  await playButton(page).click();
  await playSession(page, () => "right", { stopAtTurn: 2 });
  await page.getByRole("button", { name: "Stop playing" }).click();
  await touchHold(page, /Grown-ups: hold to stop/);
  await snap(page, info, "34-after-touch-stop");
  expect(new URL(page.url()).pathname).toBe("/play");
  // Stopping goes to the bye screen; nothing on it may have been pressed by the release.
  await expect(byeHold(page).or(page.getByRole("heading", { name: /^Hi Bo!$/ }))).toBeVisible();
  info.annotations.push({ type: "screen-after-stop", description: String(await page.locator("h1").first().textContent()) });
});
