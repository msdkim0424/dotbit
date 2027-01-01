// The rules in docs/DESIGN.md that a machine can check, on every page people see: nothing jumps, no coloured strip
// down one side, nothing cut off or too small to press, and the right ground before the app has loaded.
import type { Page } from "@playwright/test";
import { audit, fakeSpeech, freshStart } from "./helpers";
import { expect, test } from "./fixtures";

const today = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / 86_400_000);
const night = (ago: number) => ({
  at: new Date(Date.now() - ago * 86_400_000).toISOString(),
  headline: "Maximilian-Alexander played for 9 minutes and tried 12 puzzles.",
  points: [
    { label: "Going well", text: "Got the hang of telling which group has more." },
    { label: "Try this tomorrow", text: "Set the table together and count the plates out loud." },
    { label: "Nora's dream", text: "“umbrella”. In the morning, ask Maximilian-Alexander what Nora dreamed about.", dream: { text: "umbrella", picture: "☂️" } },
  ],
});
const FAMILY = {
  child: { name: "Maximilian-Alexander", buddy: "lumi" },
  progress: {},
  nights: [today - 2, today - 1, today],
  notes: [night(2), night(1), night(0)],
};

test.beforeEach(async ({ page }) => {
  await fakeSpeech(page);
  await page.addInitScript(() => {
    const moved: string[] = [];
    (window as unknown as { __moved: string[] }).__moved = moved;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean; sources?: { node?: Node }[] })[]) {
        if (e.hadRecentInput || e.value <= 0.001) continue;
        const what = (e.sources ?? []).map((s) => (s.node as Element | undefined)?.className || s.node?.nodeName).join(", ");
        moved.push(`${e.value.toFixed(3)} (${what})`);
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
});

const strips = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("body *")].filter((el) => {
      const s = getComputedStyle(el);
      const [left, right, top] = [s.borderLeftWidth, s.borderRightWidth, s.borderTopWidth].map(parseFloat);
      return Math.max(left, right) > 1 && top === 0;
    }).map((el) => el.className),
  );

for (const [path, who] of [
  ["/", "nobody"],
  ["/play", "nobody"],
  ["/play", "a child"],
  ["/parent", "nobody"],
  ["/parent", "a child"],
  ["/privacy/", "nobody"],
  ["/terms/", "nobody"],
  ["/make/", "nobody"],
  ["/make/#jeff", "a child"],
  ["/chart/", "nobody"],
  ["/chart/", "a child"],
  ["/color/", "nobody"],
  ["/color/#sheep/past-ten", "a child"],
  ["/b-and-d/", "nobody"],
  ["/b-and-d-ko/", "nobody"],
  ["/dream/", "nobody"],
  ["/2027/#Mina", "nobody"],
  ["/2027-ko/", "nobody"],
  ["/which/", "nobody"],
  ["/hank/", "nobody"],
  ["/viv/", "nobody"],
  ["/deb/", "nobody"],
  ["/jeff/", "nobody"],
]) {
  test(`${path} with ${who} on this device: nothing jumps, nothing is cut off, every button is big enough`, async ({ page }) => {
    await freshStart(page, who === "nobody" ? undefined : FAMILY);
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += 500) {
      await page.evaluate((to) => window.scrollTo({ top: to, behavior: "instant" }), y);
      await page.waitForTimeout(120);
    }
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => (window as unknown as { __moved: string[] }).__moved), "layout shifts").toEqual([]);
    expect(await strips(page), "borders down one side").toEqual([]);
    expect(await audit(page), "layout problems").toEqual([]);
  });
}

test("the right ground is there before the app has loaded", async ({ page }) => {
  await freshStart(page, FAMILY);
  const grounds = () =>
    page.evaluate(() => [document.documentElement.style.getPropertyValue("--ground"), document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content]);
  await page.goto("/parent");
  await expect(page.getByRole("heading", { name: "Maximilian-Alexander", level: 1 })).toBeVisible();
  for (const path of ["/", "/play", "/parent", "/privacy/", "/terms/", "/make/", "/chart/", "/color/", "/b-and-d/", "/b-and-d-ko/", "/dream/", "/2027/", "/2027-ko/", "/which/", "/a-jeff/", "/hank/", "/viv/", "/deb/", "/jeff/"]) {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    const loaded = await grounds();
    await page.route("**/src/main.tsx*", (route) => route.abort());
    await page.goto(path);
    expect(await grounds(), `${path} before the app has loaded`).toEqual(loaded);
    await page.unroute("**/src/main.tsx*");
  }
});
