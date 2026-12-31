// Shared fakes for the account tests.
//   FakeServer: rows in memory, the same rules as the API server (artifacts/api-server/src/routes/family.ts):
//     only the signed-in parent's rows, stamped profile edits, progress merged skill by skill, 10 children,
//     answers asynchronously like a network, with hooks to run other events mid-request.
//   FakeStorage + onDevice: a localStorage per "device", chosen per async call chain.
// Call loadApp() to import account/api.ts with the account server (account/server.ts) swapped for this one.
import { AsyncLocalStorage } from "node:async_hooks";
import { register } from "node:module";

export class FakeStorage {
  map = new Map();
  failWrites = false;
  get length() { return this.map.size; }
  key(i) { return [...this.map.keys()][i] ?? null; }
  getItem(k) { return this.map.get(k) ?? null; }
  setItem(k, v) { if (this.failWrites) throw new Error("QuotaExceededError"); this.map.set(k, String(v)); }
  removeItem(k) { this.map.delete(k); }
}

const als = new AsyncLocalStorage();
let fallback = new FakeStorage();
globalThis.localStorage = new Proxy({}, {
  get(_t, p) {
    const s = als.getStore() ?? fallback;
    const v = s[p];
    return typeof v === "function" ? v.bind(s) : v;
  },
});
/** Run fn with `storage` as this device's localStorage (also across its awaits). */
export const onDevice = (storage, fn) => als.run(storage, fn);
export const useDevice = (storage) => { fallback = storage; };

const KEYS = { children: ["id"], child_progress: ["child_id"], child_nights: ["child_id", "day"], child_notes: ["child_id", "ended_at"] };
const tick = () => new Promise((r) => setImmediate(r));
const refuse = (message) => ({ data: null, error: { message, code: "23514" } });

export class FakeServer {
  tables = { children: [], child_progress: [], child_nights: [], child_notes: [] };
  users = new Set();
  calls = [];
  /** hooks[`${op}:${table}`] runs before that request is answered (to interleave other events). */
  hooks = {};
  /** Make a row fail its checks, like a constraint would. */
  rejectRow = () => false;
  offline = false;

  wipe(uid) {
    for (const t of Object.keys(this.tables)) this.tables[t] = this.tables[t].filter((r) => r.parent_id !== uid);
  }

