// "How did you know? Tell me!": a grown-up turns it on, a real child's voice goes in at the microphone, and the buddy
// answers what they said.
//
// Needs two folders that aren't in the repo (docs/TALK.md): EAR_DIR, the speech model, and TALK_CLIPS, recordings from
// the JIBO Kids Corpus as .wav. Without them these are skipped. Chrome plays the recording into its pretend microphone.
// Playwright's WebKit has none, so there the page gets a stream with the recording in it instead.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium, webkit, type BrowserContext, type Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { answer, audit, fakeSpeech, freshStart, said, SHOTS, watchErrors } from "./helpers";

const CLIPS = process.env.TALK_CLIPS ?? "";
test.skip(!process.env.EAR_DIR || !CLIPS, "needs EAR_DIR and TALK_CLIPS");

const today = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / 86_400_000);
const known = { recent: Array.from({ length: 4 }, () => ({ day: today - 9, ok: true, finding: "knew-it" })), level: 3, step: 2, due: today + 20 };
const MATH = ["count", "subitize", "compare", "one-more", "one-less", "add-see", "count-20", "add-cover", "take-see", "bonds-5", "take-cover", "bonds-10", "make-ten", "doubles"];
/** A child who knows this many rungs of the math ladder and never misses, so the first puzzle is three rungs on. */
const knows = (rungs: number) => ({
  child: { name: "Mina", buddy: "mochi" }, nights: [], notes: [],
  progress: Object.fromEntries(MATH.slice(0, rungs).map((skill) => [skill, known])),
});

let running: { context: BrowserContext; dir: string } | undefined;
test.afterEach(async () => {
  await running?.context.close();
  if (running) fs.rmSync(running.dir, { recursive: true, force: true });
  running = undefined;
});

/** Chrome starts the recording the moment the microphone opens. A child takes a moment to start, so this adds a second of quiet. */
function withQuiet(clip: string, dir: string) {
  const wav = fs.readFileSync(path.join(CLIPS, clip));
  const data = wav.indexOf("data") + 8;
  const quiet = Buffer.alloc(wav.readUInt32LE(28));
  const longer = Buffer.concat([wav.subarray(0, data), quiet, wav.subarray(data)]);
  longer.writeUInt32LE(longer.length - 8, 4);
  longer.writeUInt32LE(longer.length - data, data - 4);
  const file = path.join(dir, clip);
  fs.writeFileSync(file, longer);
  return file;
}

