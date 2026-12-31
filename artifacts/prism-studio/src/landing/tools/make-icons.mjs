// Saves the app icons and the picture people see when they share a link into public/. Both are drawn by the app's own
// code: ../og/icon.ts and ../og/og.html.
// Run: node src/landing/tools/make-icons.mjs (it needs Chrome, and the packages of e2e)
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const { chromium } = createRequire(new URL("../../../../../e2e/package.json", import.meta.url))("@playwright/test");
const save = (name, data) => {
  writeFileSync(`${root}public/${name}`, data);
  console.log(name, data.length);
};
const bytes = (url) => Buffer.from(url.slice(url.indexOf(",") + 1), "base64");

process.chdir(root);
const server = await createServer({ root, server: { port: 5199, host: "127.0.0.1" }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2, reducedMotion: "reduce" });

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

await browser.close();
await server.close();
