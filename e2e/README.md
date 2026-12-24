# DOTBIT end-to-end tests

Playwright tests that play the ten-minute session the way a child would: tapping things, picking answers,
tracing letters. They run at three sizes: iPad landscape (1024x768), iPad portrait (768x1024) and phone (390x844).

```sh
cd e2e
npm install          # once; uses the Google Chrome already on this Mac, no browser download
npm test             # tests the last commit (a snapshot of HEAD in e2e/.app)
npm run test:live    # tests the working tree as it is right now
E2E_REF=<sha> npm test   # tests any commit
npx playwright test -g "first night" --project=phone   # one test, one size
npm run report       # open the last HTML report
```

- The suite starts its own Vite dev server on port **5184** with hot reload off. It never reuses a server that's
  already running there, so stop any leftover one first (`lsof -ti :5184 | xargs kill`).
- By default it tests a snapshot of the last commit, not the files on disk: several people edit the app at once,
  and a half-saved file would show up as a failure that isn't real.
- Speech is faked (`fakeSpeech` in `tests/helpers.ts`): every line ends after 40 ms, and the test can read what the
  buddy said. Headless Chrome has no voices, and a real voice would make each session take minutes.
- The session driver (`playSession`) reads the puzzle from `data-item` on the session's `<main>` (dev builds only)
  and asks the engine's own `answerOf()` for the right answer, so a new item kind needs no driver change. Sounds
  and writing are answered by hand: lighting dots, and tracing each stroke with the mouse.
- Screenshots and a layout audit (touch targets under 48px, sideways scrolling, cut-off text) go to
  `e2e/shots/<size>/`. They are rewritten on every run and not committed.

| File | What it covers |
| --- | --- |
| `tests/session.spec.ts` | First night end to end (right, wrong once, wrong twice), all-right session, second session, reload mid-session, stopping, sound off, the grown-ups' corner and several children |
| `tests/strict.spec.ts` | Mute after stop and replay, the ten-minute limit, phone held sideways, keyboard and touch press-and-hold, Number Stairs |
| `tests/edge.spec.ts` | Corrupt, old-format and wrong-shaped saves, an unknown buddy, a long name, no localStorage, no speech |
| `tests/smoke.spec.ts` | `/`, `/parent`, `/classic`, `/privacy`, `/terms` and an unknown path load with no errors or failed requests |
