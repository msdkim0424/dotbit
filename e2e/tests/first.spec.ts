// What a page shows before its scripts are there (tools/first in the app). Replit's host sends them uncompressed, so on a
// slow phone that is all there is for a second or two, and most people who tap an ad are on one.
import type { Page } from "@playwright/test";
import { fakeSpeech, snap, watchErrors } from "./helpers";
import { expect, test } from "./fixtures";
import { DEV_PORT } from "../playwright.config";

test.skip(process.env.E2E_SOURCE === "live" || !!process.env.E2E_NO_PROD, "needs the production build (not built with E2E_SOURCE=live or E2E_NO_PROD)");
// A page that an offline worker answers for is never slow.
test.use({ baseURL: "http://localhost:5185", serviceWorkers: "block" });

test.beforeEach(async ({ page }) => {
  await fakeSpeech(page);
});

/** Opens a page and keeps its scripts back until the returned function is called. */
async function open(page: Page, path: string) {
  let send = () => {};
  const sent = new Promise<void>((done) => (send = done));
  await page.route(/\/assets\/[^/]+\.js$/, async (route) => {
    await sent;
    await route.continue();
  });
  // Scripts of this kind hold up both "load" and "DOMContentLoaded".
  await page.goto(path, { waitUntil: "commit" });
  return send;
}

/** Where the words, the buttons and the animals at the top are. */
const places = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("main h1, main p, main a, main button, main .buddy")]
      .map((el) => ({ el, box: el.getBoundingClientRect() }))
      .filter(({ el, box }) => box.width && box.top < innerHeight && getComputedStyle(el).visibility === "visible")
      .map(({ el, box }) => `${el.tagName} ${el.className} ${(el.textContent ?? "").slice(0, 30)}: ${[box.x, box.y, box.width, box.height].map(Math.round).join(" ")}`),
  );

const PAGES: [path: string, title: string, animals: number][] = [
  ["/", "Ten minutes a night.", 1],
  ["/2027/", "It's the year of the sheep.", 1],
  ["/2027/#Mina", "Mina sent you a sheep.", 1],
  [`/2027-ko/#${encodeURIComponent("미나")}`, "미나님이 양을 보냈어요.", 1],
  ["/which/", "Which one is yours?", 5],
  ["/a-deb/", "Which one is yours?", 5],
  ["/hank/", "Hank counts everything from one.", 1],
  ["/viv/", "Viv reads the first letter and guesses.", 1],
  ["/deb/", "Deb mixes up b and d.", 1],
  ["/jeff/", "Jeff answers before he counts.", 1],
];
for (const [path, title, animals] of PAGES) {
  test(`before its scripts, ${path} has its words, its buttons and its animals, and nothing moves when they come`, async ({ page }, info) => {
    const errors = watchErrors(page);
    const send = await open(page, path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toHaveText(title);
    await expect.poll(() => page.evaluate(() => document.fonts.check("800 40px Gabarito"))).toBe(true);
    if (path.includes("-ko")) await expect.poll(() => page.evaluate(() => document.fonts.check("800 40px Jua", "새"))).toBe(true);
    const pictures = page.locator(".buddy > img");
    await expect.poll(() => pictures.evaluateAll((all) => (all as HTMLImageElement[]).filter((img) => {
      const { top, bottom } = img.parentElement!.getBoundingClientRect();
      return img.complete && img.naturalWidth > 0 && top < innerHeight && bottom > 0;
    }).length)).toBeGreaterThanOrEqual(animals);
    const before = await places(page);
    await snap(page, info, `first${path.replace(/[^a-z0-9]/gi, "-")}`);

    send();
    await expect(page.locator(".buddy > canvas").first()).toBeVisible();
    await expect(pictures).toHaveCount(0);
    expect(await places(page)).toEqual(before);
    expect(errors).toEqual([]);
  });
}

test("before its scripts, Play on the landing page already opens the app", async ({ page }) => {
  const send = await open(page, "/");
  await page.getByRole("link", { name: "Play" }).first().click({ noWaitAfter: true });
  send();
  await expect(page).toHaveURL(/\/play\/?$/);
  await expect(page.getByRole("heading", { name: "Who's playing?" })).toBeVisible();
});

test("the app and the parent page never show somebody else's first look", async ({ request }) => {
  for (const path of ["/play/", "/parent/"]) expect(await (await request.get(path)).text(), path).toContain('<div id="root"></div>');
});

test("the pictures of the animals are what the app draws now (or: node src/landing/tools/make-icons.mjs first)", async ({ page }) => {
  // The dev server, to draw with the app's own code.
  await page.goto(`http://localhost:${DEV_PORT}/privacy`);
  const far = await page.evaluate(async () => {
    const { FIRST, firstPicture } = await import("/src/landing/og/first.ts" as string) as { FIRST: string[]; firstPicture: (who: string) => Promise<HTMLCanvasElement> };
    // How far each picture is from the drawing, from 0 to 255 for every colour of every pixel.
    return Object.fromEntries(await Promise.all(FIRST.map(async (who) => {
      const drawn = await firstPicture(who);
      const saved = new Image();
      saved.src = `/first/${who}.webp`;
      await saved.decode();
      const { width, height } = drawn;
      const [a, b] = [drawn, saved].map((from) => {
        const ctx = Object.assign(document.createElement("canvas"), { width, height }).getContext("2d")!;
        ctx.fillStyle = "#bfe1fb";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(from, 0, 0);
        return ctx.getImageData(0, 0, width, height).data;
      });
      return [who, a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length] as const;
    })));
  });
  expect(Object.keys(far)).toHaveLength(7);
  // Saving them this small is about 1. One bead in another colour, or eyes that look a little to the side, is 1.5 or more.
  for (const [who, by] of Object.entries(far)) expect(by, who).toBeLessThan(1.3);
});
