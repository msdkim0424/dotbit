// How two copies of a child (this device and the parent's account) become one.
// Pure, so it can be tested. The rules:
//   - Nights and notes are only ever added: the union of both sides, nothing dropped.
//   - Each skill keeps the copy that saw the child most recently; if both saw the same day,
//     the one with more evidence, then the one further along. Both sides pick the same copy,
//     so two devices settle on one answer.
//   - Name, buddy and birth year: the newest edit wins.
import type { Progress, SkillId, SkillState } from "../session/engine.ts";
import type { SavedNote, StoredChild } from "../session/store.ts";

const lastDay = (s: SkillState): number => s.recent.reduce((max, e) => Math.max(max, e.day), -Infinity);

function compareSkill(a: SkillState, b: SkillState): number {
  return (
    lastDay(a) - lastDay(b) ||
    a.recent.length - b.recent.length ||
    a.step - b.step ||
    a.level - b.level ||
    // Same on every count: any fixed order, so both devices agree.
    (JSON.stringify(a) < JSON.stringify(b) ? -1 : JSON.stringify(a) > JSON.stringify(b) ? 1 : 0)
  );
}

export function mergeSkill(a: SkillState | undefined, b: SkillState | undefined): SkillState | undefined {
  if (!a) return b;
  if (!b) return a;
  return compareSkill(a, b) >= 0 ? a : b;
}

export function mergeProgress(a: Progress, b: Progress): Progress {
  const out: Progress = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)]) as Set<SkillId>) {
    const s = mergeSkill(a[key], b[key]);
    if (s) out[key] = s;
  }
  return out;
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
  // This device's copy first, so its wording is kept when both have the note.
  for (const n of [...a, ...b]) {
    const k = noteKey(n);
    if (!byKey.has(k)) byKey.set(k, { ...n, at: k });
  }
  return [...byKey.values()].sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : 0));
}

export function mergeChild(local: StoredChild, remote: StoredChild): StoredChild {
  const profile = Date.parse(remote.updatedAt) > Date.parse(local.updatedAt) ? remote : local;
  return {
    id: local.id,
    name: profile.name,
    buddy: profile.buddy,
    ...(profile.birthYear !== undefined ? { birthYear: profile.birthYear } : {}),
    updatedAt: profile.updatedAt,
    progress: mergeProgress(local.progress, remote.progress),
    nights: mergeNights(local.nights, remote.nights),
    notes: mergeNotes(local.notes, remote.notes),
    ...(local.synced || remote.synced ? { synced: true } : {}),
  };
}

/**
 * The whole family: every child on either side, except ones this device removed
 * (their removal is sent to the account before the next pull).
 *
 * remoteIsComplete: `remote` is the whole family as the account has it now. Then a child that
 * was synced before and is missing from it was removed on another device, and goes here too.
 */
export function mergeChildren(
  local: StoredChild[],
  remote: StoredChild[],
  deletedIds: string[] = [],
  remoteIsComplete = false,
): StoredChild[] {
  const gone = new Set(deletedIds);
  const remoteById = new Map(remote.map((c) => [c.id, c]));
  const out: StoredChild[] = [];
  for (const c of local) {
    if (gone.has(c.id)) continue;
    const r = remoteById.get(c.id);
    if (!r && remoteIsComplete && c.synced) continue;
    out.push(r ? mergeChild(c, r) : c);
    remoteById.delete(c.id);
  }
  for (const r of remoteById.values()) if (!gone.has(r.id)) out.push(r);
  return out;
}
