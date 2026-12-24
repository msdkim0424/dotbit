# QA round 1: the `/play` session and smoke tests of the other pages

**Tested commit:** `6888a91` ("Plan: /classic is off"). Earlier runs: `b929f87` and `b581c53`.
**How:** Playwright in Google Chrome (headless) at iPad landscape 1024x768, iPad portrait 768x1024 and phone 390x844
(plus phone held sideways, 844x390). Speech is faked so every line ends in 40 ms. Suite and instructions: `e2e/README.md`.
**Result at `6888a91`:** 84 tests: **75 passed, 7 failed, 2 skipped**. All 7 failures are real bugs (findings 1 and 2).
Screenshots are in `e2e/shots/<size>/`, which every run rewrites. Run `cd e2e && npm test` to see them again.

## Findings, most serious first

### 1. HIGH: lifting the finger after a press-and-hold taps whatever the hold just opened (touch only)

Owner: **session-shell** (`HoldButton` in `session/TenMinutes.tsx`). This is behind 6 of the 7 failures.

`HoldButton` calls `onDone` on a timer while the finger is still down. The new screen renders under the finger, and
the browser's normal click on release lands on whatever is there now. A mouse never shows this, because the pointer
capture keeps the click on the old button; a touch shows it every time. I hit it in three places:

| Where | Size | What happens on release | Test |
| --- | --- | --- | --- |
| Ready screen, **Grown-ups** | all three | The corner opens, and the release presses **Change name or buddy**: the parent lands on the edit screen. | `strict: touch-holding Grown-ups on the ready screen` |
| Stop sheet, **Grown-ups: hold to stop** | both iPads | The session stops, and the release presses the big **Keep playing** button on the ready screen: **the session starts again** at the same puzzle and the buddy starts talking. The grown-up's stop is undone. | `strict: touch-holding 'hold to stop'` |
| Bye screen, **Grown-ups: press and hold** | phone | The note opens, and the release presses **See every night on the parent page**: the app jumps to `/parent` and the note screen is gone. | `strict: a touch press-and-hold opens the note` |

Steps (iPad portrait, stop sheet): play two puzzles, tap X, press and hold "Grown-ups: hold to stop" until it fires,
then lift the finger.
**Expected:** the session stays stopped. **Actual:** it starts again at puzzle 3.
Screenshots: `e2e/shots/ipad-landscape/34-after-touch-stop.png` (the session running again after the stop) and
`e2e/shots/ipad-landscape/33-grown-ups-after-touch-hold.png` (the edit screen after opening the corner).

Two ways to fix it: wait for the finger to lift (fire `onDone` on `pointerup` once the hold time has passed), or,
when the timer fires, ignore the next click on the page (a one-time click listener in the capture phase that calls
`preventDefault` and `stopPropagation`, removed after about 600 ms). The tests use a real touch through Chrome's
DevTools protocol (`touchHold` in `tests/strict.spec.ts`), so they will turn green once it's fixed.

### 2. MEDIUM: a long name pushes the ready screen past the edge on a phone

