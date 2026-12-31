// A stand-in for FiveStudy Kids' API server (artifacts/api-server), served at the network layer: every
// request to /api/* on any host is answered here from memory, so no test needs the server or a database.
// Any /api request the stub doesn't know is answered 501 and listed in `unknown`. The real server is
// tested on its own against Postgres (artifacts/api-server/test).
//
// One StubAccount per test holds the parents' families in memory, so two browser contexts ("two devices")
// signed in as the same parent see the same account.
import fs from "node:fs";
import { test as base, expect, type BrowserContext, type Page, type Route } from "@playwright/test";

/** What the page keeps about who is signed in (src/account/server.ts ACCOUNT_KEY). */
export const AUTH_KEY = "dotbit:account:v1";
export const COOKIE = "fsk_session";
/** The one the page can read: it says there is a session (api-server lib/auth.ts). */
const HERE = "fsk_here";

type Row = Record<string, any>;
interface Parent {
  id: string;
  email: string;
}

const refusal = (code: string, message: string) => ({ error: { code, message } });

/**
 * Runs in every page before the app: nothing a test plays reaches the speakers. Chrome also has --mute-audio, but
 * WebKit has no such switch, and these run on someone's Mac. Sounds still start, run and end on time.
 */
function silence() {
  if (typeof AudioNode !== "undefined") {
    const connect = AudioNode.prototype.connect as (this: AudioNode, to: AudioNode | AudioParam, ...rest: number[]) => unknown;
    const silent = new WeakMap<BaseAudioContext, GainNode>();
    AudioNode.prototype.connect = function (this: AudioNode, to: AudioNode | AudioParam, ...rest: number[]) {
      if (!(to instanceof AudioDestinationNode)) return connect.call(this, to, ...rest);
      let gain = silent.get(to.context);
      if (!gain) {
        gain = to.context.createGain();
        gain.gain.value = 0;
        connect.call(gain, to);
        silent.set(to.context, gain);
      }
      connect.call(this, gain, ...rest);
      return to;
    } as typeof AudioNode.prototype.connect;
  }
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    this.muted = true;
    return play.call(this);
  };
  // Specs use fakeSpeech; this is for a page that forgot to.
  if ("speechSynthesis" in window) {
    Object.getPrototypeOf(window.speechSynthesis).speak = (u: SpeechSynthesisUtterance) => {
      setTimeout(() => u.dispatchEvent(new Event("end")), 0);
    };
  }
}

export class StubAccount {
  parents = new Map<string, Parent>();
  children: Row[] = [];
  progress: Row[] = [];
  nights: Row[] = [];
  notes: Row[] = [];
  /** Every request: "GET /api/family?since=...", "POST /api/family/progress", ... */
  log: string[] = [];
  unknown: string[] = [];
  /** Addresses a sign-in link was asked for. */
  linkEmails: string[] = [];
  deletedAccounts: string[] = [];
  /** Session cookie value -> parent id. */
  private sessions = new Map<string, string>();
  /** Sign-in link token -> email. */
  private links = new Map<string, string>();
  /** Email -> the code in the newest email sent there. */
  codes = new Map<string, string>();
  private n = 0;
  /** true: every API request fails as if the network were gone. */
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

  /** A sign-in link's token for this address, as the email would carry it (/parent#signin=TOKEN). */
  issueLink(email = "parent@example.test"): string {
    const token = `link-${++this.n}-${"x".repeat(24)}`;
    this.links.set(token, email);
    this.codes.set(email, String(246_000 + this.n));
    return token;
  }

  private startSession(p: Parent): string {
    const token = `session-${p.id}-${++this.n}`;
    this.sessions.set(token, p.id);
    return token;
  }

  /** Signs a browser context in as this parent, the way a sign-in link would leave it (cookie + the page's note). */
  async signIn(context: BrowserContext, email = "parent@example.test") {
    const p = this.parent(email);
    await this.setCookie(context, this.startSession(p));
    await context.addInitScript(
      ([key, value]) => {
        if (sessionStorage.getItem("__signedIn")) return;
        sessionStorage.setItem("__signedIn", "1");
        localStorage.setItem(key, value);
      },
      [AUTH_KEY, JSON.stringify({ id: p.id, email: p.email })] as const,
    );
    return p;
  }

