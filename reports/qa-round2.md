# QA round 2: WebKit and Chrome, the new curriculum, /parent, offline, two devices

**Tested commit:** `5580263` ("Privacy page: Korea section…"). Work in progress was run against `3ec64c0`.
**Suite:** `e2e/` (see `e2e/README.md`), 77 tests in each of five setups. These are Chrome (the copy installed on
this Mac) at iPad landscape 1024x768, iPad portrait 768x1024 and phone 390x844, and Playwright WebKit (the engine
of iPad Safari, with an iPad user agent, `isMobile` and touch) at iPad landscape and portrait. Every Supabase
request goes to a stub at the network layer (`e2e/tests/fixtures.ts`), so no test touched the real project.

## Results at `5580263`

| Setup | Passed | Failed | Skipped |
| --- | --- | --- | --- |
| Chrome, iPad landscape | 75 | 1 | 1 |
| Chrome, iPad portrait | 75 | 1 | 1 |
| Chrome, phone | 76 | 1 | 0 |
| WebKit, iPad landscape | 72 | 1 | 4 |
| WebKit, iPad portrait | 72 | 1 | 4 |
| **Total (385)** | **370** | **5** | **10** |

- **The 5 failures** are one real bug, the same test in every setup (finding 1).
- **Skipped:** the phone-held-sideways test runs only in the phone setup. The three real-touch press-and-hold tests
  run in Chrome only: Playwright's WebKit can tap but cannot hold a touch down.
- **Fixed in the suite this round:** the session driver could hang when a session ended between two of its looks,
  which happened under WebKit load. It now checks the page without waiting (`state()` in `tests/helpers.ts`).

## Findings, most serious first

### 1. MEDIUM: coming back online doesn't sync; offline changes wait for the next save or page load

Owner: **accounts** (`src/account/sync.ts`). Test: `parent: offline: the header says so, and 'remove from this device'
is not offered`, which fails in all five setups.

Steps: sign in on `/parent`, add a child and let it sync, turn the network off, rename the child, then turn the
network back on and wait.
**Expected:** the rename reaches the account within a few seconds, and the header chip "Offline, saved here" goes away.
**Actual:** after 20 seconds nothing has been sent and the chip still says "Offline, saved here". A reload sends it
straight away.

The same holds for a night played while offline. In `two-devices: two devices change the same child while one is
offline`, the phone's offline note reached the account only when the phone opened `/parent` again. Nightly sessions
on a flaky home Wi-Fi are the case the offline-first design is for: the note waits until the app is next opened online.

Oddly, the two offline **deletions** ("Delete my account", "Delete every child's data") do finish by themselves,
about 1.5 s after reconnecting. Only ordinary changes wait.

`sync.ts` has no `online` listener (`scheduleSync` says "Errors wait for the next save or sign-in"). Fix: call
`scheduleSync(0)` on `window` `online`, and on `visibilitychange` when the page becomes visible and the last pass
failed. The test turns green once it is fixed.

### 2. MEDIUM: the parent page shows 18 of the 26 skills by their code names

Owner: **parent** (`src/parent/skills.ts`, `SKILL_WORDS`). Only the original 8 skills have plain words. Under
"What Mina knows" a parent reads the fallback names:

- **Math:** Subitize, Compare, One more, One less, Count 20, Take see, Bonds 5, Take cover, Bonds 10, Make ten
- **Reading:** First sound, Last sound, Sight words, Digraph, Read digraph, Read blend
- **Writing:** Write letter 2, Write number

"Subitize" and "Digraph" are teacher jargon. "Take see" and "Take cover" read as nonsense, and "Write letter 2" as
a bug. Screenshot: `e2e/shots/chrome-ipad-landscape/55-parent-offline.png` (the "What Leah knows" list).
Suggested words:
- Subitize: "Seeing how many without counting"
- Take see: "Taking away from a group they can see"
- Take cover: "Taking away when some are hidden"
- Bonds 10: "Pairs that make 10"
- Digraph: "Two letters, one sound (sh, ch, th)"
- Write letter 2: "Writing harder letters"

A unit test that every skill in `ALL_SKILLS` has an entry would stop this happening again.

### 3. LOW: the child's name on `/parent` sits in a box shorter than its text

Owner: **parent** (`ParentHome.tsx`, the `h1#child-name`, which uses `leading-none truncate`). The audit measures the
name as needing 41px of height while its box is 34px (36 and 30 on a phone), in Chrome. With `overflow:hidden`, the
parts of letters that hang below the line (g, j, p, q, y) would be cut. I haven't checked this by eye, because the
test names (Mina, Leah) have no such letters. A name like "Peggy" would show it.

