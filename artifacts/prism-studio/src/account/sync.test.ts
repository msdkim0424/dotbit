// Two devices, one parent account, a fake Supabase that keeps rows in memory and applies the
// same rule as the real RLS (a parent sees and changes only rows with their parent_id).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SkillState } from "../session/engine.ts";
import { loadDevice, removeChild, save, saveDevice, load } from "../session/store.ts";
import { syncOnce } from "./syncCore.ts";

type Row = Record<string, unknown>;
const KEYS: Record<string, string[]> = {
  children: ["id"],
  child_progress: ["child_id"],
  child_nights: ["child_id", "day"],
  child_notes: ["child_id", "ended_at"],
};

class FakeServer {
  tables: Record<string, Row[]> = { children: [], child_progress: [], child_nights: [], child_notes: [] };

  clientFor(uid: string | null): SupabaseClient {
    const server = this;
    const mine = (r: Row) => r.parent_id === uid;
    const done = <T>(data: T) => Promise.resolve({ data, error: null });
    const fail = (message: string) => Promise.resolve({ data: null, error: { message } });

    const from = (table: string) => ({
      select(_cols: string) {
        let rows = server.tables[table].filter(mine);
        const q = {
          gte(col: string, v: number) { rows = rows.filter((r) => (r[col] as number) >= v); return q; },
          order(col: string, o: { ascending: boolean }) {
            rows = [...rows].sort((a, b) => (String(a[col]) < String(b[col]) ? -1 : 1) * (o.ascending ? 1 : -1));
            return q;
          },
          limit(n: number) { rows = rows.slice(0, n); return q; },
          then(res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) {
            return done(structuredClone(rows)).then(res, rej);
          },
        };
        return q;
      },
      delete() {
        return {
          in(col: string, ids: string[]) {
            const doomed = server.tables[table].filter((r) => mine(r) && ids.includes(r[col] as string)).map((r) => r.id);
            server.tables[table] = server.tables[table].filter((r) => !doomed.includes(r.id));
            if (table === "children") {
              for (const t of ["child_progress", "child_nights", "child_notes"]) {
                server.tables[t] = server.tables[t].filter((r) => !doomed.includes(r.child_id));
              }
            }
            return done(null);
          },
        };
      },
      upsert(rows: Row[], opts: { onConflict: string; ignoreDuplicates?: boolean }) {
        const key = KEYS[table];
        assert.deepEqual(opts.onConflict.split(","), key, `onConflict for ${table}`);
        for (const row of rows) {
          if (row.parent_id !== uid) return fail("new row violates row-level security policy");
          if (table !== "children") {
            const child = server.tables.children.find((c) => c.id === row.child_id);
            if (!child || child.parent_id !== uid) return fail("violates foreign key constraint");
          }
          const at = server.tables[table].findIndex((r) => key.every((k) => String(r[k]) === String(row[k])));
          if (at === -1) server.tables[table].push({ ...row });
          else if (server.tables[table][at].parent_id !== uid) return fail("row-level security (USING expression)");
          else if (!opts.ignoreDuplicates) server.tables[table][at] = { ...server.tables[table][at], ...row };
        }
        return done(null);
      },
    });

    return {
      auth: { getSession: async () => ({ data: { session: uid ? { user: { id: uid } } : null } }) },
      from,
    } as unknown as SupabaseClient;
  }
}

class FakeStorage {
  map = new Map<string, string>();
  get length() { return this.map.size; }
  key(i: number) { return [...this.map.keys()][i] ?? null; }
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}
const on = (device: FakeStorage) => {
  (globalThis as { localStorage?: unknown }).localStorage = device;
};

const skill = (day: number, ok: boolean, step = -1): SkillState => ({ recent: [{ day, ok, finding: ok ? "knew-it" : "guess" }], level: 1, step, due: null });
const note = (day: number, at: string) => ({ headline: `Night ${day}`, points: [{ label: "Good", text: "x" }], day, at });

