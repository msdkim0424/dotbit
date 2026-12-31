// The API server end to end, against a real Postgres: sign-in by link or code, sessions, and the family routes
// the app's sync uses. Runs the built server (pnpm run build first) on a throwaway database:
//
//   createdb fsk_test && DATABASE_URL=postgres:///fsk_test pnpm --filter db push-force
//   TEST_DATABASE_URL=postgres:///fsk_test pnpm --filter @workspace/api-server test
//
// Every table is emptied first. Never point it at a database whose rows matter.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

const DB = process.env.TEST_DATABASE_URL;
const PORT = 18000 + Math.floor(Math.random() * 1000);
const BASE = `http://localhost:${PORT}/api`;
let server;
let db;
const links = [];
const codes = [];

before(async () => {
  if (!DB) return;
  db = new pg.Client({ connectionString: DB });
  await db.connect();
  await db.query(`truncate parents, parent_sessions, sign_in_links, children, child_progress, child_nights, child_notes cascade`);
  server = spawn(process.execPath, ["dist/index.mjs"], {
    cwd: new URL("..", import.meta.url).pathname,
    env: { PATH: process.env.PATH, HOME: process.env.HOME, USER: process.env.USER, PGUSER: process.env.PGUSER, PORT: String(PORT), DATABASE_URL: DB, NODE_ENV: "development" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  let buf = "";
  server.stdout.on("data", (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).replace(/\x1b\[[0-9;]*m/g, "");
      buf = buf.slice(i + 1);
      const m = line.match(/(https?:\/\/[^"\s]+#signin=[A-Za-z0-9_-]+)/);
      if (m) links.push(m[1]);
      const c = line.match(/\bcode: "(\d{6})"/);
      if (c) codes.push(c[1]);
    }
  });
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`${BASE}/healthz`)).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("server didn't start");
});

after(async () => {
  server?.kill();
  if (server) await once(server, "exit");
  await db?.end();
});

/** A browser: keeps its cookie. */
function browser() {
  let cookie = "";
  return async function call(method, path, body, headers = {}) {
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers: { ...(body !== undefined ? { "content-type": "application/json" } : {}), ...(cookie ? { cookie } : {}), host: `localhost:${PORT}`, ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.get("set-cookie");
    if (set) cookie = /fsk_session=;/.test(set) || /Expires=Thu, 01 Jan 1970/.test(set) ? "" : set.split(";")[0];
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null, setCookie: set };
  };
}

async function signedIn(email) {
  const b = browser();
  const before = links.length;
  assert.equal((await b("POST", "/auth/link", { email })).status, 200);
  for (let i = 0; i < 50 && links.length === before; i++) await new Promise((r) => setTimeout(r, 20));
  const link = links.at(-1);
  const token = new URL(link).hash.replace("#signin=", "");
  const v = await b("POST", "/auth/verify", { token });
  assert.equal(v.status, 200, JSON.stringify(v.body));
  return { b, id: v.body.id, link, token };
}

/** Asks for a sign-in email and returns the link's token and the code it carried (from the development log). */
async function emailed(b, email) {
  const before = codes.length;
  assert.equal((await b("POST", "/auth/link", { email })).status, 200);
  for (let i = 0; i < 50 && codes.length === before; i++) await new Promise((r) => setTimeout(r, 20));
  return { token: new URL(links.at(-1)).hash.replace("#signin=", ""), code: codes.at(-1) };
}

const ids = {
  mina: "11111111-1111-4111-8111-111111111111",
  leo: "22222222-2222-4222-8222-222222222222",
};
const skip = !DB && "TEST_DATABASE_URL not set";

test("a sign-in link opens /parent on this host, works once, and the cookie is HttpOnly and scoped to /api", { skip }, async () => {
  const { b, link, token } = await signedIn("Parent@Example.test ");
  assert.equal(link.startsWith(`http://localhost:${PORT}/parent#signin=`), true, link);
  const me = await b("GET", "/auth/me");
  assert.deepEqual(me.body.email, "parent@example.test");
  const again = await browser()("POST", "/auth/verify", { token });
  assert.equal(again.status, 400);
  assert.equal(again.body.error.code, "link-expired");
  const { rows } = await db.query(`select token_hash from sign_in_links`);
  assert.equal(rows.some((r) => r.token_hash === token), false, "only hashes are stored");
});

test("the code in the same email signs in where the link can't reach: once, and only for its own address", { skip }, async () => {
  const app = browser();
  const { token, code } = await emailed(app, "Ipad@Example.test");
  // Tapping the link opens the browser and signs in there. The app on the home screen still needs its code.
  assert.equal((await browser()("POST", "/auth/verify", { token })).status, 200);
  assert.equal((await app("POST", "/auth/verify", { email: "someone@example.test", code })).status, 400);
  const v = await app("POST", "/auth/verify", { email: " ipad@example.test", code: `${code.slice(0, 3)} ${code.slice(3)}` });
  assert.equal(v.status, 200, JSON.stringify(v.body));
  assert.equal((await app("GET", "/auth/me")).body.email, "ipad@example.test");
  const again = await browser()("POST", "/auth/verify", { email: "ipad@example.test", code });
  assert.equal(again.status, 400);
  assert.equal(again.body.error.code, "code-refused");
  const { rows } = await db.query(`select code_hash from sign_in_links where email = 'ipad@example.test'`);
  assert.equal(rows.every((r) => /^[0-9a-f]{64}$/.test(r.code_hash)), true, "only hashes are stored");

  const late = await emailed(app, "late@example.test");
  await db.query(`update sign_in_links set expires_at = now() - interval '1 second' where email = 'late@example.test'`);
  assert.equal((await browser()("POST", "/auth/verify", { email: "late@example.test", code: late.code })).status, 400, "an old code");
});

test("guessing a code: five tries close it, even all at once, and the link still works", { skip }, async () => {
  const email = "guess@example.test";
  const b = browser();
  const { token, code } = await emailed(b, email);
  for (const odd of ["", "12345", "1234567", "abcdef", 123456, null, [code], { code }]) {
    assert.equal((await b("POST", "/auth/verify", { email, code: odd })).status, 400);
  }
  const wrong = (n) => String((Number(code) + n) % 1_000_000).padStart(6, "0");
  const tries = await Promise.all(Array.from({ length: 8 }, (_, i) => b("POST", "/auth/verify", { email, code: wrong(i + 1) })));
  assert.equal(tries.every((t) => t.status === 400), true);
  assert.deepEqual((await db.query(`select code_tries from sign_in_links where email = $1`, [email])).rows, [{ code_tries: 5 }]);
  assert.equal((await b("POST", "/auth/verify", { email, code })).status, 400, "the right code, too late");
  assert.equal((await b("POST", "/auth/verify", { token })).status, 200);
});

test("set-cookie flags", { skip }, async () => {
  const b = browser();
  await b("POST", "/auth/link", { email: "flags@example.test" });
  await new Promise((r) => setTimeout(r, 100));
  const token = new URL(links.at(-1)).hash.replace("#signin=", "");
  const v = await b("POST", "/auth/verify", { token });
  assert.match(v.setCookie, /HttpOnly/i);
  assert.match(v.setCookie, /Path=\/api/);
  assert.match(v.setCookie, /SameSite=Lax/i);
});

test("a cookie the page can read says there is a session, and nothing more", { skip }, async () => {
  const cookies = async (method, path, body, cookie = "") => {
    const res = await fetch(`${BASE}${path}`, {
      method, headers: { ...(body ? { "content-type": "application/json" } : {}), cookie }, body: body && JSON.stringify(body),
    });
    return Object.fromEntries(res.headers.getSetCookie().map((c) => [c.split("=")[0], c]));
  };
  const { token } = await emailed(browser(), "here@example.test");
  const set = await cookies("POST", "/auth/verify", { token });
  assert.match(set.fsk_here, /^fsk_here=1; Max-Age=5184000; Path=\/; Expires=[^;]+; SameSite=Lax$/);
  const session = set.fsk_session.split(";")[0];

  // Both are there: left alone. A sign-in from before there were two is given the other, and both last as long.
  assert.deepEqual(await cookies("GET", "/auth/me", undefined, `${session}; fsk_here=1`), {});
  await db.query(`update parent_sessions set expires_at = now() + interval '40 days'`);
  const given = await cookies("GET", "/auth/me", undefined, session);
  assert.equal(given.fsk_session.split(";")[0], session);
  assert.match(given.fsk_here, /^fsk_here=1; Max-Age=5184000;/);
  const { rows } = await db.query(`select expires_at > now() + interval '59 days' as kept from parent_sessions where token_hash = encode(sha256($1::bytea), 'hex')`, [session.split("=")[1]]);
  assert.deepEqual(rows, [{ kept: true }]);

  // Both go with the session: at signing out, and when it turns out to be over.
  for (const gone of [await cookies("POST", "/auth/signout", {}, session), await cookies("GET", "/auth/me", undefined, "fsk_here=1")]) {
    assert.match(gone.fsk_here, /^fsk_here=; Path=\/; Expires=Thu, 01 Jan 1970/);
    assert.match(gone.fsk_session, /^fsk_session=; Path=\/api; Expires=Thu, 01 Jan 1970/);
  }
});

test("a forged Host can't point the link elsewhere", { skip }, async () => {
  // fetch won't send a made-up Host, so this one goes out by hand.
  const http = await import("node:http");
  const body = JSON.stringify({ email: "victim@example.test" });
  const status = await new Promise((resolve, reject) => {
    const req = http.request(
      { host: "localhost", port: PORT, path: "/api/auth/link", method: "POST", headers: { host: "evil.example", "content-type": "application/json", "content-length": Buffer.byteLength(body) } },
      (res) => { res.resume(); res.on("end", () => resolve(res.statusCode)); },
    );
    req.on("error", reject);
    req.end(body);
  });
  assert.equal(status, 200);
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(links.at(-1).startsWith("https://kids.fivestudy.com/parent#signin="), true, links.at(-1));
});

test("bad email, too many links, cross-site and non-JSON writes are refused", { skip }, async () => {
  const b = browser();
  assert.equal((await b("POST", "/auth/link", { email: "nope" })).status, 400);
  for (let i = 0; i < 5; i++) assert.equal((await b("POST", "/auth/link", { email: "busy@example.test" })).status, 200);
  assert.equal((await b("POST", "/auth/link", { email: "busy@example.test" })).status, 429);
  const cross = await b("POST", "/auth/link", { email: "x@example.test" }, { origin: "https://evil.example" });
  assert.equal(cross.status, 403);
  // Behind a proxy that passes the host on (Vite's, Replit's router), the page's own origin is fine.
  const proxied = await b("POST", "/auth/link", { email: "y@example.test" }, { origin: "http://localhost:5199", "x-forwarded-host": "localhost:5199" });
  assert.equal(proxied.status, 200);
  const form = await fetch(`${BASE}/auth/link`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "email=a@b.co" });
  assert.equal(form.status, 415);
});

test("signed out: the family routes answer 401, and nothing is cached", { skip }, async () => {
  const b = browser();
  const r = await fetch(`${BASE}/family`);
  assert.equal(r.status, 401);
  assert.equal(r.headers.get("cache-control"), "no-store");
  assert.equal((await b("POST", "/family/children", { rows: [] })).status, 401);
});

test("the sync round trip: children, a stamped rename, progress merged skill by skill, nights and notes once", { skip }, async () => {
  const { b, id } = await signedIn("family@example.test");
  assert.equal((await b("POST", "/family/children", { rows: [{ id: ids.mina, name: " Mina ", buddy: "pip", profile_rev: 5, parent_id: "ignored" }] })).status, 200);
  // An older rename arriving late keeps what is there; a newer one wins.
  await b("POST", "/family/children", { rows: [{ id: ids.mina, name: "Old", buddy: "lumi", profile_rev: 3 }] });
  let f = (await b("GET", "/family?since=0&notes=10")).body;
  assert.deepEqual(f.children, [{ id: ids.mina, name: "Mina", buddy: "pip", profile_rev: 5 }]);
  await b("POST", "/family/children", { rows: [{ id: ids.mina, name: "Mina B", buddy: "mochi", profile_rev: 9 }] });

  await b("POST", "/family/progress", { child_id: ids.mina, progress: { count: { level: 1 }, sounds: { level: 2 } }, revs: { count: 4, sounds: 4 } });
  await b("POST", "/family/progress", { child_id: ids.mina, progress: { count: { level: 0 }, sounds: { level: 3 } }, revs: { count: 2, sounds: 7 } });
  await b("POST", "/family/nights", { rows: [{ child_id: ids.mina, day: 20800 }, { child_id: ids.mina, day: 20801 }] });
  // A bead picked later goes to its night once; the night isn't added again.
  await b("POST", "/family/nights", { rows: [{ child_id: ids.mina, day: 20801, bead: 4 }] });
  await b("POST", "/family/nights", { rows: [{ child_id: ids.mina, day: 20801, bead: 1 }, { child_id: ids.mina, day: 20800, bead: null }] });
  assert.equal((await b("POST", "/family/nights", { rows: [{ child_id: ids.mina, day: 20801, bead: 5 }] })).status, 422);
  const note = { child_id: ids.mina, day: 20800, ended_at: "2026-12-12T19:00:00.000Z", headline: "Good night", points: [{ label: "a", text: "b" }] };
  await b("POST", "/family/notes", { rows: [note] });
  await b("POST", "/family/notes", { rows: [{ ...note, headline: "Changed" }] });

  f = (await b("GET", "/family?since=20801&notes=10")).body;
  assert.deepEqual(f.children[0], { id: ids.mina, name: "Mina B", buddy: "mochi", profile_rev: 9 });
  assert.deepEqual(f.progress, [{ child_id: ids.mina, progress: { count: { level: 1 }, sounds: { level: 3 } }, revs: { count: 4, sounds: 7 } }]);
  assert.deepEqual(f.nights, [{ child_id: ids.mina, day: 20801, bead: 4 }], "since= trims old nights");
  assert.deepEqual(f.notes.map((n) => [n.headline, n.ended_at]), [["Good night", note.ended_at]]);
  const { rows } = await db.query(`select parent_id from child_nights`);
  assert.equal(rows.every((r) => r.parent_id === id), true);
});

test("refusals carry codes the app sets aside: 10 children, bad rows, another family's child", { skip }, async () => {
  const { b } = await signedIn("big@example.test");
  const kid = (i) => ({ id: `33333333-3333-4333-8333-${String(i).padStart(12, "0")}`, name: `Kid ${i}`, buddy: "bibo", profile_rev: 1 });
  assert.equal((await b("POST", "/family/children", { rows: Array.from({ length: 10 }, (_, i) => kid(i)) })).status, 200);
  const eleventh = await b("POST", "/family/children", { rows: [kid(10)] });
  assert.equal(eleventh.status, 422);
  assert.equal(eleventh.body.error.code, "23514");
  const blank = await b("POST", "/family/children", { rows: [{ ...kid(1), name: "   " }] });
  assert.equal(blank.body.error.code, "23514");
  const future = await b("POST", "/family/notes", { rows: [{ child_id: kid(1).id, day: 20800, ended_at: "2099-01-01T00:00:00Z", headline: "x", points: [] }] });
  assert.equal(future.body.error.code, "23514");

  // Another parent can't see, change, add rows to or delete this family.
  const other = await signedIn("other@example.test");
  assert.deepEqual((await other.b("GET", "/family")).body.children, []);
  const steal = await other.b("POST", "/family/children", { rows: [{ ...kid(1), name: "Mine now" }] });
  assert.equal(steal.status, 403);
  assert.equal(steal.body.error.code, "42501");
  const night = await other.b("POST", "/family/nights", { rows: [{ child_id: kid(1).id, day: 20800 }] });
  assert.equal(night.body.error.code, "23503");
  const prog = await other.b("POST", "/family/progress", { child_id: kid(1).id, progress: { count: {} }, revs: { count: 1 } });
  assert.equal(prog.body.error.code, "P0002");
  await other.b("POST", "/family/children/delete", { ids: [kid(1).id] });
  await other.b("POST", "/family/wipe", {});
  assert.equal((await b("GET", "/family")).body.children.length, 10);
});

test("delete children, wipe, sign out, delete the account", { skip }, async () => {
  const { b, id } = await signedIn("leaving@example.test");
  await b("POST", "/family/children", { rows: [{ id: ids.leo, name: "Leo", buddy: "pip", profile_rev: 1 }] });
  await b("POST", "/family/nights", { rows: [{ child_id: ids.leo, day: 20800 }] });
  await b("POST", "/family/children/delete", { ids: [ids.leo] });
  assert.equal((await db.query(`select 1 from child_nights where child_id = $1`, [ids.leo])).rowCount, 0, "cascade");

  const second = await signedIn("leaving@example.test");
  assert.equal(second.id, id, "the same email is the same parent");
  await second.b("POST", "/auth/signout", {});
  assert.equal((await second.b("GET", "/auth/me")).status, 401);
  assert.equal((await b("GET", "/auth/me")).status, 200, "signing out one browser leaves the other");

  await b("POST", "/family/children", { rows: [{ id: ids.leo, name: "Leo", buddy: "pip", profile_rev: 1 }] });
  await b("POST", "/family/wipe", {});
  assert.equal((await b("GET", "/family")).body.children.length, 0);
  assert.equal((await b("POST", "/account/delete", {})).status, 200);
  assert.equal((await b("GET", "/auth/me")).status, 401);
  assert.equal((await db.query(`select 1 from parents where id = $1`, [id])).rowCount, 0);
  assert.equal((await db.query(`select 1 from parent_sessions where parent_id = $1`, [id])).rowCount, 0);
});

test("the database closes its connections, as it does while the published app sleeps: the server stays up and the next visit works", { skip }, async () => {
  const { b, id } = await signedIn("sleepy@example.test");
  const drop = async () =>
    (await db.query(`select pg_terminate_backend(pid) from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid()`)).rowCount;
  const leo = { id: "44444444-4444-4444-8444-444444444444", name: "Leo", buddy: "pip", profile_rev: 1 };
  for (let round = 0; round < 3; round++) {
    await Promise.all(Array.from({ length: 8 }, () => b("GET", "/family")));
    assert.ok((await drop()) >= 4, "several idle connections were open");
    // At once, while dead connections may still be in the pool: two reads and a transaction.
    const next = await Promise.all([b("GET", "/auth/me"), b("GET", "/family"), b("POST", "/family/children", { rows: [leo] })]);
    assert.deepEqual(next.map((r) => r.status), [200, 200, 200], `round ${round}`);
  }
  // In the middle of a transaction: hold the parent's row so the write waits inside its own, then cut it off.
  await db.query("begin");
  await db.query(`select id from parents where id = $1 for update`, [id]);
  const waiting = b("POST", "/family/children", { rows: [{ ...leo, name: "Leo B", profile_rev: 2 }] });
  await new Promise((r) => setTimeout(r, 250));
  await drop();
  await db.query("commit");
  assert.equal((await waiting).status, 200);
  assert.deepEqual((await b("GET", "/family")).body.children, [{ ...leo, name: "Leo B", profile_rev: 2 }]);
  assert.equal(server.exitCode, null);
});