  /** An AccountServer (account/server.ts) signed in as uid, talking to this server. */
  clientFor(uid, email = `${uid}@example.com`) {
    const server = this;
    if (uid) server.users.add(uid);
    const mine = (r) => r.parent_id === uid;
    const ok = { data: null, error: null };
    const hook = async (name) => {
      server.calls.push(name);
      await tick();
      await server.hooks[name]?.();
      if (server.offline) throw new TypeError("Failed to fetch");
    };
    const select = async (table, filter = (rows) => rows) => {
      await hook(`select:${table}`);
      return structuredClone(filter(server.tables[table].filter(mine)));
    };
    // One request: everything is checked first, then written (the API server's transaction).
    const insert = async (table, incoming, { update }) => {
      await hook(`upsert:${table}`);
      const key = KEYS[table];
      const rows = incoming.map((r) => ({ ...r, parent_id: uid }));
      let added = 0;
      for (const row of rows) {
        if (server.rejectRow(table, row)) return refuse(`a ${table} row didn't pass its checks`);
        if (table !== "children") {
          const child = server.tables.children.find((c) => c.id === row.child_id);
          if (!child || child.parent_id !== uid) return { data: null, error: { message: "A row points at a child that isn't in this family.", code: "23503" } };
        }
        const at = server.tables[table].findIndex((r) => key.every((k) => String(r[k]) === String(row[k])));
        if (at !== -1 && server.tables[table][at].parent_id !== uid) return { data: null, error: { message: "That child belongs to another family.", code: "42501" } };
        if (at === -1) added++;
      }
      if (table === "children" && server.tables.children.filter(mine).length + added > 10) {
        return refuse("A family can have at most 10 children.");
      }
      for (const row of rows) {
        const at = server.tables[table].findIndex((r) => key.every((k) => String(r[k]) === String(row[k])));
        if (at === -1) server.tables[table].push({ ...row });
        else if (update) {
          const old = server.tables[table][at];
          // An older profile edit keeps what is there.
          if (table === "children" && Number(row.profile_rev) < Number(old.profile_rev)) continue;
          server.tables[table][at] = { ...old, ...row };
        } else if (table === "child_nights") server.tables[table][at].bead ??= row.bead ?? null;
      }
      return ok;
    };
    const dropChildren = (ids) => {
      const doomed = server.tables.children.filter((r) => mine(r) && ids.includes(r.id)).map((r) => r.id);
      server.tables.children = server.tables.children.filter((r) => !doomed.includes(r.id));
      for (const t of ["child_progress", "child_nights", "child_notes"]) server.tables[t] = server.tables[t].filter((r) => !doomed.includes(r.child_id));
    };
    return {
      account: () => (uid ? { id: uid, email } : null),
      async pull(since, notes) {
        const [children, progress, nights, noteRows] = await Promise.all([
          select("children", (rows) => rows.map(({ id, name, buddy, profile_rev }) => ({ id, name, buddy, profile_rev }))),
          select("child_progress", (rows) => rows.map(({ child_id, progress, revs }) => ({ child_id, progress, revs }))),
          select("child_nights", (rows) => rows.filter((r) => r.day >= since).map(({ child_id, day, bead = null }) => ({ child_id, day, bead }))),
          select("child_notes", (rows) => [...rows]
            .sort((a, b) => (String(a.ended_at) < String(b.ended_at) ? 1 : -1))
            .slice(0, notes)
            .map(({ child_id, day, ended_at, headline, points }) => ({ child_id, day, ended_at, headline, points }))),
        ]);
        return { data: { children, progress, nights, notes: noteRows }, error: null };
      },
      upsertChildren: (rows) => insert("children", rows, { update: true }),
      addNights: (rows) => insert("child_nights", rows, { update: false }),
      addNotes: (rows) => insert("child_notes", rows, { update: false }),
      async mergeProgress(childId, progress, revs) {
        await hook("rpc:merge_child_progress");
        const child = server.tables.children.find((c) => c.id === childId);
        if (!child || child.parent_id !== uid) return { data: null, error: { message: "No such child.", code: "P0002" } };
        let row = server.tables.child_progress.find((r) => r.child_id === childId);
        if (!row) server.tables.child_progress.push((row = { child_id: childId, parent_id: uid, progress: {}, revs: {} }));
        for (const k of Object.keys(progress)) {
          const incoming = revs[k] ?? 0;
          if (incoming > (row.revs[k] ?? -1)) {
            row.progress = { ...row.progress, [k]: structuredClone(progress[k]) };
            row.revs = { ...row.revs, [k]: incoming };
          }
        }
        return ok;
      },
      async deleteChildren(ids) {
        await hook("delete:children");
        dropChildren(ids);
        return ok;
      },
      async wipeFamily() {
        await hook("rpc:delete_my_family_data");
        server.wipe(uid);
        return ok;
      },
      async deleteAccount() {
        await hook("rpc:delete_my_account");
        server.wipe(uid);
        server.users.delete(uid);
        return ok;
      },
    };
  }
}

export const skill = (day, ok, step = -1, level = 1, n = 1) => ({
  recent: Array.from({ length: n }, (_, i) => ({ day: i === n - 1 ? day : day - (n - 1 - i), ok: i === n - 1 ? ok : true, finding: ok ? "knew-it" : "guess" })),
  level, step, due: null,
});
export const note = (day, at) => ({ headline: `Night ${day}`, points: [{ label: "Good", text: "x" }], day, at });

let registered = false;
/** Imports account/api.ts and account/sync.ts with account/server.ts swapped for the stub. */
export async function loadApp() {
  if (!registered) {
    register("./hooks.mjs", import.meta.url);
    registered = true;
  }
  const api = await import("../api.ts");
  const sync = await import("../sync.ts");
  return { api, sync };
}
/** What account/server.ts would report after signing in (or out, with null). */
export function signIn(server, uid) {
  globalThis.__client = server.clientFor(uid);
  globalThis.__authCb?.(uid ? { id: uid, email: `${uid}@example.com` } : null);
}
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
