// One sync pass between this device's save and a parent's account. Takes the account server
// (account/server.ts) as an argument so tests can hand it a fake one.
//
// 1. If another parent's family is on the device, set it aside (Device.parked), and bring back this
//    parent's own family if it was set aside earlier. Nothing is dropped.
// 2. Send what was removed here ("delete everything", or one child).
// 3. Pull the family, merge (account/merge.ts), push what the account lacks.
// 4. Save the merged family on the device, keeping anything saved meanwhile.
// A removal on this device while the pass runs (Device.epoch changes) stops it before it pushes or
// saves anything, so the removal always wins; the caller then runs a fresh pass.
import type { SpeciesKey } from "../lib/types";
import type { AccountServer, ChildRow, NightRow, NoteRow, ProgressRow, Result } from "./server.ts";
import type { Progress } from "../session/engine.ts";
import {
  canPersist, loadDevice, nextRev, notesOf, progressOf, revsOf, saveDevice, woolOf,
  type Device, type ParkedFamily, type Revs, type SavedNote, type StoredChild,
} from "../session/store.ts";
import { mergeChildren, noteKey } from "./merge.ts";

export type { ChildRow, NightRow, NoteRow, ProgressRow } from "./server.ts";

/** How far back a pull reaches. Older nights and notes stay in the account; the device doesn't need them. */
const PULL_DAYS = 400;
const PULL_NOTES = 1000;

/** Thrown when something was removed on this device during the pass: run a fresh pass. */
export class SyncRestart extends Error {
  constructor() {
    super("Removed something on this device during a sync; starting again.");
  }
}

export interface SyncHooks {
  onStart?: () => void;
  /** Writes the device; the caller marks it as its own save so it doesn't start another sync. */
  save?: (d: Device) => void;
  /** Rows the account refused (kept on the device, not sent again until they change). */
  onRefused?: (table: string, row: unknown, error: unknown) => void;
}

export interface SyncResult {
  /** The parent's account was deleted in this pass: sign out. */
  accountDeleted?: boolean;
}

export async function syncOnce(server: AccountServer, hooks: SyncHooks = {}): Promise<SyncResult> {
  const save = hooks.save ?? ((d: Device) => saveDevice(d, { quiet: true }));
  const user = server.account();
  if (!user) return {};
  // A device that can't keep anything would make up new copies every time: don't send them.
  if (!canPersist()) return {};
  hooks.onStart?.();

  // 1. Whose family is on this device?
  let device = loadDevice();
  if (device.accountId !== user.id) {
    device = switchAccount(device, user.id);
    save(device);
  }
  const epoch = device.epoch;
  const check = () => {
    if (loadDevice().epoch !== epoch) throw new SyncRestart();
  };

  // 2. Removals made on this device. Deleting the account comes first, and then there is nothing to pull.
  if (device.accountDeletePending) {
    const { error } = await server.deleteAccount();
    if (error) throw error;
    const now = loadDevice();
    save({ ...now, accountId: null, deletedIds: [], wipePending: false, accountDeletePending: false });
    return { accountDeleted: true };
  }
  if (device.wipePending) {
    const { error } = await server.wipeFamily();
    if (error) throw error;
  }
  if (device.deletedIds.length) {
    const { error } = await server.deleteChildren(device.deletedIds);
    if (error) throw error;
  }
  const sentDeletes = device.deletedIds;
  const sentWipe = device.wipePending;

  // 3. Pull the family.
  const since = today() - PULL_DAYS;
  const pulled = await server.pull(since, PULL_NOTES);
  if (pulled.error) throw pulled.error;
  const family = pulled.data;
  const remote = toChildren(family.children ?? [], family.progress ?? [], family.nights ?? [], family.notes ?? []);

  // Merge. Stamps made here use the device's clock, which also takes in everything the account has.
  let clock = Math.max(device.clock, ...remote.flatMap((c) => [c.profileRev, ...Object.values(c.revs).map((r) => r ?? 0)]));
  const stamp = () => (clock = nextRev(clock));
  const aliases: Record<string, string> = {};
  // (A wipe cleared the device's family when it was pressed: any child here now was added after it.)
  const merging = mergeChildren(device.children, remote, sentDeletes, true, stamp, aliases);
  const keptIds = new Set(merging.map((c) => c.id));
  const removedElsewhere = new Set(device.children.filter((c) => c.synced && !keptIds.has(c.id)).map((c) => c.id));

  check();
  const refused = await push(server, merging, remote, hooks.onRefused);
  check();
  // A child the account refused (an 11th child, say) isn't in it: not "synced", so it is never
  // mistaken later for a child removed on another device.
  const remoteIds = new Set(remote.map((c) => c.id));
  const merged = merging.map((c) => (refused.has(c.id) && !remoteIds.has(c.id) ? c : { ...c, synced: true }));

  // 4. Save on the device. Anything saved while we were talking to the server is merged in, not lost:
  //    its stamps are newer than what this pass pulled.
  const now = loadDevice();
  if (now.epoch !== epoch || now.accountId !== user.id) throw new SyncRestart();
  const stillDeleted = now.deletedIds.filter((id) => !sentDeletes.includes(id));
  const stillLocal = now.children
    .filter((c) => !removedElsewhere.has(c.id))
    .map((c) => (aliases[c.id] ? { ...c, id: aliases[c.id] } : c));
  const latest = mergeChildren(stillLocal, merged, stillDeleted, false, stamp);
  const active = now.activeId ? aliases[now.activeId] ?? now.activeId : null;
  save({
    ...now,
    accountId: user.id,
    children: latest,
    activeId: latest.some((c) => c.id === active) ? active : latest[0]?.id ?? null,
    deletedIds: stillDeleted,
    wipePending: now.wipePending && !sentWipe,
    clock: Math.max(clock, now.clock),
    aliases: { ...now.aliases, ...aliases },
  });
  return {};
}