### 4. LOW: the "Privacy" link in the account card is 50x19px

Owner: **parent**. An inline text link, in every setup. Small for a thumb, and parents use this page on phones.

### 5. LOW (design note): in iPad portrait, the "compare" task's two cards are very tall and its things small

Owner: **learning** (`CompareTask` in `tasks/NumberTasks.tsx`). Both cards stretch the full height, about 850px,
with the things to compare (about 55px) in the middle. It is still easy to answer, just sparse.
Screenshot: `e2e/shots/webkit-ipad-portrait/40-skill-compare.png`.

### Note: on a phone, the `/parent` header hides who is signed in

Owner: **parent**. The email or "On this device" line is `hidden sm:block`. The account card lower down still says
"Signed in as …", so nothing is lost. A parent checking whether they are signed in has to scroll.

## What passes

**Everything from round 1, in WebKit as well as Chrome:** the first night end to end, the "let me show you" round,
reload and resume, stopping, mute, the grown-ups' corner, several children, the ten-minute limit, odd saves, no
storage and no speech. In Chrome, holding with a real touch no longer taps whatever opens underneath (round 1's top
finding). All of round 1's small findings are fixed too: target sizes, the duplicated screen-reader label, the
arrow-keys hint, and long names.

**Curriculum: all 26 skills, in all five setups** (`curriculum.spec.ts`). The 18 new ones are subitize, compare,
one more and one less, count to 20, take away seen and hidden, bonds to 5 and 10, make ten, first and last sound,
sight words, digraph, read digraph, read blend, a second letter set, and numbers. Each skill is:
- answered right at levels 1, 2 and 3, and marked right;
- answered wrong and marked wrong, with a hint;
- shown by the buddy to the end, then answered right after the showing;
- checked for layout: no task overflows the window, no target is under 48px, and no text is cut off.

The test also checks that its skill list matches the engine's `ALL_SKILLS`, so a 27th skill can't slip by untested.

**`/parent` signed out:**
- Adding a child, playing from the parent page, and seeing the night and note there.
- A signed-out device sends nothing to Supabase: the stub's log stays empty.
- The sign-in link refuses a bad address and sends a good one with a link back to `/parent`.
- Renaming, two children, and deleting a child's data (with "Keep it").

**`/parent` signed in (stub):**
- Signing in sends the device's child to the account.
- Sign out keeps the children on the device and in the account.
- "Sign out and remove from this device" is only offered once everything is synced, removes the family from the
  device, and the family comes back on the next sign-in.
- Offline, the header says so and "remove from this device" is disabled.
- **Delete my account while offline:** the family is gone from the device at once, the pending notice shows, and
  it finishes on reconnect: the account is deleted and the page is signed out.
- **Delete every child's data while offline:** works the same way.

**Offline, production build** (`vite build` plus `vite preview`), Chrome and WebKit:
- Direct visits to `/`, `/play`, `/parent`, `/privacy` and `/terms` load with no errors.
- After one visit to the landing page, `/play` opens offline: set up a child and play the first puzzle, with the
  web font coming from the cache.
- Reloading `/play` offline mid-session resumes it.
- `/parent` reopens offline.
- A page never visited (`/privacy`) gives the app, not the browser's offline error page.

**Two devices, one account** (`two-devices.spec.ts`), all five setups:
- Mina plays a full night on the iPad. The parent signs in on a phone and sees the night, the note and identical
  progress. Mina plays a little more on the phone, and the phone renames her. The iPad, reopened, has both notes,
  the new name and the combined progress, and there is still one night.
- A second test: the iPad renames a child while the phone plays offline. Both changes end up in the account once the
  phone is back.

## Not covered yet

- **A held touch in WebKit:** Playwright can't hold a touch down in WebKit, so round 1's lifted-finger fix is
  confirmed in Chrome only. The fix is in shared code, but check it on a real iPad.
- **Real iPad Safari:** audio unlock, real voices, the add-to-home-screen app and Safari's storage limits. Playwright
  WebKit on a Mac is the same engine, not the same browser.
- **The real Supabase project:** row-level security is modelled in the stub, not tested against Postgres (the
  accounts workstream has `src/account/rls-check.sql` for that). The email link itself isn't tested either; tests
  start from a stored session.
- **Number Stairs gameplay**, beyond opening it.
