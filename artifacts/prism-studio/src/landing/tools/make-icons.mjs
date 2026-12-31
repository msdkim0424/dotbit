// Saves the app icons, the pictures people see when they share a link, and the animals as they stand at the top of a page
// before its scripts are there, into public/. They are drawn by the app's own code: ../og/icon.ts, ../og/first.ts, ../og/og.html for
// the landing page, and for every other page its own top, laid out by ../og/share.css.
// Run: node src/landing/tools/make-icons.mjs [first] [pages] (it needs Chrome, and the packages of e2e)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { HEADS } from "../../pages.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const { chromium } = createRequire(new URL("../../../../../e2e/package.json", import.meta.url))("@playwright/test");
const save = (name, data) => {
  writeFileSync(`${root}public/${name}`, data);
  console.log(name, data.length);
};
const bytes = (url) => Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
/** Only these pages, and no icons. */
const only = process.argv.slice(2);

process.chdir(root);
const server = await createServer({ root, server: { port: 5199, host: "127.0.0.1" }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ channel: "chrome" });
const look = readFileSync(new URL("../og/share.css", import.meta.url), "utf8");
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2, reducedMotion: "reduce" });

if (!only.length) {
  await page.goto("http://127.0.0.1:5199/src/landing/og/icon.html");
  await page.waitForSelector("[data-ready]");
  for (const [name, size, options] of [
    ["icon-192.png", 192, { round: 0.22 }],
    ["icon-512.png", 512, { round: 0.22 }],
    // Android cuts a circle out of this one, so her head is well inside it.
    ["icon-maskable-512.png", 512, { wide: 26 }],
    ["apple-touch-icon.png", 180, {}],
  ]) {
    save(name, bytes(await page.evaluate(([size, options]) => window.icon.png(size, options), [size, options])));
  }
  const svg = await page.evaluate(() => window.icon.svg());
  save("favicon.svg", svg);
  save("favicon-32.png", bytes(await page.evaluate(async (svg) => {
    const img = new Image();
    img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 32;
    canvas.getContext("2d").drawImage(img, 0, 0, 32, 32);
    return canvas.toDataURL("image/png");
  }, svg)));

  await page.goto("http://127.0.0.1:5199/src/landing/og/og.html");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForSelector("canvas");
  await page.waitForTimeout(600);
  save("opengraph.png", await page.screenshot());
}

if (!only.length || only.includes("first")) {
  mkdirSync(`${root}public/first`, { recursive: true });
  await page.goto("http://127.0.0.1:5199/src/landing/og/icon.html");
  await page.waitForSelector("[data-ready]");
  for (const who of await page.evaluate(async () => (await import("/src/landing/og/first.ts")).FIRST)) {
    save(`first/${who}.webp`, bytes(await page.evaluate(async (who) => {
      const { firstPicture } = await import("/src/landing/og/first.ts");
      return (await firstPicture(who)).toDataURL("image/webp", 0.5);
    }, who)));
  }
}

for (const [name, { picture, like }] of Object.entries(HEADS)) {
  // A page like another one has a picture that is made already.
  if (!picture || like || (only.length && !only.includes(name))) continue;
  await page.goto(`http://127.0.0.1:5199/${name}`);
  await page.waitForSelector("h1");
  await page.addStyleTag({ content: look });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);
  // The page to color is half done in its picture, and the page itself shows that sheet too.
  if (name === "color") {
    save("color-frog.jpg", bytes(await page.evaluate(async () => {
      const { drawHalfway } = await import("/src/landing/og/halfway.ts");
      const sheet = document.querySelector(".c-sheet");
      await drawHalfway(sheet, "frog", "adding");
      const small = document.createElement("canvas");
      small.width = sheet.width / 2;
      small.height = sheet.height / 2;
      const ctx = small.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(sheet, 0, 0, small.width, small.height);
      return small.toDataURL("image/jpeg", 0.8);
    })));
  }
  save(picture, await page.screenshot({ type: "jpeg", quality: 82 }));
}

await browser.close();
await server.close();
