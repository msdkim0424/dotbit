// What this device remembers: every child who plays here, and which one is playing now.
// It always works with no account and no network. When a parent is signed in, src/account
// copies it to their account in the background (see wakeSync below).
//
// The session screen writes to one child by id (updateChild). The parent page and the
// account code see the whole device (loadDevice()).
//
// Every change is stamped (`revs` per skill, `profileRev` for name and buddy) from a clock that
// only moves forward: the larger of now and one more than the largest stamp this device has seen.
// Merging keeps the copy with the larger stamp, so a newer answer is never undone by an older copy,
// even if a device's clock is wrong.
import type { Progress, SkillId, SkillState } from "./engine.ts";
import { WOOL_COLORS } from "../beads/wool.ts";
import { NAMES } from "../landing/friends.ts";
import type { SpeciesKey } from "../lib/types";
import type { ParentNote } from "./lines.ts";
import type { Look, Saw } from "./lookout.ts";

export interface Child {
  name: string;
  buddy: SpeciesKey;
}
/** One child, as the session screen sees them. */
export interface SaveFile {
  child: Child | null;
  progress: Progress;
  /** Day numbers of finished sessions. */
  nights: number[];
  wool: Wool;
  /** Notes from finished sessions, newest last. */
  notes: SavedNote[];
}

/** The bead a child picked for Nora's wool each night: day number to its place in WOOL_COLORS (beads/wool.ts). */
export type Wool = Record<number, number>;

export interface SavedNote extends ParentNote {
  day: number;
  /** ISO time the session ended. */
  at: string;
}

export type Revs = Partial<Record<SkillId, number>>;

/** One child, as the device keeps them. */
export interface StoredChild extends Child {
  /** Made on this device; the same id is used in the parent's account once synced. */
  id: string;
  progress: Progress;
  nights: number[];
  wool: Wool;
  notes: SavedNote[];
  /** When each skill last changed (device clock, see the top of this file). */
  revs: Revs;
  /** When the name or buddy last changed. */
  profileRev: number;
  /** Has been in the parent's account. If it is gone from there later, it was removed on another device. */
  synced?: boolean;
  /**
   * What the parent asked Nora to look for (lookout.ts), or null: nothing. It stays on this device. What she sees goes in the notes,
   * and those go everywhere.
   */
  look?: Look | null;
}

/** A family kept aside on this device while another parent is signed in. */
export interface ParkedFamily {
  children: StoredChild[];
  deletedIds: string[];
  wipePending: boolean;
  accountDeletePending?: boolean;
}

export interface Device {
  version: 2;
  /** The child who plays when /play opens. */
  activeId: string | null;
  /** The parent account these children belong to, if any. */
  accountId: string | null;
  children: StoredChild[];
  /** Children removed on this device whose removal hasn't reached the account yet. */
  deletedIds: string[];
  /** "Delete everything" was pressed while signed in and hasn't reached the account yet. */
  wipePending: boolean;
  /** "Delete my account" was pressed and hasn't reached the account yet. Sent before anything is pulled. */
  accountDeletePending: boolean;
  /** The largest stamp this device has seen. */
  clock: number;
  /** Goes up with every removal, so a sync already running gives way instead of putting things back. */
  epoch: number;
  /** Families of other parents who signed in here, kept until that parent signs in again. Never dropped. */
  parked: Record<string, ParkedFamily>;
  /** Old id to new id, for a child who was joined with the same child from the account. */
  aliases: Record<string, string>;
}

const V1_KEY = "dotbit:ten-minutes:v1";
const KEY = "dotbit:device:v2";
/** Kept by the session and the parent page; removed with the child. */
const TONIGHT_KEY = "dotbit:ten-minutes:tonight:v1";
const STAIRS_KEY = "dotbit:number-stairs:best:";
const SELECTED_KEY = "dotbit:parent:selected";

