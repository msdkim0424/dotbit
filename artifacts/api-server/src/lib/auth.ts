// Parent sign-in: an emailed single-use link or code, then a session cookie.
//
// The link carries a random token in the URL fragment (/parent#signin=...), so it never reaches a
// server log, and the page sends it here by POST, so a mail scanner that opens links can't use it up.
// The same email carries a six-digit code, for the app on a home screen and for reading the email on
// another device. Only SHA-256 hashes are stored. The cookie is HttpOnly, SameSite=Lax and scoped to /api.
import { createHash, randomBytes, randomInt } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { query } from "@workspace/db";

export const COOKIE = "fsk_session";
/**
 * Says only that there is a session, and the page can read it. Safari forgets what a page saved after a week without a visit, and an
 * app on an iPhone's home screen starts with none of it, but both keep the cookies a server set: so the page knows to ask for its family.
 */
export const HERE = "fsk_here";
export const LINK_MINUTES = 20;
/** Codes that may be typed against one email before it closes. At 5 emails an hour, a guesser gets 25 tries in a million. */
export const CODE_TRIES = 5;
export const SESSION_DAYS = 60;
/** A session with less than this left is extended on use. */
const RENEW_DAYS = 30;
const DAY_MS = 86_400_000;

export const newToken = () => randomBytes(32).toString("base64url");
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
export const newCode = () => String(randomInt(1_000_000)).padStart(6, "0");
export const hashCode = (email: string, code: string) => hashToken(`${email} ${code}`);

export interface Parent {
  id: string;
  email: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      parent?: Parent;
    }
  }
}

export const normalEmail = (email: string) => email.trim().toLowerCase();
export const looksLikeEmail = (email: string) => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const secureCookies = () => process.env.NODE_ENV === "production";

const secret = () => ({ httpOnly: true, secure: secureCookies(), sameSite: "lax", path: "/api" }) as const;
const readable = () => ({ secure: secureCookies(), sameSite: "lax", path: "/" }) as const;

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(COOKIE, token, { ...secret(), maxAge: SESSION_DAYS * DAY_MS });
  res.cookie(HERE, "1", { ...readable(), maxAge: SESSION_DAYS * DAY_MS });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(COOKIE, secret());
  res.clearCookie(HERE, readable());
}

/** Starts a session for this parent and sets its cookie. */
export async function startSession(res: Response, parentId: string): Promise<void> {
  const token = newToken();
  await query(
    `insert into parent_sessions (token_hash, parent_id, expires_at) values ($1, $2, now() + make_interval(days => $3))
     on conflict (token_hash) do nothing`,
    [hashToken(token), parentId, SESSION_DAYS],
  );
  setSessionCookie(res, token);
}

/** The parent this request's cookie belongs to, or null. Extends a session that is getting old. */
export async function sessionParent(req: Request, res: Response): Promise<Parent | null> {
  const token = req.cookies?.[COOKIE];
  if (typeof token !== "string" || !token || token.length > 200) return null;
  const hash = hashToken(token);
  const { rows } = await query<{ id: string; email: string; expires_at: Date }>(
    `select p.id, p.email, s.expires_at
       from parent_sessions s join parents p on p.id = s.parent_id
      where s.token_hash = $1 and s.expires_at > now()`,
    [hash],
  );
  const row = rows[0];
  if (!row) return null;
  const old = row.expires_at.getTime() - Date.now() < RENEW_DAYS * DAY_MS;
  // A session from before there was a second cookie is given one, and as long as that one lasts.
  if (old || !req.cookies?.[HERE]) {
    await query(`update parent_sessions set expires_at = now() + make_interval(days => $2) where token_hash = $1`, [hash, SESSION_DAYS]);
    setSessionCookie(res, token);
  }
  return { id: row.id, email: row.email };
}

/** 401 unless a parent is signed in; sets req.parent. */
export async function requireParent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parent = await sessionParent(req, res);
    if (!parent) {
      clearSessionCookie(res);
      res.status(401).json({ error: { code: "401", message: "Not signed in." } });
      return;
    }
    req.parent = parent;
    next();
  } catch (err) {
    next(err);
  }
}

/** The hosts this app is served on: the custom domain and the Replit domains (and localhost outside production). */
function knownHost(host: string): boolean {
  if (!host) return false;
  if (host === "kids.fivestudy.com") return true;
  for (const d of (process.env.REPLIT_DOMAINS ?? "").split(",")) if (d.trim() && d.trim() === host) return true;
  if (process.env.REPLIT_DEV_DOMAIN && process.env.REPLIT_DEV_DOMAIN === host) return true;
  return process.env.NODE_ENV !== "production" && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
}

/** The host the browser asked for. Proxies in front (Replit's router, Vite's in development) may pass it on. */
function askedHost(req: Request): string {
  return (req.get("x-forwarded-host") ?? req.get("host") ?? "").split(",")[0]!.trim();
}

/**
 * Writes must be JSON from this site. A cross-site form can't send JSON, and the browser won't send
 * JSON cross-site without a CORS preflight, which this server never answers. The Origin check is a
 * second lock: a browser's Origin must be one of this app's hosts.
 */
export function sameSiteWrites(req: Request, res: Response, next: NextFunction): void {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return next();
  if (!req.is("application/json")) {
    res.status(415).json({ error: { code: "415", message: "Send JSON." } });
    return;
  }
  const origin = req.get("origin");
  if (origin) {
    let host = "";
    try {
      host = new URL(origin).host;
    } catch {
      // refused below
    }
    if (!knownHost(host) && host !== askedHost(req) && host !== req.get("host")) {
      res.status(403).json({ error: { code: "403", message: "Cross-site request refused." } });
      return;
    }
  }
  next();
}

/**
 * Where sign-in links point. Never taken blindly from the request (someone could ask for a link to a
 * victim's address with a forged Host and receive the token): the host must be one this app is served on.
 */
export function linkOrigin(req: Request): string {
  for (const host of [askedHost(req), req.get("host") ?? ""]) {
    if (!knownHost(host)) continue;
    return /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ? `http://${host}` : `https://${host}`;
  }
  return "https://kids.fivestudy.com";
}
