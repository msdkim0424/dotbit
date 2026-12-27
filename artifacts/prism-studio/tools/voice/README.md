# The buddy's recorded voice

The buddy's lines are recorded ahead of time and shipped as small MP3 files in `public/voice/`, listed in
`public/voice/manifest.json`. The app plays a clip when it has one and uses the device's own voice for
anything else, mostly lines with the child's name. Nothing is ever sent anywhere to be spoken while a child
plays: under Korea's privacy law (and our own promise), no child data leaves the device for speech.

## Making the clips

```sh
cd artifacts/prism-studio
GOOGLE_API_KEY=… VOICE_CONCURRENCY=16 node tools/voice/generate.ts
```

- Safe to re-run: a clip already made and checked is kept. Only new or changed lines are recorded.
- `--limit 20` makes only the first 20 missing clips; `--only "Ten!"` remakes one line; `--redo` remakes all.
- Every clip is listened to before it's kept. A line is transcribed and must match its words exactly; a single
  speech sound is judged in IPA and must be the pure sound. A clip that fails three times (five for sounds)
  is left out, and the app says that line with the device voice. Results are in `tools/voice/checks.json`.
- The raw speech is kept outside the repo (`$VOICE_RAW`, default a `dotbit-voice-raw` folder in the system temp
  folder), so changing the encoding needs no new recordings: `--reencode` rebuilds every clip from it. If it's
  gone, the next run simply records again (about 2,000 requests, roughly a dollar).
- When a line in `src/session/lines.ts` or a word in `content.ts` changes, run the generator again; clips that
  nothing uses any more are deleted.

`node tools/voice/enumerate.ts` counts what would be recorded (`--list` prints every line).

## What gets recorded

`enumerate.ts` lists every line the session can say without the child's name: every question, hint, "let's do
it together" line and praise, for every item the engine can make, plus counting (0 to 20), every word plainly
and stretched out for sounding out, and the 38 single speech sounds: about 1,775 clips, 25 MB.

Lines whose parts combine in many ways are played from pieces instead of being recorded whole:
"Which one starts like dog? dig, sun, or cat?" (the question, each word, then "or cat?"), "Cat! You read it!"
("Cat!" then the praise) and "dog, dig." (two stretched-out words). `src/session/voicePieces.ts` decides how a
line maps to clips, and both the app and the generator use it. A line recorded whole that never comes out
right is also played from its sentences when they have clips.

A few lines are built inside the task screens, not in `lines.ts`. They're copied into `enumerate.ts` under
"TASK SCREENS". If one changes, `src/session/voicePieces.test.ts` won't notice, but a dev run will: open the
console during `/play` and read `window.__dotbitVoice` (`misses` lists lines spoken without a clip).

## The voice

Gemini `gemini-3.1-flash-tts-preview`, voice **Leda**, asked to sound "warm and cheerful, like a kind buddy
talking to a five-year-old, clear and unhurried". Five other voices were tried on the same three lines
(Sulafat, Achernar, Autonoe, Puck, Vindemiatrix) and ranked by a listening model for warmth, gentleness,
clarity for a young child, and how it would wear after a hundred plays. Leda came second, first and second,
the steadiest of all; Vindemiatrix won two lines but sounded raspy on the third, and Puck drifted between
sounding female and male.

**Don't record more with Gemini.** Google's terms rule out apps for people under 18; see "The buddy's voice" in
`docs/LAUNCH_PLAN.md`.

The newer `gemini-3.8-flash-tts` is faster but read the style directions aloud ("Gently, kindly, I think…"),
so it isn't used.

Clips are mono MP3, 24 kHz, 24 kbps, silence trimmed and loudness evened out (EBU R128, -18 LUFS), which Safari
on iPhone and iPad plays through Web Audio (checked in WebKit). A listening check heard no difference from
32 kbps, including on s, f and th. On an iPhone or iPad with the side switch on silent, Safari 17+ is asked for
"playback" audio so the voice is still heard, as the device voice is.

The service worker fetches nothing ahead: a clip is cached once it has been played, or fetched for the next
puzzle (`preloadItem`), in its own cache of at most 800 clips.

## Checks at a glance

- 1,773 of 1,775 clips passed (`checks.json`): 17 lines passed only on the second, targeted listen; b, g, w and y
  have a faint trailing vowel, as teachers say them. Missing: the sound "l" (heard as a vowel every time) and
  stretched-out "bus" (heard as "boss"); those fall back to a note and the device voice.
- `src/session/voicePieces.test.ts` checks that every line a night can say (sampled independently of the
  generator) has a planned recording, that every Finding is covered, and that the shipped clips cover at least
  97% of planned lines.
- Automated browsers (`navigator.webdriver`) keep the device voice so the e2e suite's fake speech still sees
  every line; `localStorage["dotbit:voice"] = "clips"` turns clips on there, `"device"` turns them off anywhere.

## Swapping the voice (the AWS model)

Everything that makes speech goes through one interface in `source.ts`:

```ts
interface ClipSource {
  id: string;                                                    // in every file name
  speak(text: string, speed: "normal" | "slow"): Promise<Pcm>;   // a line
  sound(sound: string, hint: SoundHint, attempt: number): Promise<Pcm>; // one speech sound
}
```

`Pcm` is raw mono 16-bit audio and its sample rate. To use another model, write a `ClipSource` for it (an
HTTP call to the AWS server), and set `source` in `generate.ts` to it. Its `id` goes into every file name, so
the next run records everything again with the new voice, and the old files are removed. The checker
(`ClipChecker`, Gemini listening back) is separate and can stay or be swapped the same way.