const EMPTY_FILE: SaveFile = { child: null, progress: {}, nights: [], wool: {}, notes: [] };
export const emptyDevice = (): Device => ({
  version: 2, activeId: null, accountId: null, children: [], deletedIds: [], wipePending: false, accountDeletePending: false,
  clock: 0, epoch: 0, parked: {},
  aliases: {},
});

export function newId(): string {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  const bytes = new Uint8Array(16);
  if (c?.getRandomValues) c.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  return uuidFrom(bytes);
}

function uuidFrom(bytes: Uint8Array): string {
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** The same text always gives the same id, so an old save read twice can't become two children. */
export function idFromText(text: string): string {
  const bytes = new Uint8Array(16);
  for (let part = 0; part < 4; part++) {
    let h = 0x811c9dc5 ^ (part * 0x9e3779b9);
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
    for (let b = 0; b < 4; b++) bytes[part * 4 + b] = (h >>> (b * 8)) & 0xff;
  }
  return uuidFrom(bytes);
}

/** The next stamp on this device: never behind the clock, never behind anything already seen. */
export const nextRev = (clock: number, now = Date.now()): number => Math.max(now, clock + 1);

// ---------------------------------------------------------------------------
// Reading saves (pure, so it can be tested). Anything malformed is dropped or repaired here,
// so a bad row can never reach the account and block syncing.
// ---------------------------------------------------------------------------

const BUDDIES: SpeciesKey[] = ["pip", "mochi", "bibo", "lumi"];
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isDay = (n: unknown): n is number => Number.isInteger(n) && (n as number) > 0 && (n as number) < 100000;
const days = (v: unknown): number[] =>
  Array.isArray(v) ? [...new Set(v.filter(isDay))].sort((a, b) => a - b) : [];
export const woolOf = (v: unknown): Wool =>
  isObj(v) ? Object.fromEntries(Object.entries(v).filter((e): e is [string, number] => isDay(Number(e[0])) && isBead(e[1]))) : {};
const isBead = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < WOOL_COLORS.length;
const buddyOf = (v: unknown): SpeciesKey => (BUDDIES.includes(v as SpeciesKey) ? (v as SpeciesKey) : "pip");
export const cleanName = (v: unknown): string => (typeof v === "string" ? v.trim().slice(0, 40) : "");
const rev = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

export function noteOf(v: unknown): SavedNote | null {
  if (!isObj(v) || typeof v.headline !== "string" || typeof v.at !== "string" || !isDay(v.day)) return null;
  const t = Date.parse(v.at);
  if (Number.isNaN(t) || !Array.isArray(v.points)) return null;
  const points = v.points
    .filter((p): p is { label: string; text: string; dream?: unknown; saw?: unknown } => isObj(p) && typeof p.label === "string" && typeof p.text === "string")
    .slice(0, 8)
    .map(({ label, text, dream: d, saw }) => ({
      label: label.slice(0, 80),
      text: text.slice(0, 400),
      ...(isSaw(saw) && { saw: { who: saw.who, night: saw.night, chances: saw.chances, did: saw.did } }),
      ...(isObj(d) && typeof d.text === "string" && typeof d.picture === "string" && { dream: { text: d.text.slice(0, 40), picture: d.picture.slice(0, 16) } }),
    }));
  return { headline: v.headline.slice(0, 400), points, day: v.day, at: new Date(t).toISOString() };
}
const isFriend = (v: unknown): v is Look["who"] => NAMES.includes(v as Look["who"]);
const isSaw = (v: unknown): v is Saw =>
  isObj(v) && isFriend(v.who) && [v.night, v.chances, v.did].every(Number.isInteger) &&
  between(v.night, 1, 3) && between(v.chances, 1, 12) && between(v.did, 0, v.chances as number);
const between = (n: unknown, low: number, high: number) => (n as number) >= low && (n as number) <= high;
/** Undefined: nobody asked on this device. */
const lookOf = (v: unknown): Look | null | undefined =>
  isObj(v) && isFriend(v.who) && typeof v.at === "number" ? { who: v.who, at: v.at } : v === null ? null : undefined;
export const notesOf = (v: unknown): SavedNote[] =>
  Array.isArray(v) ? v.map(noteOf).filter((n): n is SavedNote => n !== null) : [];

function skillOf(v: unknown): SkillState | null {
  if (!isObj(v) || !Array.isArray(v.recent)) return null;
  const okEvidence = v.recent.every((e) => isObj(e) && isDay(e.day) && typeof e.ok === "boolean" && typeof e.finding === "string");
  if (!okEvidence || !Number.isFinite(v.level) || !Number.isInteger(v.step)) return null;
  if (v.due !== null && !Number.isInteger(v.due)) return null;
  return v as unknown as SkillState;
}
export function progressOf(v: unknown): Progress {
  const out: Progress = {};
  if (!isObj(v)) return out;
  for (const [k, s] of Object.entries(v)) {
    const ok = skillOf(s);
    if (ok) out[k as SkillId] = ok;
  }
  return out;
}
export function revsOf(v: unknown): Revs {
  const out: Revs = {};
  if (!isObj(v)) return out;
  for (const [k, r] of Object.entries(v)) if (rev(r)) out[k as SkillId] = rev(r);
  return out;
}

function childOf(v: unknown): StoredChild | null {
  if (!isObj(v) || typeof v.id !== "string" || !cleanName(v.name)) return null;
  const progress = progressOf(v.progress);
  const look = lookOf(v.look);
  return {
    id: v.id,
    name: cleanName(v.name),
    buddy: buddyOf(v.buddy),
    progress,
    nights: days(v.nights),
    wool: woolOf(v.wool),
    notes: notesOf(v.notes),
    revs: revsOf(v.revs),
    profileRev: rev(v.profileRev),
    ...(v.synced === true ? { synced: true } : {}),
    ...(look !== undefined && { look }),
  };
}
const childrenOf = (v: unknown): StoredChild[] =>
  Array.isArray(v) ? v.map(childOf).filter((c): c is StoredChild => c !== null) : [];
const idsOf = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/**
 * Turns whatever is saved on the device into a Device. A v2 save wins; otherwise the
 * one-child v1 save from before accounts becomes the first child, with all of its progress,
 * nights and notes, under an id made from the save itself.
 */
export function migrate(raw: { v1?: string | null; v2?: string | null }): Device {
  const parse = (s: string | null | undefined): unknown => {
    if (!s) return null;
    try {
      return JSON.parse(s);
    } catch {
      return null;
    }
  };

  const v2 = parse(raw.v2);
  if (isObj(v2) && v2.version === 2 && Array.isArray(v2.children)) {
    const children = childrenOf(v2.children);
    const activeId = typeof v2.activeId === "string" && children.some((c) => c.id === v2.activeId)
      ? v2.activeId
      : children[0]?.id ?? null;
    const parked: Record<string, ParkedFamily> = {};
    if (isObj(v2.parked)) {
      for (const [account, f] of Object.entries(v2.parked)) {
        if (!isObj(f)) continue;
        parked[account] = {
          children: childrenOf(f.children), deletedIds: idsOf(f.deletedIds), wipePending: f.wipePending === true,
          ...(f.accountDeletePending === true ? { accountDeletePending: true } : {}),
        };
      }
    }
    const device: Device = {
      version: 2,
      activeId,
      accountId: typeof v2.accountId === "string" ? v2.accountId : null,
      children,
      deletedIds: idsOf(v2.deletedIds),
      wipePending: v2.wipePending === true,
      accountDeletePending: v2.accountDeletePending === true,
      clock: rev(v2.clock),
      epoch: Number.isInteger(v2.epoch) ? (v2.epoch as number) : 0,
      parked,
      aliases: isObj(v2.aliases)
        ? Object.fromEntries(Object.entries(v2.aliases).filter((e): e is [string, string] => typeof e[1] === "string"))
        : {},
    };
    device.clock = Math.max(device.clock, ...allRevs(device));
    return device;
  }

  const v1 = parse(raw.v1);
  const device = emptyDevice();
  if (isObj(v1) && isObj(v1.child) && cleanName(v1.child.name)) {
    const id = idFromText(raw.v1 ?? "");
    device.children.push({
      id,
      name: cleanName(v1.child.name),
      buddy: buddyOf(v1.child.buddy),
      progress: progressOf(v1.progress),
      nights: days(v1.nights),
      wool: {},
      notes: notesOf(v1.notes),
      revs: {},
      profileRev: 0,
    });
    device.activeId = id;
  }
  return device;
}

function allRevs(d: Device): number[] {
  const fam = [...d.children, ...Object.values(d.parked).flatMap((f) => f.children)];
  return fam.flatMap((c) => [c.profileRev, ...Object.values(c.revs).map((r) => r ?? 0)]);
}

/** The active child as the session screen sees them. */
export function viewOf(device: Device): SaveFile {
  const c = device.children.find((x) => x.id === device.activeId);
  if (!c) return { ...EMPTY_FILE };
  return { child: { name: c.name, buddy: c.buddy }, progress: c.progress, nights: c.nights, wool: c.wool, notes: c.notes };
}

/** A child's id now, following any join with the account's copy of the same child. */
export function resolveId(device: Device, id: string): string {
  for (let i = 0; i < 5 && device.aliases[id]; i++) id = device.aliases[id];
  return id;
}

export type ChildChange = Partial<Pick<StoredChild, "name" | "buddy" | "progress" | "nights" | "wool" | "notes" | "look">>;

/**
 * Changes one child, by id, and stamps what changed. Returns null if that child isn't on the device
 * any more (removed here or on another device): the change is dropped, never given to someone else.
 */
export function updateChildIn(device: Device, childId: string, change: (c: StoredChild) => ChildChange, now = Date.now()): Device | null {
  const id = resolveId(device, childId);
  const c = device.children.find((x) => x.id === id);
  if (!c) return null;
  const patch = change(c);
  let clock = device.clock;
  const stamp = () => (clock = nextRev(clock, now));

  const next: StoredChild = { ...c, revs: { ...c.revs } };
  const name = patch.name !== undefined ? cleanName(patch.name) : c.name;
  const buddy = patch.buddy !== undefined ? buddyOf(patch.buddy) : c.buddy;
  if (name && (name !== c.name || buddy !== c.buddy)) {
    next.name = name;
    next.buddy = buddy;
    next.profileRev = stamp();
  }
  if (patch.progress) {
    const progress = { ...c.progress };
    for (const [k, s] of Object.entries(patch.progress) as [SkillId, SkillState | undefined][]) {
      if (!s || JSON.stringify(s) === JSON.stringify(c.progress[k])) continue;
      progress[k] = s;
      next.revs[k] = stamp();
    }
    next.progress = progress;
  }
  if (patch.nights) next.nights = days(patch.nights);
  // A night's bead stays the one that was picked first.
  if (patch.wool) next.wool = { ...woolOf(patch.wool), ...c.wool };
  if (patch.notes) next.notes = notesOf(patch.notes);
  if (patch.look !== undefined) next.look = patch.look;
  return { ...device, clock, children: device.children.map((x) => (x.id === id ? next : x)) };
}

/** Adds a child and makes them the one who plays next. */
export function addChildIn(device: Device, c: Child, id = newId(), now = Date.now()): Device {
  const profileRev = nextRev(device.clock, now);
  const child: StoredChild = {
    id, name: cleanName(c.name) || "Friend", buddy: buddyOf(c.buddy), progress: {}, nights: [], wool: {}, notes: [], revs: {}, profileRev,
  };
  return { ...device, clock: profileRev, activeId: id, children: [...device.children, child] };
}

/**
 * The old way to save, kept for callers that see one child: writes to the active child.
 * The session no longer uses it (it writes by id, with updateChild).
 */
export function applyView(device: Device, file: SaveFile, now = Date.now()): Device {
  const active = device.children.find((x) => x.id === device.activeId);
  if (!file.child) return active ? removeChild(device, active.id) : device;
  if (!active) {
    const added = addChildIn(device, file.child, newId(), now);
    return updateChildIn(added, added.activeId!, () => ({ progress: file.progress, nights: file.nights, wool: file.wool, notes: file.notes ?? [] }), now)!;
  }
  return updateChildIn(device, active.id, () => ({ ...file.child, progress: file.progress, nights: file.nights, wool: file.wool, notes: file.notes ?? [] }), now)!;
}

export function removeChild(device: Device, id: string): Device {
  const children = device.children.filter((c) => c.id !== id);
  return {
    ...device,
    children,
    activeId: device.activeId === id ? children[0]?.id ?? null : device.activeId,
    deletedIds: [...new Set([...device.deletedIds, id])],
    epoch: device.epoch + 1,
  };
}

/** Everything about this device's family gone; parked families of other parents stay. */
export function wipeFamily(device: Device, tellAccount: boolean): Device {
  return {
    ...device,
    children: [],
    activeId: null,
    deletedIds: [],
    wipePending: tellAccount,
    epoch: device.epoch + 1,
  };
}

// ---------------------------------------------------------------------------
// The device's storage
// ---------------------------------------------------------------------------

function readRaw(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}
function remove(key: string): void {
  try {
    globalThis.localStorage?.removeItem(key);
  } catch {
    // Nothing to remove.
  }
}

/** Can this device keep anything? (Private browsing or a full disk can't.) */
export function canPersist(): boolean {
  try {
    const ls = globalThis.localStorage;
    if (!ls) return false;
    ls.setItem("dotbit:probe", "1");
    ls.removeItem("dotbit:probe");
    return true;
  } catch {
    return false;
  }
}

export function loadDevice(): Device {
  const v2 = readRaw(KEY);
  const v1 = v2 === null ? readRaw(V1_KEY) : null;
  const device = migrate({ v1, v2 });
  // An old save is upgraded once and written back; then the old one goes.
  if (v2 === null && v1 !== null && writeDevice(device)) remove(V1_KEY);
  return device;
}

function writeDevice(device: Device): boolean {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(device));
    return true;
  } catch {
    return false;
  }
}

