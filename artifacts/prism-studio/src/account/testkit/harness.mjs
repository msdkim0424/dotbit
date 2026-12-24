// Shared fakes for the account tests.
//   FakeServer: rows in memory, the same per-parent rule as the RLS policies, the same triggers and
//     functions as the migration (stamped profile edits, server-side progress merge, 10 children),
//     answers asynchronously like a network, with hooks to run other events mid-request.
//   FakeStorage + onDevice: a localStorage per "device", chosen per async call chain.
// Call loadApp() to import account/api.ts with the Supabase client swapped for this server.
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

  clientFor(uid, email = `${uid}@example.com`) {
    const server = this;
    if (uid) server.users.add(uid);
    const mine = (r) => r.parent_id === uid;
    const hook = async (name) => {
      server.calls.push(name);
      await tick();
      await server.hooks[name]?.();
      if (server.offline) throw new TypeError("Failed to fetch");
    };
    const from = (table) => ({
      select() {
        const filters = [];
        const q = {
          gte(col, v) { filters.push((rows) => rows.filter((r) => r[col] >= v)); return q; },
          order(col, o) { filters.push((rows) => [...rows].sort((a, b) => (String(a[col]) < String(b[col]) ? -1 : 1) * (o.ascending ? 1 : -1))); return q; },
          limit(n) { filters.push((rows) => rows.slice(0, n)); return q; },
          then(res, rej) {
            return (async () => {
              await hook(`select:${table}`);
              let rows = server.tables[table].filter(mine);
              for (const f of filters) rows = f(rows);
              return { data: structuredClone(rows), error: null };
            })().then(res, rej);
          },
        };
        return q;
      },
      delete() {
        return {
          async in(col, ids) {
            await hook(`delete:${table}`);
            const doomed = server.tables[table].filter((r) => mine(r) && ids.includes(r[col])).map((r) => r.id);
            server.tables[table] = server.tables[table].filter((r) => !doomed.includes(r.id));
            for (const t of ["child_progress", "child_nights", "child_notes"]) server.tables[t] = server.tables[t].filter((r) => !doomed.includes(r.child_id));
            return { data: null, error: null };
          },
        };
      },
      async upsert(rows, opts) {
        await hook(`upsert:${table}`);
        const key = KEYS[table];
        // One statement: everything is checked first, like Postgres.
        let added = 0;
        for (const row of rows) {
          if (row.parent_id !== uid) return { data: null, error: { message: "new row violates row-level security policy", code: "42501" } };
          if (server.rejectRow(table, row)) return refuse(`new row for relation "${table}" violates check constraint`);
          if (table !== "children") {
            const child = server.tables.children.find((c) => c.id === row.child_id);
            if (!child || child.parent_id !== uid) return { data: null, error: { message: "violates foreign key constraint", code: "23503" } };
          }
          const at = server.tables[table].findIndex((r) => key.every((k) => String(r[k]) === String(row[k])));
          if (at !== -1 && server.tables[table][at].parent_id !== uid) return { data: null, error: { message: "row-level security (USING expression)", code: "42501" } };
          if (at === -1) added++;
        }
        if (table === "children" && server.tables.children.filter(mine).length + added > 10) {
          return { data: null, error: { message: "A family can have at most 10 children.", code: "23514" } };
        }
        for (const row of rows) {
          const at = server.tables[table].findIndex((r) => key.every((k) => String(r[k]) === String(row[k])));
          if (at === -1) server.tables[table].push({ ...row });
          else if (!opts.ignoreDuplicates) {
            const old = server.tables[table][at];
            // The children trigger: an older profile edit keeps what is there.
            if (table === "children" && Number(row.profile_rev) < Number(old.profile_rev)) continue;
            server.tables[table][at] = { ...old, ...row };
          }
        }
        return { data: null, error: null };
      },
    });
    return {
      auth: { getSession: async () => ({ data: { session: uid ? { user: { id: uid, email } } : null } }) },
      from,
      rpc: async (name, args) => {
        await hook(`rpc:${name}`);
        if (name === "delete_my_family_data") server.wipe(uid);
        else if (name === "delete_my_account") { server.wipe(uid); server.users.delete(uid); }
        else if (name === "merge_child_progress") {
          const child = server.tables.children.find((c) => c.id === args.p_child_id);
          if (!child || child.parent_id !== uid) return { data: null, error: { message: "no such child", code: "P0002" } };
          let row = server.tables.child_progress.find((r) => r.child_id === args.p_child_id);
          if (!row) server.tables.child_progress.push((row = { child_id: args.p_child_id, parent_id: uid, progress: {}, revs: {} }));
          for (const k of Object.keys(args.p_progress)) {
            const incoming = args.p_revs[k] ?? 0;
            if (incoming > (row.revs[k] ?? -1)) {
              row.progress = { ...row.progress, [k]: structuredClone(args.p_progress[k]) };
              row.revs = { ...row.revs, [k]: incoming };
            }
          }
        }
        return { data: null, error: null };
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
/** Imports account/api.ts and account/sync.ts with the Supabase client swapped for the stub. */
export async function loadApp() {
  if (!registered) {
    register("./hooks.mjs", import.meta.url);
    registered = true;
  }
  const api = await import("../api.ts");
  const sync = await import("../sync.ts");
  return { api, sync };
}
/** What onAuthStateChange would report after signing in (or out, with null). */
export function signIn(server, uid) {
  globalThis.__client = server.clientFor(uid);
  globalThis.__authCb?.(uid ? "SIGNED_IN" : "SIGNED_OUT", uid ? { user: { id: uid, email: `${uid}@example.com` } } : null);
}
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