  async attach(context: BrowserContext) {
    await context.addInitScript(silence);
    await context.route(/^https?:\/\/[^/]+\/api\//, (route) => this.handle(route, context));
  }

  // The cookie is read from and written to the browser's own cookie store: WebKit doesn't show a route the
  // Cookie header of the request, nor take Set-Cookie from a fulfilled answer.
  private async tokenOf(route: Route, context: BrowserContext): Promise<string> {
    const jar = await context.cookies(route.request().url());
    return jar.find((c) => c.name === COOKIE)?.value ?? "";
  }

  /** Everyone is signed out on the server, and no browser has heard. */
  endSessions() {
    this.sessions.clear();
  }

  private async who(route: Route, context: BrowserContext): Promise<Parent | null> {
    const id = this.sessions.get(await this.tokenOf(route, context));
    return id ? this.parents.get(id) ?? null : null;
  }

  private setCookie(context: BrowserContext, value: string) {
    return context.addCookies([
      { name: COOKIE, value, domain: "localhost", path: "/api", httpOnly: true, sameSite: "Lax" },
      { name: HERE, value: "1", domain: "localhost", path: "/", sameSite: "Lax" },
    ]);
  }

  private async handle(route: Route, context: BrowserContext) {
    const req = route.request();
    const url = new URL(req.url());
    const key = `${req.method()} ${url.pathname}`;
    this.log.push(`${key}${url.search}`);
    if (url.hostname !== "localhost") {
      this.unknown.push(`REAL HOST ${req.url()}`);
      return route.abort("blockedbyclient");
    }
    if (this.offline || this.offlineDevices.has(context)) return route.abort("internetdisconnected");
    const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
      route.fulfill({ status, contentType: "application/json", headers: { "cache-control": "no-store", ...headers }, body: JSON.stringify(body) });
    if (req.method() !== "GET" && !(req.headers()["content-type"] ?? "").startsWith("application/json")) {
      this.unknown.push(`${key} without JSON`);
      return json(415, refusal("415", "Send JSON."));
    }
    const body = (() => {
      try {
        return req.postDataJSON();
      } catch {
        return null;
      }
    })();
    const ok = () => json(200, { ok: true });
    const user = await this.who(route, context);

    // --- Sign-in
    if (key === "POST /api/auth/link") {
      const email = String(body?.email ?? "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, refusal("bad-email", "That email address doesn't look right."));
      this.linkEmails.push(email);
      this.issueLink(email);
      return ok();
    }
    if (key === "POST /api/auth/verify") {
      const typed = body?.code !== undefined;
      const asked = String(body?.email ?? "").trim().toLowerCase();
      const email = typed ? (this.codes.get(asked) === body.code ? asked : undefined) : this.links.get(String(body?.token ?? ""));
      if (!email) {
        return json(400, typed
          ? refusal("code-refused", "That code didn't work. Check the newest email, or ask for a new one.")
          : refusal("link-expired", "That sign-in link has expired or was already used."));
      }
      if (typed) this.codes.delete(email);
      else this.links.delete(String(body.token));
      const p = this.parent(email);
      await this.setCookie(context, this.startSession(p));
      return json(200, p);
    }
    // A phone puts it in its calendar. The page stays where it is.
    if (key === "GET /api/bedtime.ics") return route.fulfill({ status: 204 });
    if (key === "GET /api/auth/me") return user ? json(200, user) : json(401, refusal("401", "Not signed in."));
    if (key === "POST /api/auth/signout") {
      this.sessions.delete(await this.tokenOf(route, context));
      await context.clearCookies({ name: new RegExp(`^(${COOKIE}|${HERE})$`) });
      return ok();
    }

    if (!key.startsWith("POST /api/family") && key !== "GET /api/family" && key !== "POST /api/account/delete") {
      this.unknown.push(key);
      return json(501, refusal("501", `stub doesn't know ${key}`));
    }
    if (!user) return json(401, refusal("401", "Not signed in."));
    const mine = this.family(user.id);
    const childIds = new Set(mine.children.map((c) => c.id));
    const dropChildren = (ids: Set<string>) => {
      this.children = this.children.filter((c) => !ids.has(c.id));
      this.progress = this.progress.filter((r) => !ids.has(r.child_id));
      this.nights = this.nights.filter((r) => !ids.has(r.child_id));
      this.notes = this.notes.filter((r) => !ids.has(r.child_id));
    };

    switch (key) {
      case "GET /api/family": {
        const since = Number(url.searchParams.get("since") ?? 0);
        const limit = Number(url.searchParams.get("notes") ?? 1000);
        return json(200, structuredClone({
          children: mine.children.map(({ id, name, buddy, profile_rev }) => ({ id, name, buddy, profile_rev })),
          progress: mine.progress.map(({ child_id, progress, revs }) => ({ child_id, progress, revs })),
          nights: mine.nights.filter((n) => n.day >= since).map(({ child_id, day, bead }) => ({ child_id, day, bead: bead ?? null })),
          notes: [...mine.notes].sort((a, b) => (a.ended_at < b.ended_at ? 1 : -1)).slice(0, limit)
            .map(({ child_id, day, ended_at, headline, points }) => ({ child_id, day, ended_at, headline, points })),
        }));
      }
      case "POST /api/family/children": {
        const rows: Row[] = body?.rows ?? [];
        if (rows.some((r) => this.children.some((c) => c.id === r.id && c.parent_id !== user.id))) {
          return json(403, refusal("42501", "That child belongs to another family."));
        }
        const added = new Set(rows.filter((r) => !childIds.has(r.id)).map((r) => r.id)).size;
        if (mine.children.length + added > 10) return json(422, refusal("23514", "A family can have at most 10 children."));
        for (const r of rows) {
          const at = this.children.findIndex((c) => c.id === r.id);
          const row = { id: r.id, parent_id: user.id, name: String(r.name).trim(), buddy: r.buddy, profile_rev: Number(r.profile_rev) };
          if (at === -1) this.children.push(row);
          else if (row.profile_rev >= Number(this.children[at].profile_rev)) this.children[at] = row;
        }
        return ok();
      }
      case "POST /api/family/children/delete":
        dropChildren(new Set((body?.ids ?? []).filter((id: string) => childIds.has(id))));
        return ok();
      case "POST /api/family/progress": {
        if (!childIds.has(body?.child_id)) return json(404, refusal("P0002", "No such child."));
        let row = this.progress.find((r) => r.child_id === body.child_id);
        if (!row) this.progress.push((row = { child_id: body.child_id, progress: {}, revs: {} }));
        for (const [skill, state] of Object.entries(body.progress ?? {})) {
          const rev = Number(body.revs?.[skill] ?? 0);
          if (rev > Number(row.revs[skill] ?? -1)) {
            row.progress[skill] = state;
            row.revs[skill] = rev;
          }
        }
        return ok();
      }
      case "POST /api/family/nights":
      case "POST /api/family/notes": {
        const rows: Row[] = body?.rows ?? [];
        if (rows.some((r) => !childIds.has(r.child_id))) return json(422, refusal("23503", "A row points at a child that isn't in this family."));
        const table = key.endsWith("nights") ? this.nights : this.notes;
        const same = key.endsWith("nights")
          ? (a: Row, b: Row) => a.child_id === b.child_id && a.day === b.day
          : (a: Row, b: Row) => a.child_id === b.child_id && a.ended_at === b.ended_at;
        for (const r of rows) {
          const saved = table.find((t) => same(t, r));
          if (!saved) table.push({ ...r, parent_id: user.id });
          // A night can get its bead later, and keeps the first one.
          else if (saved.bead == null && r.bead != null) saved.bead = r.bead;
        }
        return ok();
      }
      case "POST /api/family/wipe":
        dropChildren(childIds);
        return ok();
      case "POST /api/account/delete":
        dropChildren(childIds);
        this.parents.delete(user.id);
        for (const [t, id] of this.sessions) if (id === user.id) this.sessions.delete(t);
        this.deletedAccounts.push(user.email);
        await context.clearCookies({ name: new RegExp(`^(${COOKIE}|${HERE})$`) });
        return ok();
    }
    this.unknown.push(key);
    return json(501, refusal("501", `stub doesn't know ${key}`));
  }
}

/**
 * Every test gets `account`: the stub is attached to the default context, and to any context made with
 * `newDevice()`. After the test, any API request the stub didn't know fails the test.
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
        fs.writeFileSync(test.info().outputPath("account-stub.json"), dump);
      }
      expect(account.unknown, "API requests the stub didn't recognise").toEqual([]);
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
