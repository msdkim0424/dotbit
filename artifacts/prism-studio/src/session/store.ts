// What this device remembers: every child who plays here, and which one is playing now.
// It always works with no account and no network. When a parent is signed in, src/account
// copies it to their account in the background (see notifySaved below).
//
// The session screen sees one child at a time through load()/save() (a SaveFile).
// The parent dashboard and the account code see the whole device (loadDevice()).
import type { Progress } from "./engine.ts";
import type { SpeciesKey } from "../lib/supabase";
import type { ParentNote } from "./lines.ts";

export interface Child {
  name: string;
  buddy: SpeciesKey;
}
/** One child, as the session screen sees it. */
export interface SaveFile {
  child: Child | null;
  progress: Progress;
  /** Day numbers of finished sessions. */
  nights: number[];
  /** Notes from finished sessions, newest last. */
  notes: SavedNote[];
}

export interface SavedNote extends ParentNote {
  day: number;
  /** ISO time the session ended. */
  at: string;
}

/** One child, as the device keeps them. */
export interface StoredChild extends Child {
  /** Made on this device; the same id is used in the parent's account once synced. */
  id: string;
  birthYear?: number;
  progress: Progress;
  nights: number[];
  notes: SavedNote[];
  /** ISO time the name, buddy or birth year last changed. Newest wins when two devices disagree. */
  updatedAt: string;
  /** Has been in the parent's account. If it is gone from there later, it was removed on another device. */
  synced?: boolean;
}

export interface Device {
  version: 2;
  /** The child who plays when /play opens. */
  activeId: string | null;
  /** The parent account these children were last synced with, if any. */
  accountId: string | null;
  children: StoredChild[];
  /** Children removed on this device whose removal hasn't reached the account yet. */
  deletedIds: string[];
}

const V1_KEY = "dotbit:ten-minutes:v1";
const KEY = "dotbit:device:v2";
const EMPTY_FILE: SaveFile = { child: null, progress: {}, nights: [], notes: [] };
export const emptyDevice = (): Device => ({ version: 2, activeId: null, accountId: null, children: [], deletedIds: [] });

export function newId(): string {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  // Old browsers: a v4 UUID from getRandomValues, or Math.random as a last resort.
  const bytes = new Uint8Array(16);
  if (c?.getRandomValues) c.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// ---------------------------------------------------------------------------
// Reading saves (pure, so it can be tested)
// ---------------------------------------------------------------------------

const BUDDIES: SpeciesKey[] = ["pip", "mochi", "bibo", "lumi"];
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const numbers = (v: unknown): number[] =>
  Array.isArray(v) ? [...new Set(v.filter((n): n is number => Number.isInteger(n) && n > 0))].sort((a, b) => a - b) : [];
const notesOf = (v: unknown): SavedNote[] =>
  Array.isArray(v)
    ? v.filter((n): n is SavedNote => isObj(n) && typeof n.headline === "string" && typeof n.at === "string" && Array.isArray(n.points))
    : [];
const buddyOf = (v: unknown): SpeciesKey => (BUDDIES.includes(v as SpeciesKey) ? (v as SpeciesKey) : "pip");

function childOf(v: unknown): StoredChild | null {
  if (!isObj(v) || typeof v.id !== "string" || typeof v.name !== "string" || !v.name.trim()) return null;
  return {
    id: v.id,
    name: v.name,
    buddy: buddyOf(v.buddy),
    ...(Number.isInteger(v.birthYear) ? { birthYear: v.birthYear as number } : {}),
    progress: isObj(v.progress) ? (v.progress as Progress) : {},
    nights: numbers(v.nights),
    notes: notesOf(v.notes),
    updatedAt: typeof v.updatedAt === "string" ? v.updatedAt : new Date(0).toISOString(),
    ...(v.synced === true ? { synced: true } : {}),
  };
}

/**
 * Turns whatever is saved on the device into a Device. A v2 save wins; otherwise the
 * one-child v1 save from before accounts becomes the first child, with all of its progress,
 * nights and notes. Anything unreadable gives an empty device rather than an error.
 */
export function migrate(raw: { v1?: string | null; v2?: string | null }, makeId: () => string = newId): Device {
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
    const children = v2.children.map(childOf).filter((c): c is StoredChild => c !== null);
    const activeId = typeof v2.activeId === "string" && children.some((c) => c.id === v2.activeId)
      ? v2.activeId
      : children[0]?.id ?? null;
    return {
      version: 2,
      activeId,
      accountId: typeof v2.accountId === "string" ? v2.accountId : null,
      children,
      deletedIds: Array.isArray(v2.deletedIds) ? v2.deletedIds.filter((x): x is string => typeof x === "string") : [],
    };
  }

  const v1 = parse(raw.v1);
  const device = emptyDevice();
  if (isObj(v1) && isObj(v1.child) && typeof v1.child.name === "string" && v1.child.name.trim()) {
    const id = makeId();
    device.children.push({
      id,
      name: v1.child.name,
      buddy: buddyOf(v1.child.buddy),
      progress: isObj(v1.progress) ? (v1.progress as Progress) : {},
      nights: numbers(v1.nights),
      notes: notesOf(v1.notes),
      updatedAt: new Date(0).toISOString(),
    });
    device.activeId = id;
  }
  return device;
}

