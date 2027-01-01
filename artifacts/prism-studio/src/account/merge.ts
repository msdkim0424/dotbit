// How two copies of a child (this device and the parent's account) become one.
// Pure, so it can be tested. The rules:
//   - Nights, their beads and notes are only ever added: the union of both sides, nothing dropped.
//   - Each skill keeps the copy with the larger stamp (store.ts: stamps only move forward,
//     so the later answer wins whatever the device clocks say).
//   - Name and buddy: the larger profile stamp wins.
//   - Copies from before stamps existed (stamp 0 on both sides) fall back to the old rule:
//     the copy that saw the child last, then more evidence, then further along. The winner then
//     gets a fresh stamp so the account takes it too.
import type { Progress, SkillId, SkillState } from "../session/engine.ts";
import type { Revs, SavedNote, StoredChild } from "../session/store.ts";

const lastDay = (s: SkillState): number => s.recent.reduce((max, e) => Math.max(max, e.day), -Infinity);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The rule for two copies with no stamps. Positive: a is the better copy. Same answer whichever side asks. */
function legacyCompare(a: SkillState, b: SkillState): number {
  const ja = JSON.stringify(a);
  const jb = JSON.stringify(b);
  return (
    lastDay(a) - lastDay(b) ||
    a.recent.length - b.recent.length ||
    a.step - b.step ||
    a.level - b.level ||
    (ja < jb ? -1 : ja > jb ? 1 : 0)
  );
}

export interface Merged {
  progress: Progress;
  revs: Revs;
}

/**
 * local and remote: this device's copy and the account's. stamp: makes a new stamp, used only when
 * neither copy has one and this device's copy wins (so the account will accept it).
 */
export function mergeProgress(
  local: Progress, localRevs: Revs, remote: Progress, remoteRevs: Revs, stamp: () => number = () => 0,
): Merged {
  const progress: Progress = {};
  const revs: Revs = {};
  for (const key of new Set([...Object.keys(local), ...Object.keys(remote)]) as Set<SkillId>) {
    const a = local[key];
    const b = remote[key];
    const ra = localRevs[key] ?? 0;
    const rb = remoteRevs[key] ?? 0;
    if (!a || !b) {
      progress[key] = (a ?? b)!;
      const r = a ? ra : rb;
      if (r) revs[key] = r;
      continue;
    }
    if (ra !== rb) {
      progress[key] = ra > rb ? a : b;
      revs[key] = Math.max(ra, rb);
    } else if (ra > 0 || same(a, b)) {
      // Same stamp: the same change seen twice. The account's copy settles it.
      progress[key] = b;
      if (rb) revs[key] = rb;
    } else if (legacyCompare(a, b) > 0) {
      progress[key] = a;
      revs[key] = stamp();
    } else {
      progress[key] = b;
    }
  }
  return { progress, revs };
}

export function mergeNights(a: number[], b: number[]): number[] {
  return [...new Set([...a, ...b])].sort((x, y) => x - y);
}

/** One session, one note: the time it ended is its identity, whatever format the server wrote it in. */
export const noteKey = (n: Pick<SavedNote, "at">): string => {
  const t = Date.parse(n.at);
  return Number.isNaN(t) ? n.at : new Date(t).toISOString();
};

export function mergeNotes(a: SavedNote[], b: SavedNote[]): SavedNote[] {
  const byKey = new Map<string, SavedNote>();
  for (const n of [...a, ...b]) {
    const k = noteKey(n);
    if (!byKey.has(k)) byKey.set(k, { ...n, at: k });
  }
  return [...byKey.values()].sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : 0));
}

export function mergeChild(local: StoredChild, remote: StoredChild, stamp?: () => number): StoredChild {
  const profile = local.profileRev > remote.profileRev ? local : remote;
  const { progress, revs } = mergeProgress(local.progress, local.revs, remote.progress, remote.revs, stamp);
  // Kept on this device only, so the account never has it.
  const look = local.look !== undefined ? local.look : remote.look;
  return {
    id: local.id,
    name: profile.name,
    buddy: profile.buddy,
    profileRev: Math.max(local.profileRev, remote.profileRev),
    progress,
    revs,
    nights: mergeNights(local.nights, remote.nights),
    // A bead picked for the same night on two devices: the account's stays.
    wool: { ...local.wool, ...remote.wool },
    notes: mergeNotes(local.notes, remote.notes),
    ...(local.synced || remote.synced ? { synced: true } : {}),
    ...(look !== undefined && { look }),
  };
}

const nameKey = (n: string) => n.trim().toLocaleLowerCase();

/**
 * The whole family: every child on either side, except ones this device removed
 * (their removal is sent to the account before the next pull).
 *
 * remoteIsComplete: `remote` is the whole family as the account has it now. Then:
 *   - a child synced before and missing from it was removed on another device, and goes here too;
 *   - a child never synced who has the same name as an account child who has no match here is the
 *     same child played on two devices before signing in, and becomes one child (the account's id).
 */
export function mergeChildren(
  local: StoredChild[],
  remote: StoredChild[],
  deletedIds: string[] = [],
  remoteIsComplete = false,
  stamp?: () => number,
  /** Filled in with old id to new id for each child joined by name. */
  aliases: Record<string, string> = {},
): StoredChild[] {
  const gone = new Set(deletedIds);
  const remoteById = new Map(remote.filter((r) => !gone.has(r.id)).map((c) => [c.id, c]));
  const localIds = new Set(local.map((c) => c.id));
  const out: StoredChild[] = [];
  for (const c of local) {
    if (gone.has(c.id)) continue;
    let r = remoteById.get(c.id);
    if (!r && remoteIsComplete && c.synced) continue;
    if (!r && remoteIsComplete && !c.synced) {
      r = [...remoteById.values()].find((x) => !localIds.has(x.id) && nameKey(x.name) === nameKey(c.name));
      if (r) {
        aliases[c.id] = r.id;
        out.push(mergeChild({ ...c, id: r.id }, r, stamp));
        remoteById.delete(r.id);
        continue;
      }
    }
    out.push(r ? mergeChild(c, r, stamp) : c);
    remoteById.delete(c.id);
  }
  for (const r of remoteById.values()) out.push(r);
  return out;
}
