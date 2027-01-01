// Saves the picture posts into .out/ (which git leaves alone): which-1.jpg, which-2.jpg and so on.
//   node tools/posts/shoot.mjs [names]     which, hank, viv, deb, jeff, bed, deb-ko, viv-ko, bed-ko: 1080 by 1350. pin-hank and so on: 1000 by 1500
// It needs Chrome and the packages of e2e.
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer as createNet } from "node:net";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { jua } from "../jua.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const out = fileURLToPath(new URL(".out/", import.meta.url));
const { chromium } = createRequire(new URL("../../../../e2e/package.json", import.meta.url))("@playwright/test");
mkdirSync(out, { recursive: true });

await jua(`${out}jua.woff2`, ...["korean.ts", "../film/bed.ts"].map((file) => new URL(file, import.meta.url)));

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
await page.goto(`http://127.0.0.1:${server.config.server.port}/tools/posts/posts.html`);
await page.waitForFunction(() => window.posts, null, { timeout: 90_000 });
const asked = process.argv.slice(2);
for (const { name, slides } of (await page.evaluate(() => window.posts.names)).filter(({ name }) => !asked.length || asked.includes(name))) {
  for (let i = 0; i < slides; i++) {
    const url = await page.evaluate(([name, i]) => window.posts.draw(name, i), [name, i]);
    writeFileSync(`${out}${slides > 1 ? `${name}-${i + 1}` : name}.jpg`, Buffer.from(url.slice(url.indexOf(",") + 1), "base64"));
  }
  console.log(`${name}: ${slides}`);
}
await browser.close();
await server.close();