/**
 * Another parent's family on this device goes aside, whole, under their account (or, for children
 * nobody had signed in for yet, it is adopted by this parent). This parent's own family comes back.
 */
export function switchAccount(device: Device, userId: string): Device {
  const parked = { ...device.parked };
  if (device.accountId !== null) {
    const prev = parked[device.accountId];
    const family: ParkedFamily = {
      children: mergeChildren(prev?.children ?? [], device.children),
      deletedIds: [...new Set([...(prev?.deletedIds ?? []), ...device.deletedIds])],
      wipePending: (prev?.wipePending ?? false) || device.wipePending,
      ...((prev?.accountDeletePending ?? false) || device.accountDeletePending ? { accountDeletePending: true } : {}),
    };
    if (family.children.length || family.deletedIds.length || family.wipePending || family.accountDeletePending) {
      parked[device.accountId] = family;
    }
  }
  const mine = parked[userId];
  delete parked[userId];
  const children = device.accountId === null
    ? mergeChildren(device.children, mine?.children ?? [])
    : mine?.children ?? [];
  return {
    ...device,
    accountId: userId,
    children,
    activeId: children[0]?.id ?? null,
    deletedIds: mine?.deletedIds ?? (device.accountId === null ? device.deletedIds : []),
    wipePending: (mine?.wipePending ?? false) || (device.accountId === null && device.wipePending),
    accountDeletePending: (mine?.accountDeletePending ?? false) || (device.accountId === null && device.accountDeletePending),
    parked,
  };
}

