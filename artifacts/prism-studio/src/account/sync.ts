// Runs sync passes (account/syncCore.ts): one at a time, a few in a row at most, and never because
// of its own save. Screens listening to the device (onDeviceChange) hear the sync's save; anything
// they do in response must not start another pass, and here it can't.
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { saveDevice, type Device } from "../session/store.ts";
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
  if (!isSupabaseConfigured) return Promise.resolve();
  const gen = generation;
  running = (async () => {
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
          const result = await syncOnce(supabase, { onStart: () => setState("syncing"), save: saveOwn });
          if (result.accountDeleted) {
            // The sign-in no longer exists: end it on this device too.
            await supabase.auth.signOut();
            break;
          }
        } catch (err) {
          if (!(err instanceof SyncRestart)) throw err;
          again = true;
        }
      } while (again);
      lastDone = Date.now();
      setState("idle");
    } catch (err) {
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
