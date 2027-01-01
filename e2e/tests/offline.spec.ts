// The production build, served the way Replit's static host serves it (replit-static.mjs on port 5185): direct
// visits to every page, and the service worker: after one visit online, /play opens and plays with no network.
import type { Page } from "@playwright/test";
import { fakeSpeech, snap, start, watchErrors } from "./helpers";
import { expect, test } from "./fixtures";

test.skip(process.env.E2E_SOURCE === "live" || !!process.env.E2E_NO_PROD, "needs the production build (not built with E2E_SOURCE=live or E2E_NO_PROD)");
test.use({ baseURL: "http://localhost:5185" });

test.beforeEach(async ({ page }) => {
  await fakeSpeech(page);
});

/** Waits for the offline worker to control the page and for the warm-up (ahead.ts keeps files after 2.5 s). */
async function workerReady(page: Page) {
  await page.waitForFunction(() => !!navigator.serviceWorker?.controller, null, { timeout: 15_000 });
  await page.waitForTimeout(3500);
}

/** First puzzle of a first night is counting: touch each thing, then press that number. Works without data-item. */
async function answerCounting(page: Page) {
  const main = page.locator("main[data-turn]");
  await expect(main).toHaveAttribute("data-turn", "0");
  const things = main.locator("[data-thing]");
  await expect(things.first()).toBeVisible();
  const n = await things.count();
  for (let i = 0; i < n; i++) await things.nth(i).click();
  await main.locator(`[data-answer="${n}"]`).click();
  await expect(main).toHaveAttribute("data-turn", "1", { timeout: 15_000 });
}

for (const path of ["/", "/play", "/parent", "/chart", "/color", "/which", "/privacy", "/terms"]) {
  test(`production: a direct visit to ${path} works and logs no errors`, async ({ page }, info) => {
    const errors = watchErrors(page);
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator("#root")).not.toBeEmpty();
    await page.waitForLoadState("networkidle");
    await snap(page, info, `60-prod${path.replace(/\//g, "-") || "-home"}`);
    expect(errors).toEqual([]);
  });
}

// Where two rules tie, the style file that comes later wins, and a build has to put them in order itself (tools/first/plugin.ts).
test("production: every page looks the same as on the dev server", async ({ page }, info) => {
  test.skip(!/chrome-(phone|ipad-landscape)/.test(info.project.name), "one narrow screen and one wide one are enough");
  await page.emulateMedia({ reducedMotion: "reduce" });
  const looks = async (origin: string, path: string) => {
    await page.goto(origin + path, { waitUntil: "networkidle" });
    await expect(page.locator("h1").first()).toBeVisible();
    await page.waitForTimeout(400);
    return page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("#root *")].filter((n) => !n.closest("svg")).map((n) => {
        const s = getComputedStyle(n);
        const px = [s.width, s.height, s.paddingTop, s.paddingLeft, s.fontSize, s.columnGap, s.rowGap, s.borderTopLeftRadius].map((v) => Math.round(parseFloat(v) / 2));
        return [n.tagName, n.className, s.display, s.position, s.backgroundColor, s.color, s.fontWeight, s.textAlign, ...px].join(" ");
      }));
  };
  for (const path of ["/", "/make/", "/chart/", "/color/", "/b-and-d/", "/b-and-d-ko/", "/dream/", "/2027/", "/2027-ko/", "/which/", "/hank/", "/jeff/", "/privacy/", "/play/", "/parent/"]) {
    const [built, meant] = [await looks("http://localhost:5185", path), await looks("http://localhost:5184", path)];
    expect(built.filter((line, i) => line !== meant[i]).slice(0, 5), path).toEqual([]);
  }
});

test("production: a link someone sent says what they got, and opens the questions", async ({ page, request }) => {
  const html = await (await request.get("/a-jeff/")).text();
  expect(html).toContain('<meta property="og:title" content="We have a Jeff. Which one is yours?" />');
  expect(html).toContain('<meta property="og:image" content="https://kids.fivestudy.com/share-jeff.jpg" />');
  expect(html).toContain('<link rel="canonical" href="https://kids.fivestudy.com/which/" />');
  await page.goto("/a-jeff/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Which one is yours?");
  await expect(page.getByRole("button", { name: "Already outside. In socks." })).toBeVisible();
});

test("production: a card has a title and a picture in its own language", async ({ request }) => {
  for (const [path, lang, title] of [["2027", "en", "Someone sent you a sheep."], ["2027-ko", "ko", "양 한 마리가 도착했어요."]]) {
    const html = await (await request.get(`/${path}/`)).text();
    expect(html).toContain(`<html lang="${lang}">`);
    expect(html).toContain(`<meta property="og:title" content="${title}" />`);
    expect(html).toContain(`<meta property="og:image" content="https://kids.fivestudy.com/share-${path}.jpg" />`);
    expect(html).toContain(`<link rel="canonical" href="https://kids.fivestudy.com/${path}/" />`);
    expect((await request.get(`/share-${path}.jpg`)).ok()).toBe(true);
  }
});

