// One sync pass between this device's save and a parent's account. Takes the Supabase client
// as an argument so tests can hand it a fake server (account/sync.test.ts).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SpeciesKey } from "../lib/supabase";
import type { Progress } from "../session/engine.ts";
import { loadDevice, saveDevice, type Device, type SavedNote, type StoredChild } from "../session/store.ts";
import { mergeChildren, noteKey } from "./merge.ts";

export interface ChildRow { id: string; name: string; buddy: string; birth_year: number | null; updated_at: string }
export interface ProgressRow { child_id: string; progress: Progress }
export interface NightRow { child_id: string; day: number }
export interface NoteRow { child_id: string; day: number; ended_at: string; headline: string; points: SavedNote["points"] }

/** How far back a pull reaches. Older nights and notes stay in the account; the device doesn't need them. */
const PULL_DAYS = 400;
const PULL_NOTES = 1000;

export async function syncOnce(supabase: SupabaseClient, onStart: () => void = () => {}): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) return;
  onStart();

  let device = loadDevice();
  if (device.accountId && device.accountId !== user.id) {
    // These children belong to the parent who used this device before. They are in that
    // parent's account; this parent's family is pulled below.
    device = { ...device, children: [], activeId: null, deletedIds: [] };
  }

  // 1. Removals made on this device.
  if (device.deletedIds.length) {
    const { error } = await supabase.from("children").delete().in("id", device.deletedIds);
    if (error) throw error;
  }
  const sentDeletes = device.deletedIds;

  // 2. Pull the family.
  const since = today() - PULL_DAYS;
  const [kids, progress, nights, notes] = await Promise.all([
    supabase.from("children").select("id, name, buddy, birth_year, updated_at"),
    supabase.from("child_progress").select("child_id, progress"),
    supabase.from("child_nights").select("child_id, day").gte("day", since),
    supabase.from("child_notes").select("child_id, day, ended_at, headline, points")
      .order("ended_at", { ascending: false }).limit(PULL_NOTES),
  ]);
  for (const r of [kids, progress, nights, notes]) if (r.error) throw r.error;
  const remote = toChildren(
    (kids.data ?? []) as ChildRow[],
    (progress.data ?? []) as ProgressRow[],
    (nights.data ?? []) as NightRow[],
    (notes.data ?? []) as NoteRow[],
  );

  // 3. Merge, then push what the account doesn't have yet. A child this device synced before
  //    that the account no longer has was removed on another device: it goes here too.
  const merged = mergeChildren(device.children, remote, sentDeletes, true).map((c) => ({ ...c, synced: true }));
  const keptIds = new Set(merged.map((c) => c.id));
  const removedElsewhere = new Set(device.children.filter((c) => c.synced && !keptIds.has(c.id)).map((c) => c.id));
  await push(supabase, user.id, merged, remote);

  // 4. Save on the device. Anything saved while we were talking to the server is merged in, not lost.
  const now = loadDevice();
  const otherParent = now.accountId !== null && now.accountId !== user.id;
  const stillLocal = otherParent ? [] : now.children.filter((c) => !removedElsewhere.has(c.id));
  const stillDeleted = otherParent ? [] : now.deletedIds.filter((id) => !sentDeletes.includes(id));
  const latest = mergeChildren(stillLocal, merged, stillDeleted);
  const next: Device = {
    version: 2,
    accountId: user.id,
    children: latest,
    activeId: latest.some((c) => c.id === now.activeId) ? now.activeId : latest[0]?.id ?? null,
    deletedIds: stillDeleted,
  };
  saveDevice(next, { quiet: true });
}

async function push(supabase: SupabaseClient, parentId: string, merged: StoredChild[], remote: StoredChild[]): Promise<void> {
  if (!merged.length) return;
  const remoteById = new Map(remote.map((c) => [c.id, c]));

  const profiles = merged.filter((c) => {
    const r = remoteById.get(c.id);
    return !r || r.name !== c.name || r.buddy !== c.buddy || r.birthYear !== c.birthYear;
  });
  if (profiles.length) {
    const { error } = await supabase.from("children").upsert(
      profiles.map((c) => ({
        id: c.id,
        parent_id: parentId,
        name: c.name.trim().slice(0, 40) || "Friend",
        buddy: c.buddy,
        birth_year: c.birthYear ?? null,
        updated_at: c.updatedAt,
      })),
      { onConflict: "id" },
    );
    if (error) throw error;
  }

  const progressRows = merged
    .filter((c) => JSON.stringify(c.progress) !== JSON.stringify(remoteById.get(c.id)?.progress ?? null))
    .map((c) => ({ child_id: c.id, parent_id: parentId, progress: c.progress, updated_at: new Date().toISOString() }));
  // Note: JSON.stringify can see a difference that isn't one (key order after a round trip);
  // the cost is one extra write, never a lost change.

  const nightRows = merged.flatMap((c) => {
    const have = new Set(remoteById.get(c.id)?.nights ?? []);
    return c.nights.filter((d) => !have.has(d)).map((day) => ({ child_id: c.id, parent_id: parentId, day }));
  });

  const noteRows = merged.flatMap((c) => {
    const have = new Set((remoteById.get(c.id)?.notes ?? []).map(noteKey));
    return c.notes
      .filter((n) => !have.has(noteKey(n)))
      .map((n) => ({
        child_id: c.id,
        parent_id: parentId,
        day: n.day,
        ended_at: noteKey(n),
        headline: n.headline.slice(0, 400),
        points: n.points,
      }));
  });

  const writes = [
    progressRows.length ? supabase.from("child_progress").upsert(progressRows, { onConflict: "child_id" }) : null,
    nightRows.length ? supabase.from("child_nights").upsert(nightRows, { onConflict: "child_id,day", ignoreDuplicates: true }) : null,
    noteRows.length ? supabase.from("child_notes").upsert(noteRows, { onConflict: "child_id,ended_at", ignoreDuplicates: true }) : null,
  ];
  for (const r of await Promise.all(writes)) if (r?.error) throw r.error;
}

export function toChildren(kids: ChildRow[], progress: ProgressRow[], nights: NightRow[], notes: NoteRow[]): StoredChild[] {
  return kids.map((k) => ({
    id: k.id,
    name: k.name,
    buddy: k.buddy as SpeciesKey,
    ...(k.birth_year !== null ? { birthYear: k.birth_year } : {}),
    updatedAt: k.updated_at,
    synced: true,
    progress: progress.find((p) => p.child_id === k.id)?.progress ?? {},
    nights: nights.filter((n) => n.child_id === k.id).map((n) => n.day).sort((a, b) => a - b),
    notes: notes
      .filter((n) => n.child_id === k.id)
      .map((n) => ({ headline: n.headline, points: n.points, day: n.day, at: noteKey({ at: n.ended_at }) }))
      .sort((a, b) => (a.at < b.at ? -1 : 1)),
  }));
}

function today(): number {
  const d = new Date();
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
}