async function sitDown(account: { attach: (c: any) => Promise<void> }, info: { project: { use: any } }, clip: string, talk = true, rungs = 5) {
  const { viewport, deviceScaleFactor, hasTouch, baseURL, browserName, userAgent, isMobile } = info.project.use;
  const safari = browserName === "webkit";
  // A browser with a folder of its own. WebKit without one forgets what a page saved as soon as the page changes, the
  // way a private window does, and the speech model is downloaded on one page and used on another.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "talk-"));
  const device = { viewport, deviceScaleFactor, hasTouch, baseURL, userAgent, isMobile };
  const context = safari ? await webkit.launchPersistentContext(dir, device) : await chromium.launchPersistentContext(dir, {
    ...device,
    ...(process.env.REPLIT_PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.REPLIT_PLAYWRIGHT_CHROMIUM_EXECUTABLE } : { channel: "chrome" }),
    args: ["--mute-audio", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${withQuiet(clip, dir)}%noloop`],
  });
  running = { context, dir };
  await account.attach(context);
  const page = await context.newPage();
  await fakeSpeech(page, { msPerLine: 600 });
  await freshStart(page, knows(rungs));
  await page.addInitScript((recording) => {
    // What the model made of it, for the report.
    const heard: string[] = [];
    (window as any).__heard = heard;
    window.Worker = class extends Worker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener("message", (e) => {
          if (e.data?.said !== undefined) heard.push(e.data.said);
          if (e.data?.ready !== undefined) (window as any).__earReady = e.data.ready;
        });
      }
    };
    // Every microphone the page opens, to check it is closed again.
    const mics: MediaStream[] = [];
    (window as any).__mics = mics;
    let open = MediaDevices.prototype.getUserMedia;
    if (recording) {
      // Safari refuses the microphone while the page's sound is set to "playback", so this does too.
      const session = { type: "auto" };
      Object.defineProperty(navigator, "audioSession", { value: session, configurable: true });
      open = async () => {
        if (session.type === "playback") throw new DOMException("AudioSession category is not compatible with audio capture.", "InvalidStateError");
        const context = new AudioContext();
        const buffer = await context.decodeAudioData(Uint8Array.from(atob(recording), (c) => c.charCodeAt(0)).buffer);
        const out = context.createMediaStreamDestination();
        const source = new AudioBufferSourceNode(context, { buffer });
        source.connect(out);
        await context.resume();
        source.start(context.currentTime + 0.3);
        return out.stream;
      };
    }
    MediaDevices.prototype.getUserMedia = async function (what) {
      const stream = await open.call(this, what);
      mics.push(stream);
      return stream;
    };
  }, safari ? fs.readFileSync(path.join(CLIPS, clip)).toString("base64") : "");
  const errors = watchErrors(page);
  page.on("console", (m) => m.type() === "warning" && console.log("   warning:", m.text().slice(0, 300)));
  if (talk) await turnOn(page);
  await page.goto("/play");
  await page.getByRole("button", { name: "Play" }).click();
  await expect(page.locator("main[data-turn]")).toBeVisible();
  if (talk) await expect.poll(() => page.evaluate(async () => (await import(/* @vite-ignore */ "/src/session/hear.ts" as string)).earReady()), { timeout: 60_000 }).toBe(true);
  return { page, context, errors };
}

const row = (page: Page) => page.getByRole("button", { name: /^Talking to the buddy/ });

/** What a grown-up does on the parent page. */
async function turnOn(page: Page) {
  await page.goto("/parent");
  await row(page).click();
  await expect(page.getByRole("button", { name: "Turn on" })).toBeDisabled();
  await page.getByRole("checkbox", { name: "I'm their parent or guardian, and I agree" }).check();
  await page.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByRole("button", { name: "Turn off" })).toBeVisible({ timeout: 60_000 });
}
const saved = (page: Page) => page.evaluate(async () => (await caches.has("dotbit-ear-v1")) && (await (await caches.open("dotbit-ear-v1")).keys()).length);

const now = (page: Page) =>
  page.evaluate(() => {
    const m = document.querySelector<HTMLElement>("main[data-turn]");
    return m && { turn: Number(m.dataset.turn), phase: m.dataset.phase ?? "", item: JSON.parse(m.dataset.item ?? "null") };
  });
const micsOn = (page: Page) => page.evaluate(() => ((window as any).__mics as MediaStream[]).filter((s) => s.getTracks().some((t) => t.readyState === "live")).length);

/** Answers right until the buddy asks how they knew. */
async function untilAsked(page: Page) {
  for (let i = 0; i < 400; i++) {
    const s = await now(page);
    if (s?.phase === "tell") return s;
    if (s && (s.phase === "ask" || s.phase === "show")) {
      await page.waitForTimeout(300);
      await answer(page, s.item, true).catch(() => {});
    }
    await page.waitForTimeout(60);
  }
  throw new Error("The buddy never asked");
}

for (const [clip, reply, note] of [
  ["counted.wav", "Careful counting!", /^Said they counted to work out \d+ [+−] \d+\.$/],
  ["twos.wav", "You used groups! That's quicker than one by one.", /^Said they made groups to work out /],
] as const) {
  test(`${clip}: heard, answered, and in the note, with the internet off`, async ({ account }, info) => {
    const { page, context, errors } = await sitDown(account, info, clip);
    // Let the page finish loading, then cut the line before the child says anything.
    await page.waitForTimeout(500);
    const requests: string[] = [];
    // WebKit also lists blob: addresses, which are the page's own memory.
    context.on("request", (r) => !r.url().startsWith("blob:") && requests.push(r.url()));
    await context.setOffline(true);

    const before = await page.locator(".board").boundingBox();
    const asked = await untilAsked(page);
    const mic = page.getByRole("button", { name: "I'm done talking" });
    await expect(mic).toBeVisible();
    expect(await micsOn(page)).toBe(1);
    const dir = path.join(SHOTS, info.project.name);
    fs.mkdirSync(dir, { recursive: true });
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(dir, `talk-${clip}.png`) });
    expect(await audit(page, { allowScrollY: false })).toEqual([]);

    const t0 = Date.now();
    const bubble = page.locator("main [aria-live=polite]");
    await expect(bubble).toHaveText(reply, { timeout: 25_000 });
    console.log("   heard:", await page.evaluate(() => (window as any).__heard.at(-1)), ((Date.now() - t0) / 1000).toFixed(1), "s");
    // The microphone is off before the buddy says a word.
    expect(await micsOn(page)).toBe(0);
    await page.screenshot({ path: path.join(dir, `talk-${clip}-reply.png`) });
    await expect.poll(async () => (await now(page))?.turn).toBe(asked.turn + 1);
    expect(requests, "requests while the child talked").toEqual([]);
    if (before) expect((await page.locator(".board").boundingBox())!.y).toBeCloseTo(before.y, 0);

    // Once a night, and only the idea is kept.
    const kept = await page.evaluate(() => localStorage.getItem("dotbit:ten-minutes:tonight:v1"));
    const told = JSON.parse(kept!).log.filter((e: any) => e.told);
    expect(told).toHaveLength(1);
    expect(Object.keys(told[0].told).sort()).toEqual(["idea", "sum"]);
    const line = await page.evaluate(async (t) => (await import(/* @vite-ignore */ "/src/session/talk.ts" as string)).toldText(t.idea, t.sum), told[0].told).catch(() => null);
    if (line) expect(line).toMatch(note);
    expect(errors).toEqual([]);
  });
}

for (const [skill, rungs] of [["one-more", 1], ["count-20", 4], ["bonds-5", 7], ["missing-part", 14]] as const) {
  test(`${skill} is a sum too: asked, and it fits`, async ({ account }, info) => {
    const { page, errors } = await sitDown(account, info, "silence.wav", true, rungs);
    const asked = await untilAsked(page);
    expect(asked.item.skill).toBe(skill);
    await expect(page.getByRole("button", { name: "I'm done talking" })).toBeVisible();
    await page.waitForTimeout(900);
    const dir = path.join(SHOTS, info.project.name);
    fs.mkdirSync(dir, { recursive: true });
    await page.screenshot({ path: path.join(dir, `talk-${skill}.png`) });
    expect(await audit(page, { allowScrollY: false })).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test("a child who says nothing isn't waited for, or told off", async ({ account }, info) => {
  const { page } = await sitDown(account, info, "silence.wav");
  const asked = await untilAsked(page);
  await expect(page.locator("main [aria-live=polite]")).toHaveText("That's okay. Let's keep going.", { timeout: 15_000 });
  expect(await micsOn(page)).toBe(0);
  await expect.poll(async () => (await now(page))?.turn).toBe(asked.turn + 1);
});

test("Skip goes straight on, and stopping turns the microphone off", async ({ account }, info) => {
  const { page } = await sitDown(account, info, "counted.wav");
  const asked = await untilAsked(page);
  await expect(page.getByRole("button", { name: "I'm done talking" })).toBeVisible();
  await page.getByRole("button", { name: "Skip" }).click();
  await expect.poll(async () => (await now(page))?.turn).toBe(asked.turn + 1);
  expect(await micsOn(page)).toBe(0);
  expect(await said(page)).not.toContain("Careful counting!");
});

test("off unless it was turned on: no model, no microphone, no question", async ({ account }, info) => {
  const { page, context } = await sitDown(account, info, "counted.wav", false);
  const ear: string[] = [];
  context.on("request", (r) => r.url().includes("/ear/") && ear.push(r.url()));
  for (let i = 0; i < 120; i++) {
    const s = await now(page);
    if (!s || s.turn >= 3) break;
    expect(s.phase).not.toBe("tell");
    if (s.phase === "ask" || s.phase === "show") {
      await page.waitForTimeout(300);
      await answer(page, s.item, true).catch(() => {});
    }
    await page.waitForTimeout(80);
  }
  expect(ear).toEqual([]);
  expect(await page.evaluate(() => (window as any).__mics.length)).toBe(0);
});

test("turning it on asks for a yes and the microphone, and turning it off takes everything away", async ({ account }, info) => {
  const { page, context } = await sitDown(account, info, "silence.wav", false);
  await page.goto("/parent");
  await expect(row(page)).toContainText("Off");
  await turnOn(page);
  expect(await audit(page)).toEqual([]);
  // Asked for and let go at once.
  expect(await page.evaluate(() => (window as any).__mics.length)).toBe(1);
  expect(await micsOn(page)).toBe(0);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem("dotbit:talk")))!)).toMatchObject({ v: 1 });
  expect(await saved(page)).toBe(10);
  await page.goBack();
  await expect(row(page)).toContainText("On, for this device");

  // The browser threw the download away to make room: it isn't on any more, and doesn't say it is.
  await page.evaluate(() => caches.delete("dotbit-ear-v1"));
  await page.reload();
  await expect(row(page)).toContainText("Off");
  await turnOn(page);
  await page.goBack();

  // A yes to older words than the ones on the screen now doesn't count.
  await page.evaluate(() => localStorage.setItem("dotbit:talk", JSON.stringify({ v: 0 })));
  await page.reload();
  await expect(row(page)).toContainText("Off");
  // It is all still there, so nothing is downloaded again.
  const again: string[] = [];
  context.on("request", (r) => r.url().includes("/ear/") && !r.url().endsWith("files.json") && again.push(r.url()));
  await turnOn(page);
  expect(again).toEqual([]);

  await page.getByRole("button", { name: "Turn off" }).click();
  await expect(page.getByRole("button", { name: "Turn on" })).toBeDisabled();
  expect(await saved(page)).toBe(false);
  expect(await page.evaluate(() => localStorage.getItem("dotbit:talk"))).toBeNull();
});

test("a download that breaks off says so, and goes on from there", async ({ account }, info) => {
  const { page, context } = await sitDown(account, info, "silence.wav", false);
  const asked: string[] = [];
  let broken = true;
  await context.route("**/ear/1/**", (route) => {
    const file = new URL(route.request().url()).pathname.split("/").at(-1)!;
    asked.push(file);
    // Two pieces of the biggest file are in by now.
    return broken && file.endsWith(".onnx.2") ? route.abort() : route.continue();
  });
  await page.goto("/parent");
  await row(page).click();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByRole("alert")).toContainText("The download stopped");
  expect(await page.evaluate(() => localStorage.getItem("dotbit:talk"))).toBeNull();

  broken = false;
  asked.length = 0;
  await page.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByRole("button", { name: "Turn off" })).toBeVisible({ timeout: 60_000 });
  const decoder = "decoder_model_merged_quantized.onnx";
  expect(asked).toEqual(["files.json", `${decoder}.2`, `${decoder}.3`, `${decoder}.4`, "ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"]);
  expect(await saved(page)).toBe(10);
});

test("a blocked microphone says so, and nothing is downloaded or turned on", async ({ account }, info) => {
  const { page, context } = await sitDown(account, info, "silence.wav", false);
  const ear: string[] = [];
  context.on("request", (r) => r.url().includes("/ear/") && ear.push(r.url()));
  await page.goto("/parent");
  await page.evaluate(() => {
    MediaDevices.prototype.getUserMedia = () => Promise.reject(new DOMException("no", "NotAllowedError"));
  });
  await row(page).click();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByRole("alert")).toContainText("Your browser is blocking the microphone");
  expect(ear).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem("dotbit:talk"))).toBeNull();
});

test.describe("production build", () => {
  test.skip(process.env.E2E_SOURCE === "live" || !!process.env.E2E_NO_PROD, "needs the production build");

  test("the model arrives in one piece from a host that sends at most 32 MB at a time, and it starts", async ({ account }, info) => {
    const use = { ...info.project.use, baseURL: "http://localhost:5185" };
    const { page, errors } = await sitDown(account, { project: { use } }, "silence.wav", false);
    await turnOn(page);
    expect(await saved(page)).toBe(10);
    const model = JSON.parse(fs.readFileSync(path.join(process.env.EAR_DIR!, "model.json"), "utf8"));
    const hashes = await page.evaluate(async (names) => {
      const cache = await caches.open("dotbit-ear-v1");
      const hash = async (name: string) => {
        const file = await cache.match(`/ear/1/whisper-base.en/${name}`);
        const sum = await crypto.subtle.digest("SHA-256", await file!.arrayBuffer());
        return [name, [...new Uint8Array(sum)].map((b) => b.toString(16).padStart(2, "0")).join("")];
      };
      return Object.fromEntries(await Promise.all(names.map(hash)));
    }, Object.keys(model.files));
    expect(hashes).toEqual(model.files);

    await page.goto("/play");
    await page.getByRole("button", { name: /^(Play|Keep playing)$/ }).click();
    await expect.poll(() => page.evaluate(() => (window as any).__earReady), { timeout: 60_000 }).toBe(true);
    expect(errors).toEqual([]);
  });
});
