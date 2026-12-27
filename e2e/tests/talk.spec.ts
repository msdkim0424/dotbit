// "How did you know? Tell me!": a real child's voice goes in at the microphone, and the buddy answers what they said.
//
// Needs two folders that aren't in the repo (docs/TALK.md): EAR_DIR, the speech model, and TALK_CLIPS, recordings from
// the JIBO Kids Corpus as .wav. Without them these are skipped. Chrome plays the recording into its pretend microphone.
import fs from "node:fs";
import path from "node:path";
import { chromium, type Browser, type Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { answer, audit, fakeSpeech, freshStart, said, SHOTS, watchErrors } from "./helpers";

const CLIPS = process.env.TALK_CLIPS ?? "";
test.skip(!process.env.EAR_DIR || !CLIPS, "needs EAR_DIR and TALK_CLIPS");

const today = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / 86_400_000);
const known = { recent: Array.from({ length: 4 }, () => ({ day: today - 9, ok: true, finding: "knew-it" })), level: 3, step: 2, due: today + 20 };
/** Far enough along that the first puzzle is a sum. */
const ADDING = {
  child: { name: "Mina", buddy: "mochi" }, nights: [], notes: [],
  progress: { count: known, subitize: known, compare: known, "one-more": known, "one-less": known },
};

let browser: Browser;
test.afterEach(async () => browser?.close());

async function sitDown(account: { attach: (c: any) => Promise<void> }, info: { project: { use: any } }, clip: string, talk = true) {
  const { viewport, deviceScaleFactor, hasTouch, baseURL } = info.project.use;
  browser = await chromium.launch({
    executablePath: process.env.REPLIT_PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    args: ["--mute-audio", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${path.join(CLIPS, clip)}%noloop`],
  });
  const context = await browser.newContext({ viewport, deviceScaleFactor, hasTouch, baseURL });
  await account.attach(context);
  const page = await context.newPage();
  await fakeSpeech(page, { msPerLine: 600 });
  await freshStart(page, ADDING);
  await page.addInitScript((on) => {
    if (on) localStorage.setItem("dotbit:talk", "1");
    (window as any).__keepOffline = true;
    // What the model made of it, for the report.
    const heard: string[] = [];
    (window as any).__heard = heard;
    window.Worker = class extends Worker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener("message", (e) => e.data?.said !== undefined && heard.push(e.data.said));
      }
    };
    // Every microphone the page opens, to check it is closed again.
    const mics: MediaStream[] = [];
    (window as any).__mics = mics;
    const open = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (what) => {
      const stream = await open(what);
      mics.push(stream);
      return stream;
    };
  }, talk);
  const errors = watchErrors(page);
  page.on("console", (m) => m.type() === "warning" && console.log("   warning:", m.text().slice(0, 300)));
  await page.goto("/play");
  await page.getByRole("button", { name: "Play" }).click();
  await expect(page.locator("main[data-turn]")).toBeVisible();
  if (talk) await expect.poll(() => page.evaluate(async () => (await import(/* @vite-ignore */ "/src/session/hear.ts" as string)).earReady()), { timeout: 60_000 }).toBe(true);
  return { page, context, errors };
}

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
    context.on("request", (r) => requests.push(r.url()));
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