type Listener = (device: Device) => void;
const listeners = new Set<Listener>();

/** Hear about every change to the device's save (the session and the parent page use this). */
export function onDeviceChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Saves the whole device. quiet: the account sync writing what it pulled, so it isn't pushed straight back.
 * Returns false if the device couldn't keep it.
 */
export function saveDevice(device: Device, opts: { quiet?: boolean } = {}): boolean {
  const ok = writeDevice(device);
  if (ok) remove(V1_KEY);
  for (const l of listeners) l(device);
  if (!opts.quiet) wakeSync();
  return ok;
}

/** Change one child by id. False if they aren't on this device any more; nothing is written then. */
export function updateChild(id: string, change: (c: StoredChild) => ChildChange): boolean {
  const next = updateChildIn(loadDevice(), id, change);
  if (!next) return false;
  saveDevice(next);
  return true;
}

/** Add a child on this device; they play next. */
export function addChild(c: Child): StoredChild {
  const next = addChildIn(loadDevice(), c);
  saveDevice(next);
  return next.children[next.children.length - 1];
}

/** Remove a child and everything this device keeps about them. */
export function deleteLocalChild(id: string): void {
  const device = loadDevice();
  const child = device.children.find((c) => c.id === id);
  saveDevice(removeChild(device, id));
  forgetChildKeys(child ? [child] : [{ id, name: "" }]);
}

