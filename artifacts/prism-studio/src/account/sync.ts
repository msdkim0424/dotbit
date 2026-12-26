// Runs sync passes (account/syncCore.ts): one at a time, a few in a row at most, and never because
// of its own save. Screens listening to the device (onDeviceChange) hear the sync's save; anything
// they do in response must not start another pass, and here it can't.
import { accountServer, endSession } from "./server.ts";
import { saveDevice, signedInHere, type Device } from "../session/store.ts";
import { SyncRestart, syncOnce } from "./syncCore.ts";

export type SyncState = "idle" | "syncing" | "offline" | "error";
let state: SyncState = "idle";
const stateListeners = new Set<(s: SyncState) => void>();
const setState = (s: SyncState) => {
  if (s === state) return;
  state = s;
  for (const l of stateListeners) l(s);
};
export const syncState = () => state;
export function onSyncState(l: (s: SyncState) => void): () => void {
  stateListeners.add(l);
  return () => stateListeners.delete(l);
}

/** Passes in a row before giving up for now (a removal or a save during a pass asks for another). */
const MAX_PASSES = 4;

let running: Promise<void> | null = null;
let again = false;
/** True while the sync writes the device itself. */
let ownSave = false;
let lastDone = 0;
/** Failed passes in a row, and when the page coming back into view may try again. */
let failures = 0;
let retryAt = 0;
const RETRY_FIRST_MS = 5_000;
const RETRY_MAX_MS = 5 * 60_000;
let clock: () => number = Date.now;
/** Bumped by stop(), so a pass started before it can tell. */
let generation = 0;

const saveOwn = (d: Device) => {
  ownSave = true;
  try {
    saveDevice(d, { quiet: true });
  } finally {
    ownSave = false;
  }
};

/** Sync now. Resolves when this device and the account agree (or when there is nobody signed in). */
export function syncNow(): Promise<void> {
  if (running) {
    // A call made from inside our own save (a screen refreshing) is not new work.
    if (!ownSave) again = true;
    return running;
  }
  const gen = generation;
  running = (async () => {
    // Nothing runs before `running` is set: a save made by the pass tells screens, and one of them
    // asking for a sync must find this pass already running.
    await Promise.resolve();
    try {
      let passes = 0;
      do {
        again = false;
        if (gen !== generation) return;
        if (++passes > MAX_PASSES) {
          scheduleSync(10_000);
          break;
        }
        try {
          const result = await syncOnce(accountServer, { onStart: () => setState("syncing"), save: saveOwn });
          if (result.accountDeleted) {
            // The sign-in no longer exists: end it on this device too.
            await endSession();
            break;
          }
        } catch (err) {
          if (!(err instanceof SyncRestart)) throw err;
          again = true;
        }
      } while (again);
      lastDone = Date.now();
      failures = 0;
      retryAt = 0;
      setState("idle");
    } catch (err) {
      failures++;
      retryAt = clock() + Math.min(RETRY_FIRST_MS * 2 ** (failures - 1), RETRY_MAX_MS);
      setState(typeof navigator !== "undefined" && navigator.onLine === false ? "offline" : "error");
      throw err;
    } finally {
      running = null;
    }
  })();
  return running;
}

let timer: ReturnType<typeof setTimeout> | undefined;
/** A sync soon, after a burst of saves settles. Errors wait for the next save or sign-in. */
export function scheduleSync(delayMs = 1500): void {
  if (ownSave) return;
  clearTimeout(timer);
  timer = setTimeout(() => void syncNow().catch(() => {}), delayMs);
}

/** syncNow, but give up waiting after timeoutMs (the sync itself carries on). */
export async function syncWithin(timeoutMs: number): Promise<void> {
  await Promise.race([syncNow().catch(() => {}), new Promise((r) => setTimeout(r, timeoutMs))]);
}

/** When the last pass finished cleanly (0: never). */
export const lastSynced = () => lastDone;

/**
 * Cancels a scheduled sync and waits for a running one to finish (it stops at its next check if
 * something was removed). Used before a deletion, so the deletion is the last word.
 */
export async function settle(): Promise<void> {
  clearTimeout(timer);
  generation++;
  await running?.catch(() => {});
}

// ---------------------------------------------------------------------------
// Catching up by itself
// ---------------------------------------------------------------------------

interface Events {
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

/**
 * Sync when the browser comes back online, and when the page comes back into view after a sync
 * failed (no sooner than 5 s after the failure, then 10 s, 20 s... up to 5 min, so a flaky connection
 * can't keep it busy). Only while a parent is signed in on this device. Returns a function that stops it.
 */
export function installAutoSync(
  win: Events,
  doc: Events & { visibilityState: string },
  opts: { now?: () => number; signedIn?: () => boolean } = {},
): () => void {
  if (opts.now) clock = opts.now;
  const signedIn = opts.signedIn ?? signedInHere;
  const onOnline = () => {
    if (signedIn()) scheduleSync(0);
  };
  const onVisible = () => {
    if (doc.visibilityState !== "visible" || !signedIn()) return;
    if ((state === "error" || state === "offline") && !running && clock() >= retryAt) scheduleSync(0);
  };
  win.addEventListener("online", onOnline);
  doc.addEventListener("visibilitychange", onVisible);
  return () => {
    win.removeEventListener("online", onOnline);
    doc.removeEventListener("visibilitychange", onVisible);
  };
}

if (typeof window !== "undefined" && typeof document !== "undefined") installAutoSync(window, document);
