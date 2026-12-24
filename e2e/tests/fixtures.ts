// A stand-in for the Supabase project, served at the network layer (every request to https://*.supabase.co).
// The suite's dev server is built with VITE_SUPABASE_URL=https://e2e-stub.supabase.co, so nothing can reach
// the real project; any Supabase request the stub doesn't know is answered 501 and listed in `unknown`.
//
// One StubAccount per test holds the parents' families in memory, so two browser contexts ("two devices")
// signed in as the same parent see the same account.
import fs from "node:fs";
import { test as base, expect, type BrowserContext, type Page, type Route } from "@playwright/test";

export const STUB_HOST = "e2e-stub.supabase.co";
export const AUTH_KEY = "sb-e2e-stub-auth-token";

type Row = Record<string, any>;
interface Parent {
  id: string;
  email: string;
}

const b64url = (s: string) => Buffer.from(s).toString("base64url");
export function fakeJwt(user: Parent, expSeconds = 3600 * 24): string {
  const now = Math.floor(Date.now() / 1000);
  return [
    b64url(JSON.stringify({ alg: "HS256", typ: "JWT" })),
    b64url(JSON.stringify({ sub: user.id, email: user.email, role: "authenticated", aud: "authenticated", iat: now, exp: now + expSeconds })),
    b64url("e2e-signature"),
  ].join(".");
}

function userJson(p: Parent) {
  return {
    id: p.id, aud: "authenticated", role: "authenticated", email: p.email, email_confirmed_at: "2026-12-01T00:00:00Z",
    app_metadata: { provider: "email", providers: ["email"] }, user_metadata: {}, identities: [],
    created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z",
  };
}

export function sessionJson(p: Parent) {
  const expires_in = 3600 * 24;
  return {
    access_token: fakeJwt(p, expires_in),
    token_type: "bearer",
    expires_in,
    expires_at: Math.floor(Date.now() / 1000) + expires_in,
    refresh_token: `refresh-${p.id}`,
    user: userJson(p),
  };
}

export class StubAccount {
  parents = new Map<string, Parent>();
  children: Row[] = [];
  progress: Row[] = [];
  nights: Row[] = [];
  notes: Row[] = [];
  /** Every request: "GET /rest/v1/children", "POST /rest/v1/rpc/merge_child_progress", ... */
  log: string[] = [];
  unknown: string[] = [];
  otpEmails: string[] = [];
  deletedAccounts: string[] = [];
  /** true: every Supabase request fails as if the network were gone. */
  offline = false;
  /** Devices (browser contexts) whose network is off; see setOffline. */
  private offlineDevices = new WeakSet<BrowserContext>();

  /** Turns one device's network off or on: the browser's, and this stub's answers to it. */
  async setOffline(context: BrowserContext, off: boolean) {
    if (off) this.offlineDevices.add(context);
    else this.offlineDevices.delete(context);
    await context.setOffline(off);
  }

  parent(email = "parent@example.test"): Parent {
    for (const p of this.parents.values()) if (p.email === email) return p;
    const p = { id: `00000000-0000-4000-8000-${String(this.parents.size + 1).padStart(12, "0")}`, email };
    this.parents.set(p.id, p);
    return p;
  }

  family(parentId: string) {
    const kids = this.children.filter((c) => c.parent_id === parentId);
    const ids = new Set(kids.map((c) => c.id));
    return {
      children: kids,
      progress: this.progress.filter((r) => ids.has(r.child_id)),
      nights: this.nights.filter((r) => ids.has(r.child_id)),
      notes: this.notes.filter((r) => ids.has(r.child_id)),
    };
  }

  /** Signs a browser context in as this parent, the way a magic link would leave it (a stored session). */
  async signIn(context: BrowserContext, email = "parent@example.test") {
    const p = this.parent(email);
    await context.addInitScript(
      ([key, value]) => {
        if (sessionStorage.getItem("__signedIn")) return;
        sessionStorage.setItem("__signedIn", "1");
        localStorage.setItem(key, value);
      },
      [AUTH_KEY, JSON.stringify(sessionJson(p))] as const
    );
    return p;
  }

  async attach(context: BrowserContext) {
    await context.route(/^https:\/\/[^/]+\.supabase\.co\//, (route) => this.handle(route, context));
  }

  private who(route: Route): Parent | null {
    const auth = route.request().headers()["authorization"] ?? "";
    const token = auth.replace(/^Bearer /, "");
    try {
      const payload = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString());
      return this.parents.get(payload.sub) ?? null;
    } catch {
      return null;
    }
  }

