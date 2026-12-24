// Parents' accounts, for the dashboard and the session. Offline first:
//   signed out: everything works on this device's save (session/store.ts);
//   signed in:  the same, plus a background sync to the parent's account (account/sync.ts).
// So callers never need two code paths.
import { useEffect, useState } from "react";
import type { SpeciesKey } from "../lib/supabase";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import type { Progress } from "../session/engine.ts";
import {
  emptyDevice, loadDevice, newId, removeChild, saveDevice, type SavedNote, type StoredChild,
} from "../session/store.ts";
import { scheduleSync, syncNow as runSync, syncWithin } from "./sync.ts";

export interface ChildProfile {
  id: string;
  name: string;
  buddy: SpeciesKey;
  birthYear?: number;
}

export type AccountStatus = "loading" | "signed-out" | "signed-in";

/** How long a read waits for fresh data from the account before answering from the device. */
const READ_WAIT_MS = 4000;

// ---------------------------------------------------------------------------
// Who is signed in
// ---------------------------------------------------------------------------

let current: { status: AccountStatus; email?: string } = isSupabaseConfigured ? { status: "loading" } : { status: "signed-out" };
const accountListeners = new Set<(s: typeof current) => void>();
const setAccount = (next: typeof current) => {
  current = next;
  for (const l of accountListeners) l(next);
};

if (isSupabaseConfigured) {
  supabase.auth.onAuthStateChange((event, session) => {
    setAccount(session ? { status: "signed-in", email: session.user.email ?? undefined } : { status: "signed-out" });
    // Signing in on this device, or opening a page already signed in: bring the family over.
    if (session && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) scheduleSync(0);
  });
}

const signedIn = () => current.status === "signed-in";

export function useAccount(): { status: AccountStatus; email?: string } {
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
  if (!isSupabaseConfigured) throw new Error("Sign-in isn't set up on this copy of Dotbit.");
  const clean = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw new Error("That email address doesn't look right.");
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  const { error } = await supabase.auth.signInWithOtp({
    email: clean,
    options: { emailRedirectTo: `${window.location.origin}${base}/parent`, shouldCreateUser: true },
  });
  if (error) throw error;
}

/** Sends anything not yet in the account, then signs out. The children stay on this device so they can keep playing. */
export async function signOut(): Promise<void> {
  if (!isSupabaseConfigured) return;
  await syncWithin(READ_WAIT_MS);
  await supabase.auth.signOut();
}

// ---------------------------------------------------------------------------
// Children
// ---------------------------------------------------------------------------

const profileOf = (c: StoredChild): ChildProfile => ({
  id: c.id,
  name: c.name,
  buddy: c.buddy,
  ...(c.birthYear !== undefined ? { birthYear: c.birthYear } : {}),
});

async function fresh(): Promise<void> {
  if (signedIn()) await syncWithin(READ_WAIT_MS);
}

export async function listChildren(): Promise<ChildProfile[]> {
  await fresh();
  return loadDevice().children.map(profileOf);
}

/** Adds a child (no id) or changes one. A new child becomes the one who plays next if nobody does yet. */
export async function saveChild(c: Omit<ChildProfile, "id"> & { id?: string }): Promise<ChildProfile> {
  const name = c.name.trim().slice(0, 40);
  if (!name) throw new Error("Please add a name.");
  const birthYear = c.birthYear !== undefined && Number.isInteger(c.birthYear) ? c.birthYear : undefined;
  const device = loadDevice();
  const now = new Date().toISOString();
  const existing = c.id ? device.children.find((x) => x.id === c.id) : undefined;

  let saved: StoredChild;
  if (existing) {
    saved = { ...existing, name, buddy: c.buddy, updatedAt: now };
    if (birthYear !== undefined) saved.birthYear = birthYear;
    else delete saved.birthYear;
    saveDevice({ ...device, children: device.children.map((x) => (x.id === existing.id ? saved : x)) });
  } else {
    saved = {
      id: c.id ?? newId(),
      name,
      buddy: c.buddy,
      ...(birthYear !== undefined ? { birthYear } : {}),
      progress: {},
      nights: [],
      notes: [],
      updatedAt: now,
    };
    saveDevice({ ...device, children: [...device.children, saved], activeId: device.activeId ?? saved.id });
  }
  return profileOf(saved);
}

/** Removes a child and everything kept about them, here and (when signed in) from the account. */
export async function deleteChild(id: string): Promise<void> {
  saveDevice(removeChild(loadDevice(), id));
  if (signedIn()) await runSync();
}

export async function loadChildData(id: string): Promise<{ progress: Progress; nights: number[]; notes: SavedNote[] }> {
  await fresh();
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

/** Wipes everything kept about this family: in the account (when signed in) and on this device. */
export async function deleteFamilyData(): Promise<void> {
  if (signedIn()) {
    const { error } = await supabase.rpc("delete_my_family_data");
    if (error) throw error;
  }
  saveDevice({ ...emptyDevice(), accountId: loadDevice().accountId }, { quiet: true });
}

export { setActiveChild, onDeviceChange, loadDevice } from "../session/store.ts";
export { onSyncState, syncState, type SyncState } from "./sync.ts";
