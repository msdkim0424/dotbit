# FiveStudy Kids end-to-end tests

Playwright tests that use FiveStudy Kids the way a family would: a child tapping things, picking answers and tracing letters,
and a parent on `/parent`, signed out or signed in. They run in five setups:

| Project | Browser | Size |
| --- | --- | --- |
| `chrome-ipad-landscape` | Google Chrome (installed on this Mac) | 1024x768, touch |
| `chrome-ipad-portrait` | Google Chrome | 768x1024, touch |
| `chrome-phone` | Google Chrome | 390x844, touch |
| `webkit-ipad-landscape` | Playwright WebKit (the engine of iPad Safari), iPad user agent, `isMobile` | 1024x768, touch |
| `webkit-ipad-portrait` | Playwright WebKit | 768x1024, touch |

```sh
cd e2e
npm install                  # once
npx playwright install webkit   # once (about 100 MB); Chrome is the one already on the Mac
npm test                     # everything, on a snapshot of the last commit (about 15 minutes)
E2E_NO_PROD=1 npx playwright test tests/parent.spec.ts --project=chrome-phone   # one file, one setup, no production build
npm run test:live            # the working tree as it is right now (skips the production-build tests)
E2E_REF=<sha> npm test       # any commit
npm run report               # the last HTML report
```

They also run in the Repl, in the three Chrome setups, with the Chromium Replit provides: `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
npm ci && npm test` in its Shell. Delete `node_modules`, `.app` and `test-results` afterwards, or they are published too.

## How it works

- **Snapshot.** `snapshot.mjs` copies the app as of a commit (default `HEAD`) into `e2e/.app`. Several people edit
  the app at once, and a half-saved file would show up as a failure that isn't real.
- **Two servers**, both started by the suite and never reused (stop leftovers with `lsof -ti :5184,5185 | xargs kill`):
  - **5184:** the Vite dev server, hot reload off. It exposes `data-item` on the session's `<main>`, which the driver reads.
  - **5185:** `vite build`, served by `replit-static.mjs`, which answers like Replit's static host (`/play` redirects to
    `/play/`, a missing path is a plain 404). This is the production build, with the service worker, for `offline.spec.ts`.
- **No real account server.** `tests/fixtures.ts` answers every `/api/*` request at the network layer with an
  in-memory account: sign-in links and codes, sessions, and the family routes the sync uses, each parent seeing only their
  own family (the same rules as `artifacts/api-server/src/routes/family.ts`, which is tested on its own against
  Postgres in `artifacts/api-server/test`). One account is shared by every browser context in a test, so two
  contexts are two devices of one family. `account.setOffline(context, true)` cuts one device off. Any request the
  stub doesn't know fails the test. Every spec imports `test` from `./fixtures`, so even signed-out tests can prove
  nothing was sent.
- **Nothing makes a sound.** `silence` in `tests/fixtures.ts` runs in every page and keeps whatever the app plays from
  reaching the speakers, in WebKit too, which can't be muted from outside.
- **Speech is faked** (`fakeSpeech`): every line ends after 40 ms, and a test can read what Nora said.
- **The session driver** (`playSession`, `answer` in `tests/helpers.ts`) reads the puzzle from `data-item` and asks
  the engine's own `answerOf()` for the right answer, so a new item kind needs no driver change. Sounds and writing
  are answered by hand: lighting dots, and tracing every stroke with the mouse.
- **The curriculum** (`curriculum.spec.ts`) mounts one task at a time through `src/session/tasks/harness.dev.tsx`, for
  every skill in the engine's `ALL_SKILLS`.
- **The recorded voice** (`voice.spec.ts`) turns clips on (`localStorage["dotbit:voice"]="clips"`) and hooks Web Audio
  to see which clip file plays when, next to the fake device voice's own timing.
- **Layout audit** (`audit` in `tests/helpers.ts`: targets under 48px, sideways scrolling, cut-off text, text too near
  the window's side) runs on every screen and goes to `e2e/shots/<project>/audit.jsonl`. `rules.spec.ts` fails on any
  of it. Screenshots are taken only with `E2E_SHOTS=1`, and traces of failures only with `E2E_TRACE=1`. The disk on
  this Mac is tight: delete `test-results`, `shots` and `.app` after a run.

## Files

| File | What it covers |
| --- | --- |
| `tests/rules.spec.ts` | The ten rules in `docs/DESIGN.md` that a browser can measure, on every page: nothing jumps while it loads, no coloured side strips, a clean layout audit, and the right ground before the app has loaded |
| `tests/landing.spec.ts` | The landing page: how many words it has, Play opens the app, the three puzzles can be played, Nora falls asleep and wakes at a tap, each friend shows its habit |
| `tests/session.spec.ts` | First night end to end (right, wrong once, wrong twice), all-right session, second session, reload mid-session, stopping, sound off, the grown-ups' corner and several children |
| `tests/strict.spec.ts` | Mute after stop and replay, the ten-minute limit, phone held sideways, keyboard and real-touch press-and-hold (Chrome only), Number Stairs |
| `tests/curriculum.spec.ts` | Every skill: right at levels 1 to 3, wrong, "let me show you" to the end, right after, and the layout |
| `tests/parent.spec.ts` | `/parent` signed out (add, rename, delete, sign-in link and code) and signed in (sync, sign out, remove from this device, offline, delete my account or every child's data while offline) |
| `tests/two-devices.spec.ts` | One night on the iPad continued on a phone and back; two devices changing the same child while one is offline |
| `tests/offline.spec.ts` | Production build: direct visits, and `/play` and `/parent` working offline, or on a slow connection, after one visit |
| `tests/voice.spec.ts` | Recorded clips: a whole night (order, no overlap, the right clip for the words), sound off, stopping, clips offline |
| `tests/edge.spec.ts` | Corrupt, old and wrong-shaped saves, an unknown buddy, a long name, no localStorage, no speech |
| `tests/smoke.spec.ts` | Every route loads with no errors or failed requests |