test("two devices and one parent end up with the same family, and nothing played is lost", async () => {
  const server = new FakeServer();
  const P = "parent-p";
  const ipad = new FakeStorage();
  const phone = new FakeStorage();

  // The iPad was used before accounts existed: an old one-child save.
  ipad.setItem("dotbit:ten-minutes:v1", JSON.stringify({
    child: { name: "Mina", buddy: "mochi" },
    progress: { count: skill(20800, true, 0) },
    nights: [20799, 20800],
    notes: [note(20800, "2026-12-22T20:00:00.000Z")],
  }));

  // The parent signs in on the iPad: the child goes up to the account.
  on(ipad);
  await syncOnce(server.clientFor(P));
  const mina = loadDevice().children[0];
  assert.equal(loadDevice().accountId, P);
  assert.equal(mina.synced, true);
  assert.equal(server.tables.children.length, 1);
  assert.equal(server.tables.child_nights.length, 2);
  assert.equal(server.tables.child_notes.length, 1);

  // Then on the phone: the same child, same id, same progress comes down.
  on(phone);
  await syncOnce(server.clientFor(P));
  assert.equal(load().child?.name, "Mina");
  assert.equal(loadDevice().children[0].id, mina.id);
  assert.deepEqual(load().progress, { count: skill(20800, true, 0) });

  // Both play offline on different nights.
  on(ipad);
  const a = load();
  save({ ...a, progress: { ...a.progress, count: skill(20812, true, 0) }, nights: [...a.nights, 20812], notes: [...a.notes, note(20812, "2026-12-24T20:00:00.000Z")] });
  on(phone);
  const b = load();
  save({ ...b, progress: { ...b.progress, count: skill(20813, false, -1) }, nights: [...b.nights, 20813], notes: [...b.notes, note(20813, "2026-12-25T20:00:00.000Z")] });

  on(ipad);
  await syncOnce(server.clientFor(P));
  on(phone);
  await syncOnce(server.clientFor(P));
  on(ipad);
  await syncOnce(server.clientFor(P));

  for (const device of [ipad, phone]) {
    on(device);
    const f = load();
    assert.deepEqual(f.nights, [20799, 20800, 20812, 20813]);
    assert.deepEqual(f.notes.map((n) => n.day), [20800, 20812, 20813]);
    // The later night is what the tutor knows now.
    assert.deepEqual(f.progress.count, skill(20813, false, -1));
  }
  assert.equal(server.tables.child_nights.length, 4);
  assert.equal(server.tables.child_notes.length, 3);
});

test("a child added on one device appears on the other; removed on one, removed on both", async () => {
  const server = new FakeServer();
  const P = "parent-p";
  const ipad = new FakeStorage();
  const phone = new FakeStorage();

  on(ipad);
  save({ child: { name: "Mina", buddy: "pip" }, progress: {}, nights: [], notes: [] });
  await syncOnce(server.clientFor(P));
  on(phone);
  await syncOnce(server.clientFor(P));

  // A second child, added on the phone.
  const d = loadDevice();
  saveDevice({ ...d, children: [...d.children, { id: "leo-id", name: "Leo", buddy: "bibo", progress: {}, nights: [], notes: [], updatedAt: new Date().toISOString() }] });
  await syncOnce(server.clientFor(P));
  on(ipad);
  await syncOnce(server.clientFor(P));
  assert.deepEqual(loadDevice().children.map((c) => c.name).sort(), ["Leo", "Mina"]);

  // Removed on the iPad...
  saveDevice(removeChild(loadDevice(), "leo-id"));
  await syncOnce(server.clientFor(P));
  assert.deepEqual(loadDevice().deletedIds, []);
  assert.equal(server.tables.children.length, 1);
  // ...and the phone, which still had Leo, lets him go instead of sending him back.
  on(phone);
  await syncOnce(server.clientFor(P));
  assert.deepEqual(loadDevice().children.map((c) => c.name), ["Mina"]);
  assert.equal(server.tables.children.length, 1);
});

test("a different parent signing in on a shared device sees only their own family", async () => {
  const server = new FakeServer();
  const ipad = new FakeStorage();
  on(ipad);
  save({ child: { name: "Mina", buddy: "pip" }, progress: {}, nights: [20800], notes: [] });
  await syncOnce(server.clientFor("parent-p"));

  await syncOnce(server.clientFor("parent-q"));
  assert.equal(loadDevice().accountId, "parent-q");
  assert.deepEqual(loadDevice().children, []);
  // Mina is still in her own parent's account, untouched.
  assert.equal(server.tables.children.filter((c) => c.parent_id === "parent-p").length, 1);
  assert.equal(server.tables.child_nights.length, 1);
});

test("signed out, a sync does nothing at all", async () => {
  const server = new FakeServer();
  const ipad = new FakeStorage();
  on(ipad);
  save({ child: { name: "Mina", buddy: "pip" }, progress: {}, nights: [20800], notes: [] });
  const before = ipad.getItem("dotbit:device:v2");
  await syncOnce(server.clientFor(null));
  assert.equal(ipad.getItem("dotbit:device:v2"), before);
  assert.equal(server.tables.children.length, 0);
});