Owner: **session-shell** (`Ready` heading, and likely the `Bye` heading too).
Steps: on a phone, set up a 20-letter name (the field's limit), for example "Maximilianaaaaaaaaaa".
**Expected:** the name wraps or shrinks. **Actual:** "Hi Maximilian…" runs off both sides and the page scrolls
sideways (401px in a 390px window). Real double names reach 20 letters too ("Maximilian-Alexander").
Screenshot: `e2e/shots/phone/13-long-name-ready.png`. Test: `edge: a very long name fits on every screen`.
Fix: `break-words` / `overflow-wrap:anywhere` on the heading, or a smaller font size for long names.

### 3. LOW: touch targets under 48px

| Target | Size | Where | Owner |
| --- | --- | --- | --- |
| Sound dots 1 to 5 | 45x45 | Sounds task, phone (the only one a child touches) | learning (`tasks/SoundsTask.tsx`) |
| "Close Number Stairs" | 40x40 | Number Stairs, every size | session-shell (`components/NumberStairs.tsx`) |
| "See every night on the parent page" | 281x24 | Note screen | session-shell |
| Header logo "DOTBIT home" | 119x32 | Landing, privacy, terms | landing |
| Footer links Play, Parents, Privacy, Terms | 31 to 57 wide, 39 tall | Landing, privacy, terms | landing |
| "Read the privacy policy" | 198x34 | Landing | landing |
| "Dotbit home" | 119x32 | `/parent` header | parent |
| Number keys and counters | 47 and 46 tall | Phone held sideways only | session-shell (just under; low) |

Source: the audit in `e2e/shots/<size>/audit.jsonl`.

### 4. LOW: screen readers hear "press and hold" twice

Owner: **session-shell**. `HoldButton` adds ". Press and hold." to labels that already say it, so the bye button reads
"Grown-ups: press and hold. Press and hold." Drop the suffix, or drop it from those labels.

### 5. LOW: Number Stairs tells a child on an iPad to "use the arrow keys"

Owner: **session-shell** (`NumberStairs.tsx`). The hint reads "Tap a stair, or use the arrow keys." on touch devices.
Show the arrow-keys part only when there is a keyboard (`(hover: hover) and (pointer: fine)`).
Screenshot: `e2e/shots/ipad-portrait/32-stairs.png`.

## Found in earlier runs, already fixed by `6888a91` (the tests now pass)

- **A save with nulls where lists should be crashed the page** (`Cannot read properties of null (reading 'filter')`)
  at `b929f87`. The new `migrate()` in `store.ts` cleans it up.
- **Sound off came back on its own after stop and replay**: at `b929f87` the button said "Turn sound off" while the
  voice stayed muted. Mute is now remembered (`d578cd8`).
- **Phone held sideways**: at `b929f87` the session was 620px tall in a 390px window and the question scrolled out of
  view. It fits now.
- **Header X and speaker buttons** were 44px and "Change name or buddy" was 39px tall at `b929f87`. All are 48px now.

## What passes (each at all three sizes)

- First night end to end: setup (Start stays off until a name is typed), 12 puzzles answered right, wrong once and
  wrong twice. Every puzzle missed twice gets the "let me show you" round before the last try. Then the bye screen,
  a quick tap that does *not* open the note, a hold that does, the note, the saved night, notes and progress, and
  "Play again".
- An all-right session never needs the buddy to show how; a second session keeps the first one's progress.
- Reload mid-session: "4 of 12 done tonight", then **Keep playing** resumes at puzzle 5 and finishes.
- Stopping: X asks first, **Keep playing** returns to the same puzzle, and after a grown-up stops nothing keeps talking.
- Sound off: no speech, and the words still show in the bubble.
- Grown-ups' corner (with a mouse): change the name and keep progress, add a second child, switch between children.
- The ten-minute limit (fake clock moved on 11 minutes) ends the session after the puzzle on screen.
- Enter opens the bye screen's grown-ups button for keyboard users.
- Saves that are corrupt, in the old one-child format, null-shaped, or name a buddy that doesn't exist; localStorage
  that throws (private mode); no `speechSynthesis` at all. None of them throws an error.
- `/`, `/parent`, `/classic` (now shows the landing page), `/privacy`, `/terms` and an unknown path load with no
  console errors and no failed requests.

## Not covered yet (for round 2)

- **Safari/WebKit.** iPads run Safari, and these runs used Chrome only. Playwright's WebKit needs a separate browser
  download; the disk was too full to try it this round. Sounds, speech unlock and pointer capture behave differently there.
- Real voices: speech is faked, so the timing of real speech isn't tested.
- Signing in, sync, and the parent dashboard beyond its first load (accounts and parent).
- Number Stairs play itself (only opening it is covered).
- The learning worker's uncommitted task screens: the driver handles them through `answerOf()`, but they only get
  tested once they are committed.
