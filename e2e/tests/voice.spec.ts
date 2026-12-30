// The recorded buddy voice (public/voice/, c4a18fb). Clips are off in automated browsers unless
// localStorage "dotbit:voice" = "clips". This spec turns them on and watches Web Audio itself: which clip file each
// AudioBufferSourceNode plays, when it starts and stops, and when the device voice speaks.
import type { Page } from "@playwright/test";
import { backToReady, byeHold, fakeSpeech, freshStart, playButton, playSession, setUp, stopSession, watchErrors } from "./helpers";
import { expect, test } from "./fixtures";

interface ClipEvent {
  file: string;
  start: number;
  /** When it stopped: its natural end, or when stop() cut it. */
  end: number;
  cut: boolean;
  bubble: string;
}

/** Records every clip played: file name (via the fetched bytes), start, end, and the bubble text at the time. */
async function watchClips(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("dotbit:voice", "clips");
    const clipLog: ClipEvent[] = [];
    (window as unknown as { __clips: ClipEvent[] }).__clips = clipLog;
    const urlOfBytes = new WeakMap<ArrayBuffer, string>();
    const fileOfBuffer = new WeakMap<AudioBuffer, string>();
    const ab = Response.prototype.arrayBuffer;
    Response.prototype.arrayBuffer = async function () {
      const bytes = await ab.call(this);
      if (this.url.includes("/voice/")) urlOfBytes.set(bytes, this.url.split("/voice/")[1]);
      return bytes;
    };
    const decode = BaseAudioContext.prototype.decodeAudioData;
    BaseAudioContext.prototype.decodeAudioData = function (bytes: ArrayBuffer, ok?: DecodeSuccessCallback | null, fail?: DecodeErrorCallback | null) {
      const file = urlOfBytes.get(bytes) ?? "?";
      const wrap = (b: AudioBuffer) => {
        fileOfBuffer.set(b, file);
        ok?.(b);
      };
      const p = decode.call(this, bytes, wrap, fail ?? undefined) as Promise<AudioBuffer> | undefined;
      return (p?.then((b) => (fileOfBuffer.set(b, file), b)) ?? p) as Promise<AudioBuffer>;
    };
    const start = AudioBufferSourceNode.prototype.start;
    const stop = AudioBufferSourceNode.prototype.stop;
    const open = new WeakMap<AudioBufferSourceNode, ClipEvent>();
    AudioBufferSourceNode.prototype.start = function (...args: Parameters<AudioBufferSourceNode["start"]>) {
      const b = this.buffer;
      const file = b ? fileOfBuffer.get(b) : undefined;
      if (file) {
        const ev: ClipEvent = {
          file, start: performance.now(), end: performance.now() + b!.duration * 1000, cut: false,
          bubble: "",
        };
        // A clip already loaded starts in the same task as the line change, a frame before React redraws the
        // bubble; read the words a moment later, as a child would see them.
        setTimeout(() => (ev.bubble = document.querySelector("main[data-turn] [aria-live=polite]")?.textContent ?? ""), 120);
        clipLog.push(ev);
        open.set(this, ev);
        this.addEventListener("ended", () => (ev.end = Math.min(ev.end, performance.now())));
      }
      return start.apply(this, args);
    };
    AudioBufferSourceNode.prototype.stop = function (...args: Parameters<AudioBufferSourceNode["stop"]>) {
      const ev = open.get(this);
      if (ev && performance.now() < ev.end) {
        ev.end = performance.now();
        ev.cut = true;
      }
      return stop.apply(this, args);
    };
  });
}

const clipsOf = (page: Page) => page.evaluate(() => (window as unknown as { __clips: ClipEvent[] }).__clips);
const speechOf = (page: Page) => page.evaluate(() => (window as unknown as { __speech: { text: string; start: number; end: number }[] }).__speech);
/** The list of clips the page loaded. */
const clipList = (page: Page) => page.evaluate(async () => {
  const list = performance.getEntriesByType("resource").find((r) => /\/clips[^/]*\.json$/.test(r.name))!;
  return (await (await fetch(list.name)).json()).clips as Record<string, string>;
});

/** No two clips at once, and no clip while the device voice speaks (allowing a 30 ms hand-over). */
function overlaps(clips: ClipEvent[], speech: { text: string; start: number; end: number }[]) {
  const found: string[] = [];
  const sorted = [...clips].sort((a, b) => a.start - b.start);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].start < sorted[i - 1].end - 30) found.push(`clip ${sorted[i].file} started while ${sorted[i - 1].file} was still playing`);
  }
  for (const s of speech) {
    if (!s.text.trim()) continue; // the silent unlock utterance
    for (const c of clips) {
      const end = s.end || s.start + 40;
      if (c.start < end - 30 && s.start < c.end - 30) found.push(`device voice "${s.text}" overlapped clip ${c.file}`);
    }
  }
  return found;
}

test.beforeEach(async ({ page }) => {
  await fakeSpeech(page);
});

/** A fresh device with clips on: freshStart clears localStorage, so the clip switch has to come after it. */
async function freshWithClips(page: Page) {
  await freshStart(page);
  await watchClips(page);
}