test("production: a search engine finds the same pages in Korean", async ({ request }) => {
  for (const [path, lang] of [["b-and-d", "en"], ["b-and-d-ko", "ko"]]) {
    const html = await (await request.get(`/${path}/`)).text();
    expect(html).toContain(`<html lang="${lang}">`);
    expect(html).toContain(`<link rel="canonical" href="https://kids.fivestudy.com/${path}/" />`);
    expect(html).toContain('<link rel="alternate" hreflang="en" href="https://kids.fivestudy.com/b-and-d/" />');
    expect(html).toContain('<link rel="alternate" hreflang="ko" href="https://kids.fivestudy.com/b-and-d-ko/" />');
  }
  expect(await (await request.get("/b-and-d-ko/")).text()).toContain("무료로 인쇄해서 쓰세요.");
  expect(await (await request.get("/sitemap.xml")).text()).toContain("<loc>https://kids.fivestudy.com/b-and-d-ko/</loc>");
});

test("production: a search engine knows what the site is called, and has Nora for it", async ({ request }) => {
  const html = await (await request.get("/")).text();
  expect(JSON.parse(html.match(/<script type="application\/ld\+json">(.+)<\/script>/)![1])).toMatchObject({ "@type": "WebSite", name: "FiveStudy Kids", url: "https://kids.fivestudy.com/" });
  expect(html).toContain('<meta name="robots" content="max-image-preview:large" />');
  // Only the first page speaks for the site.
  expect(await (await request.get("/b-and-d/")).text()).not.toContain("ld+json");
  for (const icon of ["/favicon.ico", "/favicon-96.png"]) expect((await request.get(icon)).headers()["content-type"], icon).toContain("image/");
});

test("offline after one visit to the landing page: /play opens, a child is set up, and the first puzzle plays", async ({ page, context }, info) => {
  const errors = watchErrors(page);
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Play" }).first()).toBeVisible();
  await workerReady(page);

  await context.setOffline(true);
  await page.goto("/play");
  await expect(page.getByRole("heading", { name: "Who's playing?" })).toBeVisible();
  await page.getByLabel("Child's first name").fill("Rumi");
  await start(page);
  await expect(page.getByRole("heading", { name: "Hi Rumi!" })).toBeVisible();
  await page.getByRole("button", { name: "Play" }).click();
  await answerCounting(page);
  await snap(page, info, "61-offline-play");
  // The page's own font must have come from the cache, not fallen back to a system font.
  const font = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.status === "loaded").map((f) => `${f.family} ${f.weight}`);
  });
  info.annotations.push({ type: "fonts-offline", description: font.join(", ") });
  expect(font.length, "no web font loaded offline").toBeGreaterThan(0);
  expect(errors.filter((e) => !e.includes("ERR_INTERNET_DISCONNECTED")), "errors offline").toEqual([]);
});

test("a slow connection: /play opens from its saved copy instead of the browser's error page", async ({ page, context }) => {
  await page.goto("/");
  await workerReady(page);
  // The host answers /play only after the worker has stopped waiting for it.
  await context.route("**/play", async (route) => {
    await new Promise((done) => setTimeout(done, 9000));
    await route.continue().catch(() => {});
  });
  await page.goto("/play");
  await expect(page.getByRole("heading", { name: "Who's playing?" })).toBeVisible({ timeout: 7000 });
});

test("offline: reloading /play in the middle of a session keeps the child and picks up where it was", async ({ page, context }) => {
  await page.goto("/play");
  await workerReady(page);
  await page.getByLabel("Child's first name").fill("Tove");
  await start(page);
  await page.getByRole("button", { name: "Play" }).click();
  await answerCounting(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Hi Tove!" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Keep playing" })).toBeVisible();
  await page.getByRole("button", { name: "Keep playing" }).click();
  await expect(page.locator("main[data-turn]")).toHaveAttribute("data-turn", "1");
});

test("offline: /parent opens after one visit and shows the child from this device", async ({ page, context }) => {
  await page.goto("/play");
  await page.getByLabel("Child's first name").fill("Esme");
  await start(page);
  await page.goto("/parent");
  await expect(page.getByRole("heading", { name: "Esme", level: 1 })).toBeVisible();
  await workerReady(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Esme", level: 1 })).toBeVisible();
});

test("offline, a page never visited: /privacy says something useful instead of the browser's error page", async ({ page, context }, info) => {
  await page.goto("/play");
  await workerReady(page);
  await context.setOffline(true);
  const res = await page.goto("/privacy").catch((e) => e as Error);
  const text = res instanceof Error ? `navigation failed: ${res.message.split("\n")[0]}` : (await page.locator("body").innerText()).slice(0, 200);
  info.annotations.push({ type: "privacy-offline", description: text });
  await snap(page, info, "62-offline-unvisited");
  expect(res instanceof Error, `the browser's own offline error page: ${text}`).toBe(false);
});
