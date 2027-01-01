import { expect, type Locator, type Page, type TestInfo } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

/** The first save format (one child). The app still reads it and moves it to the device save. */
export const SAVE_KEY = "dotbit:ten-minutes:v1";
/** Since 93d2793: every child on this device, and which one is playing. */
export const DEVICE_KEY = "dotbit:device:v2";
export const SHOTS = path.join(import.meta.dirname, "..", "shots");

/**
 * Headless Chrome has no voices, and a real voice would make each line take seconds.
 * This fake ends every line after a short delay and keeps a list of what the buddy said.
 */
export async function fakeSpeech(page: Page, { msPerLine = 40 }: { msPerLine?: number } = {}) {
  await page.addInitScript((ms) => {
    const said: string[] = [];
    (window as unknown as { __said: string[] }).__said = said;
    /** Every device-voice line with when it started and ended (performance.now()), for overlap checks. */
    const speech: { text: string; start: number; end: number }[] = [];
    (window as unknown as { __speech: typeof speech }).__speech = speech;
    const live: { u: SpeechSynthesisUtterance; at: (typeof speech)[number]; timer: ReturnType<typeof setTimeout> }[] = [];
    const synth = {
      speaking: false,
      pending: false,
      paused: false,
      onvoiceschanged: null,
      getVoices: () => [],
      cancel() {
        // Like a real voice: a cancelled line stops now and still reports its end.
        this.speaking = false;
        for (const l of live.splice(0)) {
          clearTimeout(l.timer);
          l.at.end = performance.now();
          l.u.onend?.(new Event("end") as SpeechSynthesisEvent);
        }
      },
      pause() {},
      resume() {},
      speak(u: SpeechSynthesisUtterance) {
        said.push(u.text);
        const at = { text: u.text, start: performance.now(), end: 0 };
        speech.push(at);
        this.speaking = true;
        setTimeout(() => u.onstart?.(new Event("start") as SpeechSynthesisEvent), 0);
        const entry = {
          u,
          at,
          timer: setTimeout(() => {
            live.splice(live.indexOf(entry), 1);
            this.speaking = live.length > 0;
            at.end = performance.now();
            u.onend?.(new Event("end") as SpeechSynthesisEvent);
          }, ms),
        };
        live.push(entry);
      },
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent: () => true,
    };
    Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
  }, msPerLine);
}

export async function said(page: Page): Promise<string[]> {
  return page.evaluate(() => [...((window as unknown as { __said?: string[] }).__said ?? [])]);
}

/** Keeps a list of Nora's own sounds as they start. Each has a length of its own (src/lib/throat.ts, src/lib/yawn.mp3), and a lamb's is hers, only faster. */
export async function listen(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const heard: string[] = [];
    (window as unknown as { __heard: string[] }).__heard = heard;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...when) {
      const long = this.buffer?.duration ?? 0;
      const name = Math.abs(long - 0.64) < 0.02 ? "bleat" : Math.abs(long - 1.04) < 0.02 ? "snore" : Math.abs(long - 2.07) < 0.1 ? "yawn" : null;
      if (name) heard.push(this.playbackRate.value > 1 ? "lamb" : name);
      return start.apply(this, when);
    };
  });
  return () => page.evaluate(() => [...((window as unknown as { __heard?: string[] }).__heard ?? [])]);
}

