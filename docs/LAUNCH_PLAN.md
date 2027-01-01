# FiveStudy Kids: plan and status

Started 2026-12-24 as DOTBIT; renamed 2026-12-26. Last checked against the code: 2027-01-01.

**Brand:** FiveStudy Kids (short name "FS Kids" on home screens), part of FiveStudy but its own website and its own
app (installable web app now, a native App Store wrapper maybe later). Canonical URL: `https://kids.fivestudy.com/`.
Internal names (`dotbit:` storage keys, `dotbit-` cache names) stay as they are, so saved progress on devices is kept.

**Product:** the ten-minute nightly session at `/play` is the product. A child (4 to 8) wakes Nora, a sheep made of beads,
and plays ten minutes with her and a friend: math, reading, writing. 63 skills with 3 levels each, from counting to
the end of 2nd grade. The tutor watches *how* the child answers (`session/engine.ts`), and the parent gets a short
note at the end of each night. If a parent turns it on, the buddy also asks "How did you know?" once a night and listens:
`docs/TALK.md`.

**Voice:** recorded ahead of time with our own voice, `artifacts/prism-studio/tools/voice/README.md`.

**Look:** `docs/DESIGN.md`. The ten rules in it hold for every screen.

**Nora and her friends:** `docs/MASCOT.md`: who they are, how they behave, the films, and what brings a family back.

**Platform:** a web app tuned for iPad first, then phones, that can be added to the home screen. It works with no
account and no network (offline first: local save, sync when signed in).

**Accounts:** parents sign in with an emailed link, or the six-digit code in the same email, so a child's progress
follows them across devices. The code is the way in for the app on a home screen: iPads open links in Safari, which
has its own sign-in. Safari also forgets what a page saved after a week without a visit, and an app on a home screen
starts empty, so a second cookie that the page can read (`fsk_here`) says that there is a family to ask the account
for. All on Replit, like FiveStudy: the API server `artifacts/api-server`, the Replit Postgres database
(`lib/db/src/schema/families.ts`), and sign-in emails through Resend.

## Routes (`src/main.tsx`)

| Path | Page |
| --- | --- |
| `/` | Landing page for parents |
| `/play` | Ten-minute session. `/play#deb` has Nora look for what Deb does, in whoever plays |
| `/parent` | Parent page: the week, the notes, what the child knows, settings (`#add`, `#change`, `#look`, `#sign-in` and `#talk` are its screens) |
| `/dream` | What do sheep dream about? A dream inside a dream, to send to someone |
| `/make` | Nora and her friends as patterns for real fuse beads, to print |
| `/chart` | Nora for the fridge, to print: 25 beads to colour, one a night, with a code that opens `/play` |
| `/color` | What is Nora dreaming about? A color by number page to print, with math problems or with b and d (`#frog/adding` picks one) |
| `/b-and-d` | Six pages to print for a child who mixes up b and d, and a PDF of them. `/b-and-d-ko` is the same page in Korean |
| `/hank`, `/viv`, `/deb`, `/jeff` | What each friend always does, and what helps a child who does it too |
| `/2027` | The year of the sheep: wake Nora, and send her on. `/2027-ko` is the same card in Korean |
| `/which` | Which one is yours? Four things a parent says every day, and a picture of the answer to send (`/a-hank` and so on for the links) |
| `/privacy`, `/terms` | Legal pages |

A page has its title, words and link picture in `src/pages.ts`, and the build puts them into its own `index.html`.

## How it is hosted

- **Published app:** one Replit Autoscale deployment. The router sends `/api` to the API server and everything else to
  the web app's static files. It is at `https://kids.fivestudy.com/` and `https://dotbit-supabase.replit.app/`.
- **Speech model:** not in git. It has to be in `artifacts/prism-studio/tools/ear/whisper-base.en/` when the app is
  published, or the build stops (`docs/TALK.md`).
- **Static files:** Replit's host redirects `/play` to `/play/` and has no fallback page, so the build writes an
  `index.html` per page, and the offline worker keeps plain copies of them (`public/sw.js`). The host can't send a file
  over 32 MB, and it compresses nothing: 200 KB of script is a second on a slow phone. So a page to read has its first look
  in its `index.html` (`tools/first`), and loads nothing it can do without. `e2e/replit-static.mjs` behaves the same way; test production changes behind it,
  not `vite preview`.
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

- **A real child on a real iPad** has not tried the new lessons, or talking to the buddy. Listen with the silent switch
  on, too.
- Not built: measuring length, halves and quarters.
- Later: error reporting, uptime, analytics that are safe for kids, an App Store wrapper.

Contact: support@fivestudy.com. Governing law: Republic of Korea. Privacy officer: Min Sang Kim.
