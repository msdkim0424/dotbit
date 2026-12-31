// The app's line to its own API server (artifacts/api-server, served at /api on the same site).
//
// The sign-in itself is an HttpOnly cookie the page can't read. So the page also keeps who is signed
// in (id and email, nothing secret) under ACCOUNT_KEY: a device that is offline still knows a parent is
// signed in and keeps saving for the account, and syncs when it is back. The server has the last word:
// any 401 means signed out, and the copy is dropped.
import type { Progress } from "../session/engine.ts";
import type { Revs, SavedNote } from "../session/store.ts";

export const ACCOUNT_KEY = "dotbit:account:v1";

export interface Account {
  id: string;
  email: string;
}

export interface ServerError {
  code: string;
  message: string;
}
export type Result<T = null> = { data: T; error: null } | { data: null; error: ServerError };

export interface ChildRow { id: string; name: string; buddy: string; profile_rev: number | string }
export interface ProgressRow { child_id: string; progress: Progress; revs: Revs }
/** `bead` is the one the child picked for Nora's wool that night, if any (session/store.ts). */
export interface NightRow { child_id: string; day: number; bead?: number | null }
export interface NoteRow { child_id: string; day: number; ended_at: string; headline: string; points: SavedNote["points"] }
export interface Family { children: ChildRow[]; progress: ProgressRow[]; nights: NightRow[]; notes: NoteRow[] }

/** What a sync pass needs from the account. Tests hand syncOnce a fake one. Network failures throw. */
export interface AccountServer {
  /** Who this device is signed in as, from the local copy (no request). */
  account(): Account | null;
  pull(sinceDay: number, notes: number): Promise<Result<Family>>;
  upsertChildren(rows: Omit<ChildRow, "parent_id">[]): Promise<Result>;
  mergeProgress(childId: string, progress: Progress, revs: Revs): Promise<Result>;
  addNights(rows: NightRow[]): Promise<Result>;
  addNotes(rows: NoteRow[]): Promise<Result>;
  deleteChildren(ids: string[]): Promise<Result>;
  wipeFamily(): Promise<Result>;
  deleteAccount(): Promise<Result>;
}

// ---------------------------------------------------------------------------
// Who is signed in on this device
// ---------------------------------------------------------------------------

function readAccount(): Account | null {
  try {
    const v = JSON.parse(globalThis.localStorage?.getItem(ACCOUNT_KEY) ?? "null");
    return v && typeof v.id === "string" && typeof v.email === "string" ? { id: v.id, email: v.email } : null;
  } catch {
    return null;
  }
}

const listeners = new Set<(a: Account | null) => void>();

function setAccount(next: Account | null): void {
  const prev = readAccount();
  try {
    if (next) globalThis.localStorage?.setItem(ACCOUNT_KEY, JSON.stringify(next));
    else globalThis.localStorage?.removeItem(ACCOUNT_KEY);
  } catch {
    // Storage blocked: the account works for this page only.
  }
  memory = next;
  if (prev?.id === next?.id && prev?.email === next?.email) return;
  for (const l of listeners) l(next);
}
let memory: Account | null = readAccount();

export const currentAccount = (): Account | null => readAccount() ?? memory;

export function onAccountChange(l: (a: Account | null) => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------

const API = "/api";

async function call<T = null>(method: "GET" | "POST", path: string, body?: unknown): Promise<Result<T>> {
  const res = await fetch(`${API}${path}`, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: body === undefined ? {} : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // An empty or non-JSON answer (a proxy's error page, say).
  }
  if (res.ok) return { data: json as T, error: null };
  if (res.status === 401) setAccount(null);
  const error: ServerError = json?.error && typeof json.error.code === "string"
    ? { code: json.error.code, message: String(json.error.message ?? "") }
    : { code: String(res.status), message: `The server answered ${res.status}.` };
  return { data: null, error };
}

export const accountServer: AccountServer = {
  account: currentAccount,
  pull: (since, notes) => call<Family>("GET", `/family?since=${since}&notes=${notes}`),
  upsertChildren: (rows) => call("POST", "/family/children", { rows }),
  mergeProgress: (child_id, progress, revs) => call("POST", "/family/progress", { child_id, progress, revs }),
  addNights: (rows) => call("POST", "/family/nights", { rows }),
  addNotes: (rows) => call("POST", "/family/notes", { rows }),
  deleteChildren: (ids) => call("POST", "/family/children/delete", { ids }),
  wipeFamily: () => call("POST", "/family/wipe", {}),
  deleteAccount: async () => {
    const r = await call("POST", "/account/delete", {});
    if (!r.error) setAccount(null);
    return r;
  },
};

/** Asks the server who is signed in. Offline: keeps what this device knew. */
export async function refreshAccount(): Promise<Account | null> {
  try {
    const r = await call<Account>("GET", "/auth/me");
    if (r.data) setAccount({ id: r.data.id, email: r.data.email });
    else if (r.error?.code === "401") setAccount(null);
  } catch {
    // Offline.
  }
  return currentAccount();
}

/** Emails a sign-in link that opens /parent, with a code to type instead. Throws an Error with a message for the parent. */
export async function requestSignInLink(email: string): Promise<void> {
  const r = await call("POST", "/auth/link", { email });
  if (r.error) throw new Error(r.error.message || "Couldn't send the link. Please try again.");
}

/** Uses what came in the email: the link's token, or the address and the code typed. Throws an Error with a message for the parent. */
export async function completeSignIn(proof: { token: string } | { email: string; code: string }): Promise<Account> {
  const r = await call<Account>("POST", "/auth/verify", proof);
  if (r.error) throw new Error(r.error.message || "That didn't sign you in. Please ask for a new link.");
  const account = { id: r.data.id, email: r.data.email };
  setAccount(account);
  return account;
}

/** Ends the session on the server (if it can be reached) and on this device. */
export async function endSession(): Promise<void> {
  try {
    await call("POST", "/auth/signout", {});
  } catch {
    // Offline: the cookie is left on the server's side to expire; this device forgets it now.
  }
  setAccount(null);
}