/** Collects console errors and uncaught exceptions for the whole test. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => {
    // "Failed to load resource" carries no URL; the response listener below records it with one.
    if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) errors.push(`console: ${m.text()}`);
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`);
  });
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  return errors;
}

export interface AuditIssue {
  kind: "small-target" | "page-overflow-x" | "page-overflow-y" | "clipped-text" | "offscreen";
  detail: string;
}

/** Layout checks a strict tester would do by eye: small touch targets, sideways scroll, cut-off text. */
export async function audit(
  page: Page,
  { allowScrollY = true, root = "body" }: { allowScrollY?: boolean; root?: string } = {}
): Promise<AuditIssue[]> {
  return page.evaluate(async ([allowY, rootSel]) => {
    const top = document.querySelector(rootSel as string) ?? document.body;
    // Let anything still sliding arrive.
    await Promise.allSettled(top.getAnimations({ subtree: true }).filter((a) => a instanceof CSSTransition).map((a) => a.finished));
    const issues: { kind: string; detail: string }[] = [];
    const doc = rootSel === "body" ? document.documentElement : (top as HTMLElement);
    if (doc.scrollWidth > doc.clientWidth + 1) {
      issues.push({ kind: "page-overflow-x", detail: `page is ${doc.scrollWidth}px wide in a ${doc.clientWidth}px window` });
    }
    if (!allowY && doc.scrollHeight > doc.clientHeight + 1) {
      issues.push({ kind: "page-overflow-y", detail: `page is ${doc.scrollHeight}px tall in a ${doc.clientHeight}px window` });
    }
    const label = (el: Element) =>
      (el.getAttribute("aria-label") || (el as HTMLElement).innerText || el.tagName).trim().replace(/\s+/g, " ").slice(0, 40);
    for (const el of top.querySelectorAll("button, a[href], input, [role=button]")) {
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (r.width === 0 || r.height === 0 || style.visibility === "hidden") continue;
      // The quick look's lid is out of sight on purpose while the dots are up.
      if (el.matches('[data-visible="true"] > .lid')) continue;
      if (r.width < 47.5 || r.height < 47.5) {
        issues.push({ kind: "small-target", detail: `"${label(el)}" is ${Math.round(r.width)}x${Math.round(r.height)}px` });
      }
      // On pages meant to scroll, something below the fold is not a problem; sideways is.
      const off = allowY ? r.right > innerWidth + 1 || r.left < -1 : r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1 || r.top < -1;
      if (off) {
        issues.push({ kind: "offscreen", detail: `"${label(el)}" sits at ${Math.round(r.left)},${Math.round(r.top)} to ${Math.round(r.right)},${Math.round(r.bottom)} in a ${innerWidth}x${innerHeight} window` });
      }
    }
    /** Its words go past its edge. (An animal may: it stands half behind the edge of its stripe.) */
    const cut = (el: HTMLElement) => {
      const box = el.getBoundingClientRect();
      const inside = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const part = document.createRange();
      for (let node = inside.nextNode(); node; node = inside.nextNode()) {
        if (!node.textContent?.trim()) continue;
        part.selectNodeContents(node);
        if ([...part.getClientRects()].some((r) => r.right > box.right + 2 || r.bottom > box.bottom + 2 || r.left < box.left - 2 || r.top < box.top - 2)) return true;
      }
      return false;
    };
    for (const el of top.querySelectorAll("h1, h2, p, span, button, label, a")) {
      const h = el as HTMLElement;
      const style = getComputedStyle(h);
      // Screen-reader-only text is clipped to 1x1 on purpose.
      if (!h.innerText?.trim() || style.overflow === "visible" || (h.clientWidth <= 1 && h.clientHeight <= 1)) continue;
      if ((h.scrollWidth > h.clientWidth + 2 || h.scrollHeight > h.clientHeight + 2) && cut(h)) {
        issues.push({ kind: "clipped-text", detail: `"${label(h)}" needs ${h.scrollWidth}x${h.scrollHeight}, has ${h.clientWidth}x${h.clientHeight}` });
      }
    }
    // Text keeps a margin from the sides of the window.
    const words = document.createTreeWalker(top, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node = words.nextNode(); node; node = words.nextNode()) {
      const el = node.parentElement;
      if (!el || !node.textContent?.trim() || el.closest(".sr-only, script, style") || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      range.selectNodeContents(node);
      const near = [...range.getClientRects()].find((r) => r.width > 1 && (r.left < 11 || r.right > document.documentElement.clientWidth - 11));
      if (near) issues.push({ kind: "edge-text", detail: `"${node.textContent.trim().slice(0, 40)}" runs from ${Math.round(near.left)} to ${Math.round(near.right)} in a ${innerWidth}px window` });
    }
    return issues;
  }, [allowScrollY, root] as const) as Promise<AuditIssue[]>;
}

/** Saves a screenshot under e2e/shots/<project>/ and an audit next to it. */
export async function snap(page: Page, info: TestInfo, name: string, opts?: { allowScrollY?: boolean; root?: string }) {
  const dir = path.join(SHOTS, info.project.name);
  fs.mkdirSync(dir, { recursive: true });
  // Screenshots only on request (E2E_SHOTS=1): the disk on this Mac is tight. The audit always runs.
  if (process.env.E2E_SHOTS) await page.screenshot({ path: path.join(dir, `${name}.png`) });
  const issues = await audit(page, opts);
  const log = path.join(dir, "audit.jsonl");
  for (const i of issues) fs.appendFileSync(log, JSON.stringify({ test: info.title, screen: name, ...i }) + "\n");
  return issues;
}

export async function freshStart(page: Page, save?: unknown) {
  await page.addInitScript(
    ([key, value]) => {
      if (sessionStorage.getItem("__seeded")) return;
      sessionStorage.setItem("__seeded", "1");
      localStorage.clear();
      if (value !== null) localStorage.setItem(key as string, value as string);
    },
    [SAVE_KEY, save === undefined ? null : typeof save === "string" ? save : JSON.stringify(save)]
  );
}

/** The active child as the device save holds them: { name, buddy, progress, nights, notes, ... }. */
export async function readActive(page: Page): Promise<any> {
  return page.evaluate((k) => {
    const raw = localStorage.getItem(k);
    if (!raw) return null;
    const d = JSON.parse(raw);
    return d.children.find((c: { id: string }) => c.id === d.activeId) ?? null;
  }, DEVICE_KEY);
}

/** Where a thing is once it has stopped moving: a popup grows for a moment, and a finger would land beside the button. */
export async function whenStill(target: Locator) {
  await expect(target).toBeVisible();
  let before = await target.boundingBox();
  for (;;) {
    await target.page().waitForTimeout(80);
    const now = await target.boundingBox();
    if (before && now && before.x === now.x && before.y === now.y && before.width === now.width) return now;
    before = now;
  }
}

/** Press and hold with a mouse (or Enter for keyboard users), long enough for the grown-ups' gate. */
export async function hold(page: Page, name: RegExp | string, ms = 1700) {
  const box = await whenStill(page.getByRole("button", { name }));
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
}

/** Presses something that never holds still. A click() waits until it does. */
export async function pressMoving(what: Locator) {
  const box = (await what.boundingBox())!;
  await what.page().mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

export const playButton = (page: Page) => page.getByRole("button", { name: /^(Play|Keep playing)$/ });
export const byeHold = (page: Page) => page.getByRole("button", { name: /Grown-ups: press and hold/ });

/** The X button asks first; a grown-up holds to stop. */
export async function stopSession(page: Page) {
  await page.getByRole("button", { name: "Stop playing" }).click();
  await expect(page.getByRole("dialog", { name: "Stop for tonight?" })).toBeVisible();
  await hold(page, /Grown-ups: hold to stop/);
}

/** From the bye screen (if that's where stopping or finishing left us) through the note, back to where Nora is asleep. */
export async function backToReady(page: Page) {
  await page.waitForTimeout(300);
  if (await byeHold(page).isVisible().catch(() => false)) {
    await hold(page, /Grown-ups: press and hold/);
    await page.getByRole("button", { name: "Done" }).click();
  }
  await expect(page.getByRole("heading", { name: /^(Hi|Good night,) .+!$/ })).toBeVisible();
}

/** Opens the grown-ups' corner on the ready or pick screen. */
export async function openGrownUps(page: Page) {
  await hold(page, /^Grown-ups\. Press and hold\.$/);
  await expect(page.getByRole("navigation", { name: "For grown-ups" })).toBeVisible();
}

/** After tonight's puzzles a child can't start again. A grown-up can. */
export async function playAgain(page: Page) {
  await openGrownUps(page);
  await page.getByRole("button", { name: "Play again tonight" }).click();
}

/** Ends the set-up of a child, with nothing for Nora to look for (src/components/LookFor.tsx). */
export async function start(page: Page) {
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("button", { name: "None of these" }).click();
}

export async function setUp(page: Page, name = "Maya", buddy?: RegExp) {
  await page.goto("/play");
  await expect(page.getByRole("heading", { name: "Who's playing?" })).toBeVisible();
  await page.getByLabel("Child's first name").fill(name);
  if (buddy) await page.getByRole("button", { name: buddy }).click();
  await start(page);
  await expect(page.getByRole("heading", { name: `Hi ${name}!` })).toBeVisible();
}

// ---------------------------------------------------------------------------
// Playing a session
// ---------------------------------------------------------------------------

export type Item = Record<string, any> & { kind: string; skill: string };

export interface TurnRecord {
  turn: number;
  kind: string;
  skill: string;
  plan: Plan;
  phases: string[];
}

/** right: answer right first time. wrong-once: miss, then right after the hint. wrong-twice: miss twice, watch, then right. */
export type Plan = "right" | "wrong-once" | "wrong-twice";

const sessionMain = (page: Page) => page.locator("main[data-turn]");

async function state(page: Page) {
  // page.evaluate, not a locator: a locator waits for <main data-turn> to exist, and when the session ends
  // between two looks it never will again (the loop would hang instead of seeing the bye screen).
  return page
    .evaluate(() => {
      const m = document.querySelector("main[data-turn]");
      if (!m) return null;
      return { turn: Number(m.getAttribute("data-turn")), phase: m.getAttribute("data-phase") ?? "", item: JSON.parse(m.getAttribute("data-item") ?? "null") };
    })
    .catch(() => null);
}

/**
 * Traces one letter stroke-by-stroke with the mouse, in pen order (right) or starting from the wrong end (wrong).
 * `backwards`: the wrong try slides the whole first stroke the wrong way instead of dabbing its end (round letters
 * end where they start, so a dab there is not a wrong start).
 */
async function write(page: Page, item: Item, right: boolean, root: Locator, backwards = false) {
  const strokes: { x: number; y: number }[][] = await root.locator("svg[data-write]").evaluate((svg: SVGSVGElement, paths: string[]) => {
    const ctm = svg.getScreenCTM()!;
    return paths.map((d) => {
      const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
      p.setAttribute("d", d);
      const len = p.getTotalLength();
      const n = Math.max(1, Math.round(len / 3));
      return Array.from({ length: n + 1 }, (_, i) => {
        const pt = p.getPointAtLength((len * i) / n);
        const q = new DOMPoint(pt.x, pt.y).matrixTransform(ctm);
        return { x: q.x, y: q.y };
      });
    });
  }, item.form.strokes as string[]);
  if (!right && backwards) {
    const stroke = [...strokes[0]].reverse();
    await page.mouse.move(stroke[0].x, stroke[0].y);
    await page.mouse.down();
    for (const p of stroke.slice(1)) await page.mouse.move(p.x, p.y);
    await page.mouse.up();
    return;
  }
  if (!right) {
    // Put the pen down at the END of the first stroke and lift it: a "starts low" miss.
    const last = strokes[0].at(-1)!;
    await page.mouse.move(last.x, last.y);
    await page.mouse.down();
    await page.mouse.up();
    return;
  }
  for (const stroke of strokes) {
    await page.mouse.move(stroke[0].x, stroke[0].y);
    await page.mouse.down();
    for (const p of stroke.slice(1)) await page.mouse.move(p.x, p.y);
    await page.mouse.up();
  }
}

/** The engine's own answer key, loaded from the dev server inside the page, so new item kinds need no driver change. */
async function answerOf(page: Page, item: Item): Promise<string | number | null> {
  return page.evaluate(async (it) => {
    const w = window as unknown as { __engine?: { answerOf?: (i: unknown) => string | number | null } };
    w.__engine ??= await import(/* @vite-ignore */ "/src/session/engine.ts");
    if (!w.__engine.answerOf) throw new Error("engine.answerOf is missing");
    return w.__engine.answerOf(it);
  }, item);
}

export async function answer(page: Page, item: Item, right: boolean, root: Locator = sessionMain(page)) {
  const m = root;
  switch (item.kind) {
    case "sounds": {
      const n = item.word.sounds.length;
      const lit = right ? n : n === 1 ? 2 : 1;
      const dots = m.locator("[data-dot]");
      // Clear anything lit, then light the right number.
      for (let i = 0; i < (await dots.count()); i++) {
        if ((await dots.nth(i).getAttribute("aria-pressed")) === "true") await dots.nth(i).click({ timeout: 3000 });
      }
      for (let i = 0; i < lit; i++) await dots.nth(i).click({ timeout: 3000 });
      await m.locator("[data-done]").click({ timeout: 3000 });
      return;
    }
    case "write":
      await write(page, item, right, m);
      return;
    // Grade 1-2 writing
    case "capital":
      await write(page, item, right, m, true);
      return;
    case "sound-letter": {
      // Pick the letter (unless the buddy already showed it and the board is on the writing step), then write it.
      const pick = m.locator("[data-answer]:not([disabled])");
      if (await pick.count()) {
        if (!right) {
          await m.locator(`[data-answer]:not([data-answer="${item.form.letter}"]):not([disabled])`).first().click({ timeout: 3000 });
          return;
        }
        await m.locator(`[data-answer="${item.form.letter}"]`).click({ timeout: 3000 });
      }
      await m.locator("svg[data-write]").waitFor({ timeout: 3000 });
      await write(page, item, right, m, true);
      return;
    }
    case "spell": {
      if (item.lookMs) await m.locator('[data-look="covered"]').waitFor({ timeout: 15_000 });
      // Clear what's there: filled boxes, or letters on the line.
      for (const box of await m.locator("[data-box]:not([disabled])").all()) await box.click({ timeout: 3000 });
      const back = m.locator('[aria-label="Take the last letter out"]:not([disabled])');
      while (await back.count()) await back.click({ timeout: 3000 });
      const chunks: string[] = item.boxes ? item.word.graphemes : item.word.text.split("");
      let attempt = chunks;
      if (!right) {
        if (item.boxes) {
          // A wrong tile in the first box.
          const tiles: string[] = await m.locator("[data-tile]").evaluateAll((els) => els.map((e) => e.getAttribute("data-tile")!));
          attempt = [tiles.find((t) => t !== chunks[0])!, ...chunks.slice(1)];
        } else {
          attempt = chunks.slice(0, -1); // the last letter left off
        }
      }
      for (const c of attempt) await m.locator(`[data-tile="${c}"]:not([disabled])`).click({ timeout: 3000 });
      if (!item.boxes) await m.locator("[data-done]:not([disabled])").click({ timeout: 3000 });
      return;
    }
    case "build-sentence": {
      for (const placed of await m.locator('[aria-label$="tap to take it back"]:not([disabled])').all()) await placed.click({ timeout: 3000 });
      const words: string[] = [...item.words];
      // Wrong: the first two words swapped.
      if (!right) [words[0], words[1]] = [words[1], words[0]];
      for (const w of words) await m.locator(`[data-tile="${w}"]:not([disabled])`).first().click({ timeout: 3000 });
      return;
    }
    // Grade 1-2 math screens that are built, not picked
    case "place": {
      if (!item.build) break;
      const tens = Math.floor(item.n / 10);
      const ones = (item.n % 10) + (right ? 0 : 1);
      for (let i = 0; i < tens; i++) await m.locator('[data-add="ten"]').click({ timeout: 3000 });
      for (let i = 0; i < ones; i++) await m.locator('[data-add="one"]').click({ timeout: 3000 });
      await m.locator('[data-done]:not([disabled])').click({ timeout: 3000 });
      return;
    }
    case "clock": {
      if (!item.set) break;
      // The knob starts at 12:00 and turns half an hour a tap. Wrong: one hour too far.
      const steps = ((item.hour % 12) * 60 + (item.half ? 30 : 0)) / 30 + (right ? 0 : 2);
      for (let i = 0; i < steps; i++) await m.locator('[data-turn="forward"]').click({ timeout: 3000 });
      await m.locator('[data-done]:not([disabled])').click({ timeout: 3000 });
      return;
    }
  }
  const key = await answerOf(page, item);
  if (key === null || key === undefined) throw new Error(`No answer key for item ${JSON.stringify(item)}`);
  if (right && (item.kind === "count" || item.kind === "add")) {
    // Count every thing on screen first (covered ones are under the cup), like a careful child.
    const things = m.locator("[data-thing]");
    for (let i = 0; i < (await things.count()); i++) await things.nth(i).click({ timeout: 3000 });
  }
  if (right) {
    await m.locator(`[data-answer="${String(key)}"]:not([disabled])`).first().click({ timeout: 3000 });
    return;
  }
  // Of the wrong answers, the letter turned round, if it is there.
  const turned = m.locator(`[data-answer="${{ b: "d", d: "b" }[String(key)] ?? "-"}"]:not([disabled])`);
  if (item.kind === "letter" && (await turned.count())) {
    await turned.click({ timeout: 3000 });
    return;
  }
  const others = m.locator(`[data-answer]:not([data-answer="${String(key)}"]):not([disabled])`);
  if ((await others.count()) === 0) throw new Error(`No wrong answer to pick for ${JSON.stringify(item)}`);
  await others.first().click({ timeout: 3000 });
}

const ANSWERABLE = new Set(["ask", "retry", "show", "final"]);

/**
 * Plays whole turns until the bye screen. planFor decides how each turn is answered.
 * A turn that stays in the same phase for too long is reported as stuck.
 */
export async function playSession(
  page: Page,
  planFor: (turn: number, item: Item) => Plan,
  { onTurn, maxTurns = 40, stopAtTurn }: { onTurn?: (turn: number, item: Item) => Promise<void>; maxTurns?: number; stopAtTurn?: number } = {}
): Promise<TurnRecord[]> {
  const records: TurnRecord[] = [];
  let current: TurnRecord | null = null;
  let misses = 0;
  let lastKey = "";
  let sameSince = Date.now();
  while (true) {
    if (await byeHold(page).isVisible().catch(() => false)) return records;
    const s = await state(page);
    if (!s || !s.item) {
      await page.waitForTimeout(100);
      if (Date.now() - sameSince > 20_000) throw new Error("No session screen and no bye screen for 20s");
      continue;
    }
    const key = `${s.turn}:${s.phase}`;
    if (key !== lastKey) {
      lastKey = key;
      sameSince = Date.now();
    } else if (Date.now() - sameSince > 30_000) {
      throw new Error(`Stuck: turn ${s.turn} (${s.item.kind}) has been in phase "${s.phase}" for 30s`);
    }
    if (!current || current.turn !== s.turn) {
      if (stopAtTurn !== undefined && s.turn >= stopAtTurn) return records;
      if (records.length >= maxTurns) throw new Error(`More than ${maxTurns} turns`);
      current = { turn: s.turn, kind: s.item.kind, skill: s.item.skill, plan: planFor(s.turn, s.item), phases: [] };
      records.push(current);
      misses = 0;
      await onTurn?.(s.turn, s.item);
    }
    if (current.phases.at(-1) !== s.phase) current.phases.push(s.phase);
    if (!ANSWERABLE.has(s.phase)) {
      await page.waitForTimeout(80);
      continue;
    }
    // Give the new phase's reset (cleared dots, fresh board) a moment to land, as a child's hand would.
    if (Date.now() - sameSince < 250) {
      await page.waitForTimeout(250);
      continue;
    }
    const wantWrong = (current.plan === "wrong-once" && misses < 1) || (current.plan === "wrong-twice" && misses < 2);
    // "show" means: show me how you got it. Answer it right, by touching, whatever the plan.
    const right = s.phase === "show" ? true : !wantWrong;
    try {
      await answer(page, s.item, right);
    } catch (e) {
      // A control that went away or got disabled under us: read the screen again. A real stall trips "Stuck" above.
      if (!String(e).includes("Timeout") && !String(e).includes("detached")) throw e;
      continue;
    }
    if (!right) misses++;
    // Let the phase move on before reading it again.
    await page
      .waitForFunction(
        (k) => {
          const m = document.querySelector("main[data-turn]");
          return !m || `${m.getAttribute("data-turn")}:${m.getAttribute("data-phase")}` !== k;
        },
        key,
        { timeout: 15_000 }
      )
      .catch(() => {
        // Some answers stay in the same phase (a second miss in "final" gives another hint). The loop re-reads.
      });
  }
}
