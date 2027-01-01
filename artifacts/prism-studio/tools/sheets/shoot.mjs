// Draws the pages of /b-and-d and saves them in public/sheets: a picture of each, and all of them as a PDF for Letter and A4.
//   node tools/sheets/shoot.mjs
// It needs Chrome and the packages of e2e.
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer as createNet } from "node:net";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { B_AND_D, PDF } from "../../src/landing/sheets.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const { chromium } = createRequire(new URL("../../../../e2e/package.json", import.meta.url))("@playwright/test");
mkdirSync(`${root}public/sheets`, { recursive: true });
const save = (name, data) => {
  writeFileSync(`${root}public/sheets/${name}`, data);
  console.log(name, `${Math.round(data.length / 1024)} KB`);
};
const bytes = (url) => Buffer.from(url.slice(url.indexOf(",") + 1), "base64");

/** A port nobody has. */
const free = () => new Promise((done) => {
  const probe = createNet().listen(0, "127.0.0.1", () => {
    const { port } = probe.address();
    probe.close(() => done(port));
  });
});
process.chdir(root);
const server = await createServer({ root, server: { port: await free(), strictPort: true, host: "127.0.0.1", hmr: false }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("page error:", e.message));
await page.goto(`http://127.0.0.1:${server.config.server.port}/tools/sheets/sheets.html`);
await page.waitForFunction(() => window.sheets, null, { timeout: 90_000 });
const draw = (name, scale) => page.evaluate(([name, scale]) => window.sheets.draw(name, scale, "image/jpeg", 0.82), [name, scale]);

const big = [];
for (const { file } of B_AND_D) {
  save(`${file}.jpg`, bytes(await draw(file, 0.8)));
  big.push(await draw(file, 1));
}
save("bed-hands.jpg", bytes(await page.evaluate(() => window.sheets.hands())));

// The address at the bottom of each page is a link.
const paper = await browser.newPage();
await paper.setContent(`<!doctype html><html lang="en"><title>b and d worksheets</title><style>
  @page { size: letter; margin: 0; }
  body { margin: 0; }
  div { position: relative; width: 200mm; height: 264mm; margin: 7.7mm auto 0; break-after: page; }
  div:last-child { break-after: auto; }
  img { display: block; width: 100%; height: 100%; }
  a { position: absolute; left: 7.2mm; bottom: 7mm; width: 62mm; height: 10mm; }
</style>${big.map((src, i) => `<div><img src="${src}" alt="${B_AND_D[i].alt}"><a href="https://kids.fivestudy.com/b-and-d/" aria-label="kids.fivestudy.com"></a></div>`).join("")}</html>`, { waitUntil: "load" });
save(PDF, await paper.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true }));
await browser.close();
await server.close();
