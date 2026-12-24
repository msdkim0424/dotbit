# QA final pass

**Tested commit:** `04ef44b`. It includes the reconnect sync (`fb3a63e`), the parent skill names (`a466cdd`), the
compare layout (`9f6b21b`) and the recorded voice (`c4a18fb`, `fdf2518`).
**How:** the `e2e/` suite, 82 tests in each setup. The full suite ran once with `E2E_NO_PROD=1`, plus one run of the
production-build tests (offline, and voice clips offline).

| Setup | Passed | Failed | Skipped |
| --- | --- | --- | --- |
| Chrome, iPad landscape | 81 | 0 | 1 |
| Chrome, iPad portrait | 81 | 0 | 1 |
| Chrome, phone | 82 | 0 | 0 |
| WebKit, iPad landscape | 77 | 1 | 4 |
| WebKit, iPad portrait | 77 | 1 | 4 |

- **Skipped:** the phone-held-sideways test (phone only), and the three real-touch press-and-hold tests (Chrome only:
  Playwright's WebKit can't hold a touch).
- **The two WebKit failures** are the same low finding below.

## Recorded voice (new `tests/voice.spec.ts`, clips forced on with `localStorage["dotbit:voice"]="clips"`)

All passed in all five setups. The test watches Web Audio: which file each source plays, when it starts and stops,
and when the device voice speaks.

- **A whole night:** 24 lines played from clips and 2 from the device voice, the two lines with the child's name
  ("Hi Mira! Ready to play?" and the goodbye).
  - Every clip loaded, and every one is in the manifest.
  - Clips played one after another, never two at once, and never over the device voice.
  - Where the line on screen has a clip of its own, that clip was the one played (23 of 24 lines).
- **Sound off** stops the playing clip at once, and nothing plays until sound comes back on. Then clips play again.
- **Stopping** leaves nothing from the puzzle playing.
- **Offline, production build:** after one night online, a reload with the network off plays the same opening clip
  from the cache.

## Round 2 findings: all fixed

- **Reconnect sync:** an offline rename reaches the account by itself after reconnecting, in all five setups
  (`parent: offline…`). Before, it waited for a reload.
- **Skill names:** all 26 skills have plain words on `/parent` at every size, the phone included. The new test opens
  the "Not started yet" sections and checks that none shows a code name.
- **Name tails:** "Peggy" fits its heading box. The Privacy link is 48px tall. The skill list has no layout problems.
- **Compare task:** in iPad portrait the cards are now 326x220, where before they stretched to about 850px.

## New finding

### LOW: offline before any clip is cached, the voice fetches clips that can't load, and WebKit logs about 30 errors

Owners: **session-shell** (`src/session/voice.ts`, which fetches clips to warm them) and **landing** (`public/sw.js`).
Test: `offline: after one visit to the landing page…`, which fails in WebKit only.

Steps: visit `/` online (no clip has been played yet), go offline, open `/play`, set up a child and press Play.
**What happens:** `voice.ts` fetches the clips it warms and the ones for the first puzzle. The service worker has
none of them cached, its `respondWith` promise rejects, and WebKit logs
"FetchEvent.respondWith received an error: TypeError: Load failed" for each. The child hears the device voice
instead, so nothing is broken, but a first night offline is all device voice. Clips are cached only once played.
These warm-up fetches also happen when clips are switched off.

Suggested fixes:
- `sw.js`: offline, answer a clip that isn't cached with a plain `504` response instead of a rejected promise.
- `voice.ts`: skip warming when `navigator.onLine` is false or clips are off.
- Optionally: after the first online visit, cache the clips for the opening lines, so a first night offline still
  sounds like the buddy.

## Suite changes

- Added `tests/voice.spec.ts`, and the round 2 recheck test in `tests/parent.spec.ts`.
- The fake device voice now records when each line starts and ends, and cancels lines the way a real voice does.
- The disk is tight, so the suite writes no screenshots unless `E2E_SHOTS=1`, no traces unless `E2E_TRACE=1`, and
  no HTML report.