/** Remove the whole family from this device (and, if asked, from the account at the next sync). */
export function deleteLocalFamily(tellAccount: boolean): void {
  const device = loadDevice();
  saveDevice(wipeFamily(device, tellAccount));
  forgetChildKeys(device.children);
}

/**
 * "Delete my account": the family goes from this device at once, and the deletion waits on the
 * device until the account has it (the next sync sends it before anything else).
 */
export function deleteLocalAccount(): void {
  const device = loadDevice();
  saveDevice({ ...wipeFamily(device, true), accountDeletePending: true });
  forgetChildKeys(device.children);
}

/** The other things kept per child: tonight's unfinished session, Number Stairs best, the parent page's choice. */
export function forgetChildKeys(kids: { id: string; name: string }[]): void {
  remove(V1_KEY);
  try {
    const tonight = JSON.parse(readRaw(TONIGHT_KEY) ?? "null") as { child?: string } | null;
    if (tonight && kids.some((k) => k.id === tonight.child)) remove(TONIGHT_KEY);
  } catch {
    remove(TONIGHT_KEY);
  }
  const selected = readRaw(SELECTED_KEY);
  for (const k of kids) {
    remove(STAIRS_KEY + k.id);
    if (k.name) remove(STAIRS_KEY + k.name);
    if (selected === k.id) remove(SELECTED_KEY);
  }
}