  private async handle(route: Route, context: BrowserContext) {
    const req = route.request();
    const url = new URL(req.url());
    const key = `${req.method()} ${url.pathname}`;
    this.log.push(`${key}${url.search}`);
    if (url.hostname !== STUB_HOST) {
      this.unknown.push(`REAL HOST ${req.url()}`);
      return route.abort("blockedbyclient");
    }
    if (this.offline || this.offlineDevices.has(context)) return route.abort("internetdisconnected");
    const json = (status: number, body: unknown) =>
      route.fulfill({ status, contentType: "application/json", headers: cors, body: body === undefined ? "" : JSON.stringify(body) });
    if (req.method() === "OPTIONS") return route.fulfill({ status: 200, headers: cors, body: "" });
    const user = this.who(route);
    const body = (() => {
      try {
        return req.postDataJSON();
      } catch {
        return null;
      }
    })();

    // --- Auth
    if (key === "POST /auth/v1/otp") {
      this.otpEmails.push(body?.email);
      return json(200, {});
    }
    if (key === "POST /auth/v1/logout") return route.fulfill({ status: 204, headers: cors, body: "" });
    if (key === "GET /auth/v1/user") return user ? json(200, userJson(user)) : json(401, { message: "no user" });
    if (key === "POST /auth/v1/token") {
      const id = String(body?.refresh_token ?? "").replace(/^refresh-/, "");
      const p = this.parents.get(id);
      return p ? json(200, sessionJson(p)) : json(400, { error: "invalid_grant" });
    }

    // --- Database (row level security: a parent sees only their own family)
    const m = url.pathname.match(/^\/rest\/v1\/(rpc\/)?([a-z_]+)$/);
    if (!m) {
      this.unknown.push(key);
      return json(501, { message: `stub doesn't know ${key}` });
    }
    const [, rpc, name] = m;
    if (!user) return json(401, { message: "JWT required" });
    const mine = this.family(user.id);
    const childIds = new Set(mine.children.map((c) => c.id));

    if (rpc) {
      if (name === "merge_child_progress") {
        if (!childIds.has(body.p_child_id)) return json(403, { code: "42501", message: "not your child" });
        let row = this.progress.find((r) => r.child_id === body.p_child_id);
        if (!row) this.progress.push((row = { child_id: body.p_child_id, progress: {}, revs: {} }));
        for (const [skill, state] of Object.entries(body.p_progress ?? {})) {
          const rev = Number(body.p_revs?.[skill] ?? 0);
          if (rev > Number(row.revs[skill] ?? 0)) {
            row.progress[skill] = state;
            row.revs[skill] = rev;
          }
        }
        return route.fulfill({ status: 204, headers: cors, body: "" });
      }
      if (name === "delete_my_family_data" || name === "delete_my_account") {
        this.children = this.children.filter((c) => c.parent_id !== user.id);
        this.progress = this.progress.filter((r) => !childIds.has(r.child_id));
        this.nights = this.nights.filter((r) => !childIds.has(r.child_id));
        this.notes = this.notes.filter((r) => !childIds.has(r.child_id));
        if (name === "delete_my_account") {
          this.parents.delete(user.id);
          this.deletedAccounts.push(user.email);
        }
        return route.fulfill({ status: 204, headers: cors, body: "" });
      }
      this.unknown.push(key);
      return json(501, { message: `stub doesn't know rpc ${name}` });
    }

    const tables: Record<string, { rows: () => Row[]; set: (rows: Row[]) => void; keys: string[]; mineOnly: (r: Row) => boolean }> = {
      children: { rows: () => this.children, set: (r) => (this.children = r), keys: ["id"], mineOnly: (r) => r.parent_id === user.id },
      child_progress: { rows: () => this.progress, set: (r) => (this.progress = r), keys: ["child_id"], mineOnly: (r) => childIds.has(r.child_id) },
      child_nights: { rows: () => this.nights, set: (r) => (this.nights = r), keys: ["child_id", "day"], mineOnly: (r) => childIds.has(r.child_id) },
      child_notes: { rows: () => this.notes, set: (r) => (this.notes = r), keys: ["child_id", "ended_at"], mineOnly: (r) => childIds.has(r.child_id) },
    };
    const t = tables[name];
    if (!t) {
      this.unknown.push(key);
      return json(501, { message: `stub doesn't know table ${name}` });
    }
    const filters = [...url.searchParams.entries()].filter(([k]) => !["select", "order", "limit", "on_conflict", "columns", "offset"].includes(k));
    const match = (r: Row) =>
      filters.every(([col, expr]) => {
        const [op, ...rest] = expr.split(".");
        const val = rest.join(".");
        if (op === "eq") return String(r[col]) === val;
        if (op === "gte") return Number(r[col]) >= Number(val);
        if (op === "in") return val.replace(/^\(|\)$/g, "").split(",").map((x) => x.replace(/^"|"$/g, "")).includes(String(r[col]));
        this.unknown.push(`filter ${col}=${expr}`);
        return true;
      });

    if (req.method() === "GET" || req.method() === "HEAD") {
      let rows = t.rows().filter(t.mineOnly).filter(match);
      const order = url.searchParams.get("order");
      if (order) {
        const [col, dir] = order.split(".");
        rows = [...rows].sort((a, b) => (a[col] < b[col] ? -1 : a[col] > b[col] ? 1 : 0) * (dir === "desc" ? -1 : 1));
      }
      const limit = Number(url.searchParams.get("limit") ?? 0);
      if (limit) rows = rows.slice(0, limit);
      return json(200, structuredClone(rows));
    }
    if (req.method() === "POST") {
      const prefer = req.headers()["prefer"] ?? "";
      const incoming: Row[] = Array.isArray(body) ? body : [body];
      for (const row of incoming) {
        if (name === "children" && row.parent_id !== user.id) return json(403, { code: "42501", message: "row level security" });
        if (name !== "children") {
          // Child rows must point at a child of this parent (it may have been inserted earlier in this sync).
          const kids = new Set(this.children.filter((c) => c.parent_id === user.id).map((c) => c.id));
          if (!kids.has(row.child_id)) return json(403, { code: "42501", message: "row level security" });
        }
        if (name === "children" && this.family(user.id).children.length >= 10 && !this.children.some((c) => c.id === row.id)) {
          return json(400, { code: "P0001", message: "A family can have up to 10 children." });
        }
        const at = t.rows().findIndex((r) => t.keys.every((k) => String(r[k]) === String(row[k])));
        if (at === -1) t.set([...t.rows(), { ...row }]);
        else if (!prefer.includes("ignore-duplicates")) t.rows()[at] = { ...t.rows()[at], ...row };
      }
      return route.fulfill({ status: 201, headers: cors, body: "" });
    }
    if (req.method() === "DELETE") {
      const keep = t.rows().filter((r) => !(t.mineOnly(r) && match(r)));
      const gone = new Set(t.rows().filter((r) => !keep.includes(r)).map((r) => r.id));
      t.set(keep);
      if (name === "children") {
        // ON DELETE CASCADE
        this.progress = this.progress.filter((r) => !gone.has(r.child_id));
        this.nights = this.nights.filter((r) => !gone.has(r.child_id));
        this.notes = this.notes.filter((r) => !gone.has(r.child_id));
      }
      return route.fulfill({ status: 204, headers: cors, body: "" });
    }
    this.unknown.push(key);
    return json(501, { message: `stub doesn't know ${key}` });
  }
}

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS",
  "access-control-expose-headers": "*",
};

