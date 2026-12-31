// POST /api/auth/link     { email }  emails a single-use sign-in link to /parent, and a code to type instead
// POST /api/auth/verify   { token } or { email, code }  uses it: creates the parent if new, starts a session
// GET  /api/auth/me                  who is signed in (401 if nobody)
// POST /api/auth/signout             ends this browser's session
// POST /api/account/delete           deletes the parent, their sign-in and everything about their family
import { Router, type IRouter } from "express";
import { query } from "@workspace/db";
import {
  clearSessionCookie, CODE_TRIES, COOKIE, hashCode, hashToken, LINK_MINUTES, linkOrigin, looksLikeEmail, newCode,
  newToken, normalEmail, requireParent, sessionParent, startSession,
} from "../lib/auth";
import { EmailNotSetUp, sendSignInEmail } from "../lib/email";
import { logger } from "../lib/logger";

const router: IRouter = Router();

/** Links one address may be sent per hour, and links one connection may ask for per hour. */
const PER_EMAIL_HOUR = 5;
const PER_IP_HOUR = 30;
const byIp = new Map<string, number[]>();
function ipAllowed(ip: string): boolean {
  const now = Date.now();
  const recent = (byIp.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= PER_IP_HOUR) {
    byIp.set(ip, recent);
    return false;
  }
  recent.push(now);
  byIp.set(ip, recent);
  if (byIp.size > 10_000) byIp.clear();
  return true;
}

const fail = (code: string, message: string) => ({ error: { code, message } });

router.post("/auth/link", async (req, res, next) => {
  try {
    const raw = typeof req.body?.email === "string" ? req.body.email : "";
    const email = normalEmail(raw);
    if (!looksLikeEmail(email)) {
      res.status(400).json(fail("bad-email", "That email address doesn't look right."));
      return;
    }
    if (!ipAllowed(req.ip ?? "")) {
      res.status(429).json(fail("too-many", "Too many sign-in links asked for. Please try again in an hour."));
      return;
    }
    const { rows } = await query<{ n: string }>(
      `select count(*) as n from sign_in_links where email = $1 and created_at > now() - interval '1 hour'`,
      [email],
    );
    if (Number(rows[0]?.n ?? 0) >= PER_EMAIL_HOUR) {
      res.status(429).json(fail("too-many", "We've sent several links to that address already. Please use the newest one, or try again in an hour."));
      return;
    }
    // Old links are no use to anyone.
    await query(`delete from sign_in_links where expires_at < now() - interval '1 day'`);
    const token = newToken();
    const code = newCode();
    await query(
      `insert into sign_in_links (token_hash, email, code_hash, expires_at) values ($1, $2, $3, now() + make_interval(mins => $4))
       on conflict (token_hash) do nothing`,
      [hashToken(token), email, hashCode(email, code), LINK_MINUTES],
    );
    await sendSignInEmail(email, { link: `${linkOrigin(req)}/parent#signin=${token}`, code, minutes: LINK_MINUTES });
    res.json({ ok: true });
  } catch (err) {
    if (err instanceof EmailNotSetUp) {
      logger.error({ err }, "sign-in email not set up");
      res.status(503).json(fail("email-not-set-up", "Sign-in emails aren't set up yet. Please try again later."));
      return;
    }
    next(err);
  }
});

/** Uses a link's token up. The address it was sent to, or null if it is wrong, old or already used. */
async function useLink(token: string): Promise<string | null> {
  if (!token || token.length > 200) return null;
  const { rows } = await query<{ email: string }>(
    `update sign_in_links set used_at = now()
      where token_hash = $1 and used_at is null and expires_at > now()
      returning email`,
    [hashToken(token)],
  );
  return rows[0]?.email ?? null;
}

/** Uses a typed code up. The address, or null if the code is wrong, old, already used or guessed at too often. */
async function useCode(typedEmail: string, typed: string): Promise<string | null> {
  const email = normalEmail(typedEmail);
  const code = typed.replace(/\s/g, "");
  if (!looksLikeEmail(email) || !/^\d{6}$/.test(code)) return null;
  // The try is counted before the code is checked, so guesses sent at the same moment can't share one.
  const open = await query<{ token_hash: string; code_hash: string }>(
    `update sign_in_links set code_tries = code_tries + 1
      where email = $1 and code_used_at is null and expires_at > now() and code_tries < $2
      returning token_hash, code_hash`,
    [email, CODE_TRIES],
  );
  const hash = hashCode(email, code);
  const match = open.rows.find((r) => r.code_hash === hash);
  if (!match) return null;
  const { rowCount } = await query(
    `update sign_in_links set code_used_at = now() where token_hash = $1 and code_used_at is null`,
    [match.token_hash],
  );
  return rowCount ? email : null;
}

const text = (v: unknown) => (typeof v === "string" ? v : "");

router.post("/auth/verify", async (req, res, next) => {
  try {
    const byCode = req.body?.code !== undefined;
    const email = byCode ? await useCode(text(req.body.email), text(req.body.code)) : await useLink(text(req.body?.token));
    if (!email) {
      res.status(400).json(byCode
        ? fail("code-refused", "That code didn't work. Check the newest email, or ask for a new one.")
        : fail("link-expired", "That sign-in link has expired or was already used."));
      return;
    }
    const parent = await query<{ id: string; email: string }>(
      `insert into parents (email) values ($1)
         on conflict (email) do update set email = excluded.email
       returning id, email`,
      [email],
    );
    const p = parent.rows[0]!;
    // Signing in again on this browser replaces its old session.
    const old = req.cookies?.[COOKIE];
    if (typeof old === "string" && old) await query(`delete from parent_sessions where token_hash = $1`, [hashToken(old)]);
    await query(`delete from parent_sessions where parent_id = $1 and expires_at < now()`, [p.id]);
    await startSession(res, p.id);
    res.json({ id: p.id, email: p.email });
  } catch (err) {
    next(err);
  }
});

router.get("/auth/me", async (req, res, next) => {
  try {
    const parent = await sessionParent(req, res);
    if (!parent) {
      clearSessionCookie(res);
      res.status(401).json(fail("401", "Not signed in."));
      return;
    }
    res.json(parent);
  } catch (err) {
    next(err);
  }
});

router.post("/auth/signout", async (req, res, next) => {
  try {
    const token = req.cookies?.[COOKIE];
    if (typeof token === "string" && token) await query(`delete from parent_sessions where token_hash = $1`, [hashToken(token)]);
    clearSessionCookie(res);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post("/account/delete", requireParent, async (req, res, next) => {
  try {
    // Cascades to sessions, children and every child row.
    await query(`delete from parents where id = $1`, [req.parent!.id]);
    await query(`delete from sign_in_links where email = $1`, [req.parent!.email]);
    clearSessionCookie(res);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