test("a night with recorded clips: they load, play one after another, never over the device voice, and fit the words on screen", async ({ page }, info) => {
  test.setTimeout(300_000);
  const errors = watchErrors(page);
  const failedClips: string[] = [];
  page.on("response", (r) => {
    if (r.url().includes("/voice/") && r.status() >= 400) failedClips.push(`${r.status()} ${r.url()}`);
  });
  await freshWithClips(page);
  await setUp(page, "Mira");
  await playButton(page).click();
  await playSession(page, () => "right");
  await expect(byeHold(page)).toBeVisible();
  await page.waitForTimeout(1500);

  const clips = await clipsOf(page);
  const speech = await speechOf(page);
  const byFile = Object.fromEntries(Object.entries(await clipList(page)).map(([k, f]) => [f, k]));
  expect(failedClips, "clip files that failed to load").toEqual([]);
  expect(clips.length, "no clip ever played").toBeGreaterThan(20);
  expect(clips.filter((c) => !byFile[c.file]), "played a file that isn't in the list").toEqual([]);
  expect(overlaps(clips, speech), "overlapping voices").toEqual([]);

  // When the whole bubble line has its own clip, that is the clip that should be playing.
  const wrong: string[] = [];
  let checked = 0;
  for (const c of clips) {
    const key = byFile[c.file];
    const text = key.slice(key.indexOf("|") + 1);
    if (c.bubble && c.bubble === text) checked++;
    else if (c.bubble && Object.prototype.hasOwnProperty.call(await Promise.resolve(byFile), c.file) && key.startsWith("normal|") && c.bubble.length < 60 && !c.bubble.includes(text)) {
      wrong.push(`bubble "${c.bubble}" but clip "${text}"`);
    }
  }
  const spokenByDevice = speech.filter((s) => s.text.trim()).map((s) => s.text);
  info.annotations.push({ type: "voice", description: `${clips.length} clips, ${checked} matched their bubble exactly; device voice spoke ${spokenByDevice.length}: ${[...new Set(spokenByDevice)].slice(0, 12).join(" | ")}` });
  expect(wrong, "a clip that doesn't match the words on screen").toEqual([]);
  // Lines with the child's name go to the device voice; most others should be clips.
  expect(clips.length, "most lines should come from clips").toBeGreaterThan(spokenByDevice.length);
  expect(errors).toEqual([]);
});

test("sound off with clips: the playing clip stops at once and no clip or device line follows", async ({ page }) => {
  await freshWithClips(page);
  await setUp(page, "Noa");
  await playButton(page).click();
  await expect.poll(async () => (await clipsOf(page)).length, { timeout: 15_000, message: "no clip started" }).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Turn sound off" }).click();
  const at = await page.evaluate(() => performance.now());
  const before = await clipsOf(page);
  const playingThen = before.filter((c) => c.start <= at && c.end > at + 50);
  expect(playingThen, "a clip kept playing after sound off").toEqual([]);
  const speechBefore = (await speechOf(page)).filter((s) => s.text.trim()).length;
  await playSession(page, () => "right", { stopAtTurn: 4 });
  expect((await clipsOf(page)).filter((c) => c.start > at), "clips played with the sound off").toEqual([]);
  expect((await speechOf(page)).filter((s) => s.text.trim()).length, "the device voice spoke with the sound off").toBe(speechBefore);
  // Sound back on: clips again.
  await page.getByRole("button", { name: "Turn sound on" }).click();
  const on = await page.evaluate(() => performance.now());
  await playSession(page, () => "right", { stopAtTurn: 6 });
  expect((await clipsOf(page)).filter((c) => c.start > on).length, "no clips after sound came back on").toBeGreaterThan(0);
});

test("stopping with clips: nothing keeps playing after a grown-up stops", async ({ page }) => {
  await freshWithClips(page);
  await setUp(page, "Ilo");
  await playButton(page).click();
  await playSession(page, () => "right", { stopAtTurn: 2 });
  await stopSession(page);
  await page.waitForTimeout(600);
  const at = await page.evaluate(() => performance.now());
  await page.waitForTimeout(2500);
  const clips = await clipsOf(page);
  const late = clips.filter((c) => c.start > at || c.end > at + 50);
  // The bye screen says goodbye (with the child's name, so the device voice). Nothing from the puzzle may carry on.
  expect(late.filter((c) => !/bye|tomorrow/i.test(c.bubble)), "a puzzle clip kept playing after stopping").toEqual([]);
  await backToReady(page);
});

test.describe("offline, production build", () => {
  test.skip(process.env.E2E_SOURCE === "live" || !!process.env.E2E_NO_PROD, "needs the production build");
  test.use({ baseURL: "http://localhost:5185" });

  test("after one night online, clips play offline", async ({ page, context }, info) => {
    test.setTimeout(180_000);
    await watchClips(page);
    await page.goto("/play");
    await page.waitForFunction(() => !!navigator.serviceWorker?.controller, null, { timeout: 15_000 });
    await page.getByLabel("Child's first name").fill("Oskar");
    await page.getByRole("button", { name: "Start" }).click();
    await page.getByRole("button", { name: "Play" }).click();
    // The production build has no data-item, so answer the first counting puzzle by touch, then stop.
    const main = page.locator("main[data-turn]");
    await expect(main.locator("[data-thing]").first()).toBeVisible();
    await expect.poll(async () => (await clipsOf(page)).length, { timeout: 15_000, message: "no clip online" }).toBeGreaterThan(0);
    const online = await clipsOf(page);
    await page.waitForTimeout(3000);

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Hi Oskar!" })).toBeVisible();
    await page.getByRole("button", { name: /^(Play|Keep playing|Play again)$/ }).click();
    await expect.poll(async () => (await clipsOf(page)).length, { timeout: 15_000, message: "no clip played offline" }).toBeGreaterThan(0);
    const offline = await clipsOf(page);
    info.annotations.push({ type: "offline-clips", description: `online: ${online.map((c) => c.file).join(",")} / offline: ${offline.map((c) => c.file).join(",")}` });
    // The same opening line offline as online, from the cache.
    expect(offline[0].file).toBe(online[0].file);
  });
});
