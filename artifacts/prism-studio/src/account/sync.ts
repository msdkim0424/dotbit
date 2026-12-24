// Copies the device's children to the signed-in parent's account and back.
// The device is always the source of truth for playing; this only ever adds what the other side has.
//
// One pass: send removals, pull the family, merge (account/merge.ts), push what the account lacks,
// then save the merged family on the device without waking another sync.
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { syncOnce } from "./syncCore.ts";

export type SyncState = "idle" | "syncing" | "offline" | "error";
let state: SyncState = "idle";
const stateListeners = new Set<(s: SyncState) => void>();
const setState = (s: SyncState) => {
  state = s;
  for (const l of stateListeners) l(s);
};
export const syncState = () => state;
export function onSyncState(l: (s: SyncState) => void): () => void {
  stateListeners.add(l);
  return () => stateListeners.delete(l);
}

let running: Promise<void> | null = null;
let again = false;

/** Sync now. Resolves when this device and the account agree (or when there is nobody signed in). */
export function syncNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        if (!isSupabaseConfigured) return;
        await syncOnce(supabase, () => setState("syncing"));
      } while (again);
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
  clearTimeout(timer);
  timer = setTimeout(() => void syncNow().catch(() => {}), delayMs);
}

/** syncNow, but give up waiting after timeoutMs (the sync itself carries on). */
export async function syncWithin(timeoutMs: number): Promise<void> {
  await Promise.race([syncNow().catch(() => {}), new Promise((r) => setTimeout(r, timeoutMs))]);
}

