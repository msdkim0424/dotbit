# FiveStudy Kids: plan and status

Started 2026-12-24 as DOTBIT; renamed 2026-12-26. Last checked against the code: 2026-12-27.

**Brand:** FiveStudy Kids (short name "FS Kids" on home screens), part of FiveStudy but its own website and its own
app (installable web app now, a native App Store wrapper maybe later). Canonical URL: `https://kids.fivestudy.com/`.
Internal names (`dotbit:` storage keys, `dotbit-` cache names) stay as they are, so saved progress on devices is kept.

**Product:** the ten-minute nightly session at `/play` is the product. A child (4 to 8) plays ten
minutes a night with a buddy made of beads: math, reading, writing. 63 skills with 3 levels each, from counting to
the end of 2nd grade. The tutor watches *how* the child answers (`session/engine.ts`), and the parent gets a short
note at the end of each night.

**Look:** `docs/DESIGN.md`. The ten rules in it hold for every screen.

**Platform:** a web app tuned for iPad first, then phones, that can be added to the home screen. It works with no
account and no network (offline first: local save, sync when signed in).

**Accounts:** parents sign in with an emailed link, or the six-digit code in the same email, so a child's progress
follows them across devices. The code is the way in for the app on a home screen: iPads open links in Safari, which
has its own sign-in. All on Replit, like FiveStudy: the API server `artifacts/api-server`, the Replit Postgres
database (`lib/db/src/schema/families.ts`), and sign-in emails through Resend.

## Routes (`src/main.tsx`)

| Path | Page |
| --- | --- |
| `/` | Landing page for parents |
| `/play` | Ten-minute session |
| `/parent` | Parent page: the week, the notes, what the child knows, settings (`#add`, `#change` and `#sign-in` are its screens) |
| `/privacy`, `/terms` | Legal pages |

## How it is hosted

- **Published app:** one Replit Autoscale deployment. The router sends `/api` to the API server and everything else to
  the web app's static files.
- **Static files:** Replit's host redirects `/play` to `/play/` and has no fallback page, so the build writes an
  `index.html` per page (`vite.config.ts`), and the offline worker keeps plain copies of them (`public/sw.js`).
  `e2e/replit-static.mjs` behaves the same way; test production changes behind it, not `vite preview`.
- **Database:** the app sleeps between visits and the database closes its connections meanwhile. Use `query` or
  `reconnecting` from `@workspace/db` for anything that is safe to run twice, which is every write so far.
- **Tables:** `pnpm --filter db push` in development; Publish applies the same change to production. Never push to
  production by hand.

## Rules

- Plain, warm, short words for children and parents. No jargon, no clichés, no exclamation-mark spam.
- Kids' privacy comes first (COPPA): collect the least we can, no third-party trackers, no ads, ever. The buddy only
  uses voices that work on the device (`session/pickVoice.ts`): its lines can hold the child's name.
- The landing and legal pages say only what is true of the app today. Change them with the app.
- iPad and phone, both ways up. Touch targets at least 48px. Works with sound off.
- `Progress` (`session/store.ts`) stays backward compatible with saves already on devices.
- When signed out, every function in `src/account/api.ts` works on the local save, so screens never need two code paths.
- A new item kind gets its component in `session/tasks/index.tsx` (`TaskFor`) and nowhere else.

## Checks

```sh
pnpm run typecheck
cd artifacts/prism-studio && node --test 'src/**/*.test.ts'
# API server, on a throwaway database (it empties every table): see the top of artifacts/api-server/test/api.test.mjs
cd e2e && npm test        # browsers, on a Mac: see e2e/README.md
```

## Still open

- **The buddy's voice.** The 1,773 clips so far were made with the Gemini API. Its
  [terms](https://ai.google.dev/gemini-api/terms#age-requirements) (March 23, 2026) rule out services "directed towards"
  or "likely to be accessed by" people under 18. The app only plays finished files and never calls Google, so it isn't
  clear the rule covers them, but don't record any more with it. Record all 7,106 lines with MOSS on our own GPU
  instead (`tools/voice/source.ts`): Apache 2.0, about nine hours and $30 of AWS credits, about 100 MB of clips. Ask
  Minsang first.
  Until then the 37 skills added on 2026-12-26 use the device's own voice. Afterwards empty `RECORD_LATER` and drop the
  `math2Lines()` exclusion in `voicePieces.test.ts`.
- **A real child on a real iPad** has not tried the new lessons. Listen with the silent switch on, too.
- **After the first publish:** check that the production database is in Singapore, as the privacy page says.
- **Domain:** add `kids.fivestudy.com` in Replit's Domains, then the records it shows at the DNS host (name.com).
  `index.html` already names it as canonical and in the link preview.
- Not built: measuring length, halves and quarters.
- Later: error reporting, uptime, analytics that are safe for kids, an App Store wrapper.

Contact: support@fivestudy.com. Governing law: Republic of Korea. Privacy officer: Min Sang Kim.