/**
 * Every test gets `account`: the stub is attached to the default context, and to any context made with
 * `newDevice()`. After the test, any Supabase request the stub didn't know fails the test.
 */
export const test = base.extend<{ account: StubAccount; newDevice: () => Promise<{ context: BrowserContext; page: Page }> }>({
  // auto: every test in the suite runs behind the stub, signed out unless it signs in.
  account: [
    async ({ context }, use) => {
      const account = new StubAccount();
      await account.attach(context);
      await use(account);
      // On failure, keep what the app sent the stub and what the stub ended up holding.
      if (test.info().status !== test.info().expectedStatus) {
        const dump = JSON.stringify({ log: account.log, children: account.children, progress: account.progress, nights: account.nights, notes: account.notes, parents: [...account.parents.values()] }, null, 2);
        fs.writeFileSync(test.info().outputPath("supabase-stub.json"), dump);
      }
      expect(account.unknown, "Supabase requests the stub didn't recognise").toEqual([]);
    },
    { auto: true },
  ],
  newDevice: async ({ browser, account, contextOptions }, use) => {
    const made: BrowserContext[] = [];
    await use(async () => {
      const context = await browser.newContext(contextOptions);
      made.push(context);
      await account.attach(context);
      return { context, page: await context.newPage() };
    });
    for (const c of made) await c.close();
  },
});
export { expect };
