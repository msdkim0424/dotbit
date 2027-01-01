// Films the films, frame by frame, into .out/ (which git leaves alone).
//   node tools/film/shoot.mjs [names]                 an MP4 and a cover for each, 1080 by 1920, 60 frames a second
//   node tools/film/shoot.mjs --look 0.5 [names]      only a sheet of small pictures, one for every half second
//   node tools/film/shoot.mjs --look 0.1 --from 5 --to 7 sheep
// It needs Chrome, the packages of e2e, and ffmpeg (or FFMPEG=/path/to/it).
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer as createNet } from "node:net";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { jua } from "../jua.mjs";
import { mix, mixLoop, RATE } from "./sound.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const out = fileURLToPath(new URL(".out/", import.meta.url));
const { chromium } = createRequire(new URL("../../../../e2e/package.json", import.meta.url))("@playwright/test");
const ffmpeg = process.env.FFMPEG ?? "ffmpeg";
const FPS = 60;
const bytes = (url) => Buffer.from(url.slice(url.indexOf(",") + 1), "base64");

const args = process.argv.slice(2);
const option = (name) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? undefined : Number(args.splice(i, 2)[1]);
};
const [look, from, to, wide, columns] = ["look", "from", "to", "wide", "columns"].map(option);
mkdirSync(out, { recursive: true });
await jua(`${out}jua.woff2`, ...["year.ts", "bed.ts"].map((file) => new URL(file, import.meta.url)));

const { clips } = JSON.parse(readFileSync(`${root}src/session/clips.json`, "utf8"));
/** One of the app's recorded lines, or somebody's yawn, or a part of it, `rate` times as fast and as high. */
function voice({ name, line, rate = 1, cut }) {
  const clip = clips[line] ?? clips[`normal|${line}`];
  const file = name === "yawn" ? `tools/film/yawns/${line}.mp3` : clip && `public/voice/${clip}`;
  if (!file) throw new Error(`Nobody has recorded "${line}"`);
  const { stdout, stderr } = spawnSync(ffmpeg, ["-v", "error", "-i", `${root}${file}`, "-af", `${cut ? `atrim=${cut[0]}:${cut[1]},asetpts=PTS-STARTPTS,` : ""}aresample=48000,asetrate=${Math.round(RATE * rate)},aresample=${RATE}`, "-ac", "1", "-f", "f32le", "-"], { maxBuffer: 1e9 });
  if (!stdout.length) throw new Error(String(stderr));
  return new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.length));
}
function wav([left, right]) {
  const data = Buffer.alloc(44 + left.length * 4);
  data.write("RIFF", 0);
  data.writeUInt32LE(36 + left.length * 4, 4);
  data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16);
  [1, 2].forEach((n, i) => data.writeUInt16LE(n, 20 + i * 2));
  data.writeUInt32LE(RATE, 24);
  data.writeUInt32LE(RATE * 4, 28);
  [4, 16].forEach((n, i) => data.writeUInt16LE(n, 32 + i * 2));
  data.write("data", 36);
  data.writeUInt32LE(left.length * 4, 40);
  for (let i = 0; i < left.length; i++) {
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, left[i])) * 32767), 44 + i * 4);
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, right[i])) * 32767), 46 + i * 4);
  }
  return data;
}
/** As loud as the places it is for play everything: -14 LUFS, and never over the top. */
function level(file) {
  const goal = "I=-14:TP=-1.5:LRA=11";
  const { stderr } = spawnSync(ffmpeg, ["-hide_banner", "-i", file, "-af", `loudnorm=${goal}:print_format=json`, "-f", "null", "-"], { encoding: "utf8" });
  const m = JSON.parse(stderr.slice(stderr.lastIndexOf("{"), stderr.lastIndexOf("}") + 1));
  console.log(`  sound: ${m.input_i} LUFS, peak ${m.input_tp} dB, before levelling`);
  return `loudnorm=${goal}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=${RATE},aformat=channel_layouts=stereo`;
}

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
const browser = await chromium.launch({ channel: "chrome", args: ["--mute-audio"] });
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("page error:", e.message));
page.on("console", (m) => m.type() === "error" && console.log("page:", m.text()));
await page.goto(`http://127.0.0.1:${server.config.server.port}/tools/film/film.html`);
await page.waitForFunction(() => window.film);
const names = args.length ? args : await page.evaluate(() => window.film.names);

for (const name of names) {
  if (look) {
    const sheet = await page.evaluate((all) => window.film.sheet(...all.map((x) => x ?? undefined)), [name, look, from, to, wide, columns]);
    writeFileSync(`${out}${name}-sheet.jpg`, bytes(sheet));
    console.log(`${name}: ${out}${name}-sheet.jpg`);
    continue;
  }
  const { seconds, cover, music, loop } = await page.evaluate((name) => window.film.open(name), name);
  const frames = Math.round(seconds * FPS);
  const silent = `${out}${name}-silent.mp4`;
  const encode = spawn(ffmpeg, [
    "-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "-",
    "-vf", "scale=in_range=full:in_color_matrix=bt601:out_range=limited:out_color_matrix=bt709,format=yuv420p",
    "-c:v", "libx264", "-preset", "slow", "-crf", "15", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", silent,
  ], { stdio: ["pipe", "inherit", "inherit"] });
  for (let n = 0; n < frames; n++) {
    const picture = await page.evaluate((n) => {
      if (n) window.film.next(60);
      return window.film.picture();
    }, n);
    if (!encode.stdin.write(bytes(picture))) await once(encode.stdin, "drain");
    if (n === Math.round(cover * FPS)) writeFileSync(`${out}${name}.jpg`, bytes(picture));
  }
  encode.stdin.end();
  await once(encode, "close");

  const heard = await page.evaluate(() => window.film.heard());
  const sound = `${out}${name}.wav`;
  writeFileSync(sound, wav((loop ? mixLoop : mix)(seconds, heard.map((h) => (h.name === "say" || h.name === "yawn" ? { ...h, voice: voice(h) } : h)), music)));
  spawnSync(ffmpeg, ["-v", "error", "-y", "-i", silent, "-channel_layout", "stereo", "-i", sound, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", level(sound), "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", `${out}${name}.mp4`], { stdio: "inherit" });
  rmSync(silent);
  console.log(`${name}: ${out}${name}.mp4, ${seconds} seconds`);
}
await browser.close();
await server.close();
