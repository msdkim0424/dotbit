// Parents' accounts, for the dashboard and the session. Offline first:
//   signed out: everything works on this device's save (session/store.ts);
//   signed in:  the same, plus a background sync to the parent's account (account/sync.ts).
// So callers never need two code paths.
//
// Reads take { sync: false } to answer from the device alone. A screen that re-reads because the
// device changed (onDeviceChange) must use it: the sync's own save is such a change.
import { useEffect, useState } from "react";
import type { SpeciesKey } from "../lib/types";
import { completeSignIn, currentAccount, endSession, onAccountChange, refreshAccount, requestSignInLink } from "./server.ts";
import type { Progress } from "../session/engine.ts";
import {
  addChildIn, deleteLocalAccount, deleteLocalChild, deleteLocalFamily, loadDevice, saveDevice, updateChildIn, type SavedNote, type StoredChild,
} from "../session/store.ts";
import { lastSynced, scheduleSync, settle, syncNow as runSync, syncWithin } from "./sync.ts";

export interface ChildProfile {
  id: string;
  name: string;
  buddy: SpeciesKey;
}

export type AccountStatus = "loading" | "signed-out" | "signed-in";
export interface ReadOptions {
  /** false: answer from this device only, never reach the account. Default: catch up first if it has been a while. */
  sync?: boolean;
}

/** How long a read waits for fresh data from the account before answering from the device. */
const READ_WAIT_MS = 4000;
/** A read doesn't sync again if the last sync finished this recently. */
const FRESH_MS = 30_000;

// ---------------------------------------------------------------------------
// Who is signed in
// ---------------------------------------------------------------------------

export interface AccountState {
  status: AccountStatus;
  email?: string;
  /** A sign-in link that didn't work (expired, already used), in words for the parent. */
  error?: string;
}

const fromDevice = (): AccountState => {
  const a = currentAccount();
  return a ? { status: "signed-in", email: a.email } : { status: "signed-out" };
};
let current: AccountState = fromDevice();
const accountListeners = new Set<(s: AccountState) => void>();
const setAccount = (next: AccountState) => {
  if (next.status === current.status && next.email === current.email && next.error === current.error) return;
  current = next;
  for (const l of accountListeners) l(next);
};

onAccountChange((a) => {
  setAccount(a ? { status: "signed-in", email: a.email } : { status: "signed-out" });
  // Signing in on this device: bring the family over.
  if (a) scheduleSync(0);
});