/** The child playing now. Opening a page while signed in also pulls the family once, in the background. */
export function load(): SaveFile {
  if (!pulledOnOpen) {
    pulledOnOpen = true;
    wakeSync(0);
  }
  return viewOf(loadDevice());
}
let pulledOnOpen = false;

/** Old one-child save, kept for callers that see one child. Writes to the active child. */
export function save(file: SaveFile): void {
  saveDevice(applyView(loadDevice(), file));
}

export function listLocalChildren(): StoredChild[] {
  return loadDevice().children;
}

/** Choose who plays next on this device. */
export function setActiveChild(id: string): void {
  const device = loadDevice();
  if (!device.children.some((c) => c.id === id) || device.activeId === id) return;
  saveDevice({ ...device, activeId: id }, { quiet: true });
}

/** Families of other parents kept on this device, waiting for that parent to sign in again. */
export function parkedFamilies(): { accountId: string; children: { name: string }[] }[] {
  return Object.entries(loadDevice().parked).map(([accountId, f]) => ({
    accountId, children: f.children.map((c) => ({ name: c.name })),
  }));
}

// When a parent has signed in on this device, a save also wakes the account sync. The sync code
// is only loaded then, so playing signed out costs nothing extra. (account/server.ts ACCOUNT_KEY.)
export function signedInHere(): boolean {
  try {
    return !!globalThis.localStorage?.getItem("dotbit:account:v1");
  } catch {
    // Storage blocked: nothing to sync with anyway.
  }
  return false;
}

/**
 * A parent is signed in, but nothing is saved here: Safari clears a page's storage after a week without a visit, and an app on an
 * iPhone's home screen starts without any. The server's cookie stays (api-server lib/auth.ts HERE). The family is in the account.
 */
export function familyAway(): boolean {
  return /(?:^|; )fsk_here=1/.test(globalThis.document?.cookie ?? "") && !signedInHere() && !loadDevice().children.length;
}

function wakeSync(delayMs?: number): void {
  if (typeof window === "undefined" || !signedInHere()) return;
  void import("../account/sync.ts").then((m) => m.scheduleSync(delayMs)).catch(() => {
    // Offline or the chunk failed to load: the next save, sign-in or reconnect tries again.
  });
}

// Back online: send what was saved while offline (a whole night played on a plane, say). This lives
// here, not only in account/sync.ts, so a /play page that hasn't loaded the sync code yet still wakes it.
if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  window.addEventListener("online", () => wakeSync(0));
}