/** The active child as the session screen sees them. */
export function viewOf(device: Device): SaveFile {
  const c = device.children.find((x) => x.id === device.activeId);
  if (!c) return { ...EMPTY_FILE };
  return { child: { name: c.name, buddy: c.buddy }, progress: c.progress, nights: c.nights, notes: c.notes };
}

/**
 * Writes a SaveFile back as the active child. With no active child it adds one.
 * A SaveFile with no child removes the active child (that is what "start over" meant before accounts).
 */
export function applyView(device: Device, file: SaveFile, now = new Date().toISOString(), makeId: () => string = newId): Device {
  const active = device.children.find((x) => x.id === device.activeId);
  if (!file.child) {
    if (!active) return device;
    return removeChild(device, active.id);
  }
  if (!active) {
    const child: StoredChild = {
      id: makeId(),
      name: file.child.name,
      buddy: file.child.buddy,
      progress: file.progress,
      nights: file.nights,
      notes: file.notes ?? [],
      updatedAt: now,
    };
    return { ...device, activeId: child.id, children: [...device.children, child] };
  }
  const renamed = active.name !== file.child.name || active.buddy !== file.child.buddy;
  const next: StoredChild = {
    ...active,
    name: file.child.name,
    buddy: file.child.buddy,
    progress: file.progress,
    nights: file.nights,
    notes: file.notes ?? [],
    updatedAt: renamed ? now : active.updatedAt,
  };
  return { ...device, children: device.children.map((c) => (c.id === active.id ? next : c)) };
}

export function removeChild(device: Device, id: string): Device {
  const children = device.children.filter((c) => c.id !== id);
  return {
    ...device,
    children,
    activeId: device.activeId === id ? children[0]?.id ?? null : device.activeId,
    deletedIds: [...new Set([...device.deletedIds, id])],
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

export function loadDevice(): Device {
  const v2 = readRaw(KEY);
  const device = migrate({ v1: readRaw(V1_KEY), v2 });
  // An old save is upgraded once and written back, so its child keeps the id made for them now.
  // (The old save is left where it was; the new one wins from here on.)
  if (v2 === null && device.children.length) {
    try {
      globalThis.localStorage?.setItem(KEY, JSON.stringify(device));
    } catch {
      // Can't write: the session still plays from the old save.
    }
  }
  return device;
}

type Listener = (device: Device) => void;
const listeners = new Set<Listener>();

/** Hear about every change to the device's save (used by the account sync and the dashboard). */
export function onDeviceChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Saves the whole device. quiet: the account sync writing what it pulled, so it isn't pushed straight back.
 */
export function saveDevice(device: Device, opts: { quiet?: boolean } = {}): void {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(device));
  } catch {
    // Private browsing or a full disk: tonight still works, it just isn't kept.
  }
  for (const l of listeners) l(device);
  if (!opts.quiet) notifySaved();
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

// When a parent has signed in on this device, a save also wakes the account sync. The sync code
// (and Supabase) is only loaded then, so playing signed out costs nothing extra.
function signedInHere(): boolean {
  try {
    const ls = globalThis.localStorage;
    if (!ls) return false;
    for (let i = 0; i < ls.length; i++) {
      const k = ls.key(i);
      if (k && /^sb-.+-auth-token$/.test(k)) return true;
    }
  } catch {
    // Storage blocked: nothing to sync with anyway.
  }
  return false;
}

function notifySaved(): void {
  wakeSync();
}

function wakeSync(delayMs?: number): void {
  if (typeof window === "undefined" || !signedInHere()) return;
  void import("../account/sync.ts").then((m) => m.scheduleSync(delayMs)).catch(() => {
    // Offline or the chunk failed to load: the next save or sign-in tries again.
  });
}