async function push(
  server: AccountServer,
  merged: StoredChild[],
  remote: StoredChild[],
  onRefused: SyncHooks["onRefused"] = () => {},
): Promise<Set<string>> {
  if (!merged.length) return new Set();
  const remoteById = new Map(remote.map((c) => [c.id, c]));

  // Children first: everything else points at them.
  const profiles = merged.filter((c) => {
    const r = remoteById.get(c.id);
    return !r || r.name !== c.name || r.buddy !== c.buddy || r.profileRev !== c.profileRev;
  });
  const childRows: ChildRow[] = profiles.map((c) => ({ id: c.id, name: c.name, buddy: c.buddy, profile_rev: c.profileRev }));
  const refusedChildren = await writeRows("children", childRows, (rows) => server.upsertChildren(rows), onRefused);
  const ok = (c: StoredChild) => !refusedChildren.has(c.id) || remoteById.has(c.id);

  // Progress: only skills whose stamp is ahead of the account's, merged by the server skill by skill.
  for (const c of merged.filter(ok)) {
    const r = remoteById.get(c.id);
    const ahead: Progress = {};
    const revs: Revs = {};
    for (const [k, s] of Object.entries(c.progress) as [keyof Progress, Progress[keyof Progress]][]) {
      const mine = c.revs[k] ?? 0;
      if (!r || !(k in r.progress) || mine > (r.revs[k] ?? 0)) {
        ahead[k] = s;
        revs[k] = mine;
      }
    }
    if (!Object.keys(ahead).length) continue;
    const { error } = await server.mergeProgress(c.id, ahead, revs);
    if (error) {
      if (!isRefusal(error)) throw error;
      onRefused("child_progress", { child_id: c.id }, error);
    }
  }

  const nightRows = merged.filter(ok).flatMap((c) => {
    const have = remoteById.get(c.id);
    const nights = new Set(have?.nights);
    // A night the account doesn't have, or one whose bead was picked after it was sent.
    return c.nights
      .filter((d) => !nights.has(d) || (c.wool[d] !== undefined && have?.wool[d] === undefined))
      .map((day): NightRow => ({ child_id: c.id, day, bead: c.wool[day] ?? null }));
  });
  await writeRows("child_nights", nightRows, (rows) => server.addNights(rows), onRefused);

  const noteRows = merged.filter(ok).flatMap((c) => {
    const have = new Set((remoteById.get(c.id)?.notes ?? []).map(noteKey));
    return c.notes
      .filter((n) => !have.has(noteKey(n)))
      .map((n): NoteRow => ({ child_id: c.id, day: n.day, ended_at: noteKey(n), headline: n.headline, points: n.points }));
  });
  await writeRows("child_notes", noteRows, (rows) => server.addNotes(rows), onRefused);
  return refusedChildren;
}

type Write<R> = (rows: R[]) => Promise<Result>;

/**
 * Sends rows in one request. If the account refuses the batch for something in the data, sends them
 * one at a time and sets aside only the refused ones, so one bad row can't stop the family syncing.
 * Returns the child ids (or ids) of refused rows.
 */
async function writeRows<R extends { id?: string; child_id?: string }>(
  table: string, rows: R[], write: Write<R>, onRefused: NonNullable<SyncHooks["onRefused"]>,
): Promise<Set<string>> {
  const refused = new Set<string>();
  if (!rows.length) return refused;
  const { error } = await write(rows);
  if (!error) return refused;
  if (!isRefusal(error)) throw error;
  for (const row of rows) {
    const one = await write([row]);
    if (!one.error) continue;
    if (!isRefusal(one.error)) throw one.error;
    refused.add(String(row.child_id ?? row.id));
    onRefused(table, row, one.error);
  }
  return refused;
}

/**
 * The account said no to the data itself (a check, a limit, bad input), as opposed to being
 * unreachable or the sign-in having expired. The server answers with Postgres-style codes:
 * classes 22 (data) and 23 (constraints), and "P0001".
 */
function isRefusal(error: unknown): boolean {
  const code = (error as { code?: unknown })?.code;
  return typeof code === "string" && (/^2[23]/.test(code) || code === "P0001");
}

export function toChildren(kids: ChildRow[], progress: ProgressRow[], nights: NightRow[], notes: NoteRow[]): StoredChild[] {
  return kids.map((k) => {
    const p = progress.find((x) => x.child_id === k.id);
    const theirs = nights.filter((n) => n.child_id === k.id);
    return {
      id: k.id,
      name: k.name,
      buddy: k.buddy as SpeciesKey,
      profileRev: Number(k.profile_rev) || 0,
      synced: true,
      progress: progressOf(p?.progress),
      revs: revsOf(p?.revs),
      nights: theirs.map((n) => n.day).sort((a, b) => a - b),
      wool: woolOf(Object.fromEntries(theirs.map((n) => [n.day, n.bead]))),
      notes: notesOf(notes.filter((n) => n.child_id === k.id).map((n) => ({ ...n, at: n.ended_at })))
        .sort((a, b) => (a.at < b.at ? -1 : 1)),
    };
  });
}

function today(): number {
  const d = new Date();
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
}
