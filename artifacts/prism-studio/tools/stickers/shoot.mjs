// Saves the stickers into .out/ (which git leaves alone), in what each app takes. Every one of them loops.
//   node tools/stickers/shoot.mjs [names]
//   webp/  WhatsApp: 512 by 512, at most 500 KB. A tray icon of 96 by 96 too
//   webm/  Telegram: 512 by 512, VP9, at most 3 seconds and 256 KB
//   gif/   GIPHY, and everything it is in: Instagram and TikTok stories, Slack, Discord
//   png/   the first picture of each
// It needs Chrome, the packages of e2e, and ffmpeg (or FFMPEG=/path/to/it).
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer as createNet } from "node:net";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = fileURLToPath(new URL("../../", import.meta.url));
const out = fileURLToPath(new URL(".out/", import.meta.url));
const { chromium } = createRequire(new URL("../../../../e2e/package.json", import.meta.url))("@playwright/test");
/** A GIF counts in hundredths of a second, so 25 a second comes out even everywhere. */
const FPS = 25;
/** Tried one after the other, until the file is small enough. */
const KINDS = {
  webp: { most: 500, tries: [[25, 75], [25, 50], [50 / 3, 70], [50 / 3, 45], [12.5, 65], [12.5, 40]].map(([fps, q]) => ["-vf", `fps=${fps}`, "-c:v", "libwebp_anim", "-loop", "0", "-quality", String(q), "-compression_level", "6"]) },
  webm: { most: 256, tries: [30, 36, 42, 48].map((q) => ["-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", String(q), "-auto-alt-ref", "0", "-an"]) },
  gif: { most: 8000, tries: [["-vf", "scale=480:-1:flags=lanczos,split[a][b];[a]palettegen=reserve_transparent=1:max_colors=255[p];[b][p]paletteuse=alpha_threshold=128:dither=bayer:bayer_scale=4", "-loop", "0"]] },
};
for (const kind of [...Object.keys(KINDS), "png"]) mkdirSync(`${out}${kind}`, { recursive: true });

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
await page.goto(`http://127.0.0.1:${server.config.server.port}/tools/stickers/stickers.html`);
await page.waitForFunction(() => window.stickers, null, { timeout: 90_000 });
const all = await page.evaluate(() => window.stickers.names);
const asked = process.argv.slice(2);
const bytes = (url) => Buffer.from(url.slice(url.indexOf(",") + 1), "base64");

for (const { name, seconds } of all.filter(({ name }) => !asked.length || asked.includes(name))) {
  const count = Math.round(seconds * FPS);
  const frames = [];
  for (let n = 0; n < count; n++) frames.push(bytes(await page.evaluate(([name, p]) => window.stickers.frame(name, p), [name, n / count])));
  writeFileSync(`${out}png/${name}.png`, frames[0]);
  const sizes = [];
  for (const [kind, { most, tries }] of Object.entries(KINDS)) {
    const file = `${out}${kind}/${name}.${kind}`;
    let size = Infinity;
    for (const options of tries) {
      const encode = spawn(process.env.FFMPEG ?? "ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-c:v", "png", "-framerate", String(FPS), "-i", "-", ...options, file], { stdio: ["pipe", "inherit", "inherit"] });
      for (const frame of frames) if (!encode.stdin.write(frame)) await once(encode.stdin, "drain");
      encode.stdin.end();
      const [code] = await once(encode, "close");
      if (code) throw new Error(`${file}: ffmpeg ended with ${code}`);
      size = Math.ceil(statSync(file).size / 1000);
      if (size <= most) break;
    }
    if (size > most) throw new Error(`${file} is ${size} KB, and the most is ${most}`);
    sizes.push(`${kind} ${size} KB`);
  }
  console.log(`${name}: ${count} frames, ${sizes.join(", ")}`);
}
writeFileSync(`${out}webp/tray.png`, bytes(await page.evaluate(() => window.stickers.frame("asleep", 0, 96))));
await browser.close();
await server.close();
