# FiveStudy Kids launch plan (started 2026-12-24; renamed from DOTBIT 2026-12-26)

Goal: a production-quality web app to launch before the YC application.

**Brand:** FiveStudy Kids (short name "FS Kids" on home screens), part of FiveStudy but its own website and its own
app (installable web app now, a native App Store wrapper maybe later). Canonical URL: `https://kids.fivestudy.com/`.
Internal names (`dotbit:` storage keys, `DotBitCreature.tsx`, `dotbit-` cache names) stay as they are,
so saved progress on devices is kept.

**Product:** the ten-minute nightly session at `/play` is the product. A child (4 to 7) plays ten
minutes a night with a pixel buddy: math, sounds and reading, writing. The tutor watches *how*
the child answers (`session/engine.ts`), and the parent gets a short note at the end of each night.

**Platform:** a web app tuned for iPad first, then phones, that can be added to the home screen.
**Accounts:** parents sign in with an emailed link so a child's progress follows them across devices. All on
Replit, like FiveStudy (owner, 2026-12-26): the API server `artifacts/api-server` and the Replit Postgres database
(`lib/db/src/schema/families.ts`), with sign-in emails through Resend. Supabase was removed on 2026-12-26. The
session still works with no account and no network (offline first: local save, sync when signed in).

## Routes (`src/main.tsx`)

| Path | Page | Owner |
| --- | --- | --- |
| `/` | Landing page for parents | landing |
| `/play` | Ten-minute session | session-shell |
| `/parent` | Parent dashboard | parent |
| (`/classic`) | Old tutor-chat app: OFF since 2026-12-24 (sent a child's name to OpenAI). Removed 2026-12-26 with Supabase; in git history before that. | nobody |
| `/privacy`, `/terms` | Legal pages | landing |

## Workstreams and file ownership (round 1)

Each worker edits ONLY its own files. Need a change in someone else's file? Say so in your report.
`artifacts/prism-studio/` is shortened to `app/` below.

1. **accounts**: `artifacts/api-server/**`, `lib/db/src/schema/**`, `app/src/account/**`, `app/src/session/store.ts`
2. **parent**: `app/src/parent/**`
3. **learning**: `app/src/session/engine.ts`, `content.ts`, `lines.ts`, `tasks/**`, `*.test.ts`
4. **session-shell**: `app/src/session/TenMinutes.tsx`, `session.css`, `voice.ts`, `DotPicture.tsx`,
   `app/src/components/DotBitCreature.tsx`, `app/src/components/NumberStairs.tsx`, `app/src/lib/sfx.ts`
5. **landing**: `app/src/landing/**`, `app/index.html`, `app/public/**`, `app/package.json` (the only one who
   may add a dependency), new routes in `app/src/main.tsx` (adding entries only)
6. **qa**: `e2e/**`, `reports/**`. Reads the app and edits none of it.

Shared, owned by the lead: `app/src/main.tsx` (except landing's added routes), `app/src/index.css`,
`docs/LAUNCH_PLAN.md`, root `package.json`, `app/vite.config.ts`.

## Contracts between workstreams

**Save file** (`session/store.ts`, owned by accounts). Today this is `{ child, progress, nights, notes }` in localStorage.
accounts may widen it to several children. Keep `load()`/`save()` working for old saves (migrate on read).

**Account API** (`app/src/account/api.ts`, built by accounts, used by parent and session-shell):

```ts
export interface ChildProfile { id: string; name: string; buddy: SpeciesKey; birthYear?: number }
export function useAccount(): { status: "loading" | "signed-out" | "signed-in"; email?: string };
export async function sendSignInLink(email: string): Promise<void>;      // magic link to /parent
export async function signOut(): Promise<void>;
export async function listChildren(): Promise<ChildProfile[]>;
export async function saveChild(c: Omit<ChildProfile, "id"> & { id?: string }): Promise<ChildProfile>;
export async function deleteChild(id: string): Promise<void>;
export async function loadChildData(id: string): Promise<{ progress: Progress; nights: number[]; notes: SavedNote[] }>;
export async function syncNow(): Promise<void>;                          // push local saves, pull remote
```

When signed out, every function works on the local save, so the dashboard and session never need two code paths.

**Items** (`session/engine.ts`, owned by learning): a new item kind gets its component in `session/tasks/index.tsx`
(`TaskFor`) and nowhere else. `Progress` stays backward compatible with saves already on devices.

## Rules for every worker

- Plain, warm, short words for children and parents. No jargon, no clichés, no exclamation-mark spam.
- Kids' privacy comes first (COPPA): collect the least we can, no third-party trackers, no ads, ever.
- iPad portrait and landscape, phone portrait. Touch targets at least 48px. Works with sound off.
- `pnpm --filter @workspace/prism-studio run typecheck` and `node --test app/src/session/*.test.ts app/src/account/*.test.ts app/src/parent/*.test.ts` pass before you finish.
- Commit only your own files: `git add <your paths> && git commit -m "..." -- <your paths>`. Never `git add -A`,
  never push, never stash or reset. If `index.lock` exists, wait and retry.
- Run a dev server only on your own port: `PORT=<yours> pnpm --filter @workspace/prism-studio run dev`.

## Rounds

- **Round 1** (done 2026-12-24): all six workstreams, plus an outside review of accounts (17 findings, 15 fixed:
  278102f, b29824f) and QA round 1 (7 failures, all fixed: f01728f, 7658e7f). 80 unit tests; e2e 82/84 on Chrome.
  `/classic` is off (e87e466). Static hosting writes an index.html per page (b581c53).
- **Round 2** (done 2026-12-24): QA round 2, 370/385 on Chrome + WebKit (one bug: no sync on reconnect, fixed
  fb3a63e); plain skill names on /parent (a466cdd); compare-task layout (9f6b21b); Korea privacy section (5580263);
  recorded buddy voice, Gemini TTS voice Leda, 1,773 clips / 25 MB, made at build time so no child data goes to
  Google (c4a18fb, fdf2518; regenerate with tools/voice/generate.ts). 91 unit tests.
- **Round 2b** (running): final QA pass on HEAD with clips on.
- **Round 3**: launch checklist: error reporting, uptime, backups, analytics that are safe for kids, App Store wrapper (optional).

## Needs the owner

- Replit: add a PostgreSQL database to this Repl (Tools > Database) if it doesn't have one, and connect Resend under
  Integrations (the same Resend account as FiveStudy). Pulling runs `scripts/post-merge.sh`, which creates the tables
  in the development database; Publish then creates them in production. Until Resend is connected, development writes
  sign-in links to the API server's log, and production answers "Sign-in emails aren't set up yet".
- Check the database's region and backup retention in Replit, for the privacy page (it now says "United States").
- Domain: point DNS for `kids.fivestudy.com` at the Replit deployment (add the custom domain in Replit, then the
  CNAME/TXT records it shows). index.html already names it as canonical and in og:url/og:image; until DNS works,
  link previews will not load the image. Sign-in links use the host the parent asked from (kids.fivestudy.com or the
  Replit domains), so nothing else needs changing.
- Contact: support@fivestudy.com. Governing law: Republic of Korea. Privacy officer: Min Sang Kim.
- Listen to the voice on a real iPad, including with the silent switch on.
- Later: the owner's own speech model on AWS replaces Gemini via tools/voice/source.ts.