/** The token of a sign-in link this page was opened with (/parent#signin=...), taken out of the address. */
function takeSignInToken(): string | null {
  if (typeof window === "undefined" || !window.location) return null;
  const m = window.location.hash.match(/^#signin=([A-Za-z0-9_-]{20,200})$/);
  if (!m) return null;
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
  return m[1];
}

function signInFromLink(): boolean {
  const token = takeSignInToken();
  if (!token) return false;
  setAccount({ status: "loading" });
  completeSignIn(token).catch((err: unknown) => {
    setAccount({ ...fromDevice(), error: err instanceof Error ? err.message : "That sign-in link didn't work." });
  });
  return true;
}

if (typeof window !== "undefined") {
  // A link opened in a tab that is already on this page changes only the #part: no reload.
  window.addEventListener?.("hashchange", () => void signInFromLink());
  if (signInFromLink()) {
    // Signing in.
  } else if (current.status === "signed-in") {
    // Opening a page already signed in: check the sign-in still holds (offline, keep going), then catch up.
    void refreshAccount().then((a) => {
      if (a) scheduleSync(0);
    });
  }
}

const signedIn = () => current.status === "signed-in";

export function useAccount(): AccountState {
  const [state, setState] = useState(current);
  useEffect(() => {
    setState(current);
    accountListeners.add(setState);
    return () => void accountListeners.delete(setState);
  }, []);
  return state;
}

/** Emails a sign-in link that opens /parent. No password. */
export async function sendSignInLink(email: string): Promise<void> {
  const clean = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw new Error("That email address doesn't look right.");
  try {
    await requestSignInLink(clean);
  } catch (err) {
    if (err instanceof TypeError) throw new Error("Couldn't reach FiveStudy Kids. Check the internet connection and try again.");
    throw err;
  }
}

/**
 * Sends anything not yet in the account, then signs out. The children stay on this device so they
 * can keep playing, unless forgetDevice: then they are removed from this device too, but only once
 * everything is safely in the account (otherwise this throws and nothing is removed).
 */
export async function signOut(opts: { forgetDevice?: boolean } = {}): Promise<void> {
  if (opts.forgetDevice) {
    if (signedIn()) await runSync();
    await settle();
    deleteLocalFamily(false);
  } else {
    await syncWithin(READ_WAIT_MS);
  }
  await endSession();
}

// ---------------------------------------------------------------------------
// Children
// ---------------------------------------------------------------------------

const profileOf = (c: StoredChild): ChildProfile => ({ id: c.id, name: c.name, buddy: c.buddy });

async function fresh(opts: ReadOptions): Promise<void> {
  if (opts.sync === false || !signedIn()) return;
  if (opts.sync !== true && Date.now() - lastSynced() < FRESH_MS) return;
  await syncWithin(READ_WAIT_MS);
}

export async function listChildren(opts: ReadOptions = {}): Promise<ChildProfile[]> {
  await fresh(opts);
  return loadDevice().children.map(profileOf);
}

/** Adds a child (no id) or changes one. A new child becomes the one who plays next. */
export async function saveChild(c: Omit<ChildProfile, "id"> & { id?: string }): Promise<ChildProfile> {
  const name = c.name.trim().slice(0, 40);
  if (!name) throw new Error("Please add a name.");
  const device = loadDevice();
  if (c.id && device.children.some((x) => x.id === c.id)) {
    const next = updateChildIn(device, c.id, () => ({ name, buddy: c.buddy }))!;
    saveDevice(next);
    return profileOf(next.children.find((x) => x.id === c.id)!);
  }
  if (device.children.length >= 10) throw new Error("A family can have up to 10 children.");
  const next = addChildIn(device, { name, buddy: c.buddy }, c.id);
  saveDevice(next);
  return profileOf(next.children[next.children.length - 1]);
}

/**
 * Removes a child and everything kept about them: on this device at once (and any sync already
 * running gives way), and in the account when signed in. Throws if the account couldn't be reached;
 * the removal is then sent at the next sync.
 */
export async function deleteChild(id: string): Promise<void> {
  deleteLocalChild(id);
  await settle();
  if (signedIn()) await runSync();
}

export async function loadChildData(id: string, opts: ReadOptions = {}): Promise<{ progress: Progress; nights: number[]; notes: SavedNote[] }> {
  await fresh(opts);
  const c = loadDevice().children.find((x) => x.id === id);
  return c ? { progress: c.progress, nights: c.nights, notes: c.notes } : { progress: {}, nights: [], notes: [] };
}

/** Pushes this device's saves and pulls the account's. Does nothing when signed out. Throws if the account can't be reached. */
export async function syncNow(): Promise<void> {
  if (signedIn()) await runSync();
}

// ---------------------------------------------------------------------------
// Beyond the contract
// ---------------------------------------------------------------------------

/**
 * A deletion is done on this device and waiting for the account: it is sent at every sync until
 * it gets there. Nothing deleted comes back meanwhile.
 */
export class DeletionPending extends Error {
  readonly what: "family" | "account";
  constructor(what: "family" | "account", cause?: unknown) {
    super(
      what === "account"
        ? "Removed from this device. Your account will be deleted as soon as this device can reach it."
        : "Removed from this device. It will be deleted from your account as soon as this device can reach it.",
      { cause },
    );
    this.name = "DeletionPending";
    this.what = what;
  }
}

/** Deletions done on this device that haven't reached the account yet. */
export function pendingDeletions(): { family: boolean; account: boolean } {
  const d = loadDevice();
  return { family: d.wipePending, account: d.accountDeletePending };
}

/**
 * Wipes everything kept about this family: on this device at once, and in the account (when signed
 * in). If the account can't be reached, throws DeletionPending: the wipe is sent at the next sync.
 */
export async function deleteFamilyData(): Promise<void> {
  deleteLocalFamily(signedIn());
  await settle();
  if (!signedIn()) return;
  try {
    await runSync();
  } catch (err) {
    throw new DeletionPending("family", err);
  }
}

/**
 * Deletes the parent's account (their email and sign-in) and everything in it, and signs out.
 * Works like deleteFamilyData: the family goes from this device at once; if the account can't be
 * reached, throws DeletionPending and the deletion is sent at every sync until it gets there
 * (before anything is pulled, so the children never come back). Signs out once it is done.
 */
export async function deleteAccount(): Promise<void> {
  if (!signedIn()) throw new Error("Sign in first.");
  deleteLocalAccount();
  await settle();
  try {
    await runSync();
  } catch (err) {
    throw new DeletionPending("account", err);
  }
}

export { setActiveChild, onDeviceChange, loadDevice, parkedFamilies } from "../session/store.ts";
export { onSyncState, syncState, type SyncState } from "./sync.ts";
