# The buddy's recorded voice

The buddy's lines are recorded ahead of time and ship as small MP3 files in `public/voice/`, listed in
`src/session/clips.json` (the app reads `clips.txt`, the same list in a quarter of the space). The app plays a clip when it has one and uses the device's own voice for the rest, which is
only lines with the child's name in them. Nothing is sent anywhere to be spoken while a child plays: under Korea's
privacy law (and our own promise), no child data leaves the device for speech.

## Recording new lines

When a line in `src/session/lines.ts` or a word in `src/session/content.ts` changes, `voicePieces.test.ts` fails until it
is recorded.

1. `node tools/voice/enumerate.ts --missing > lines.tsv` lists what has no clip yet (`--list` lists everything).
2. Copy `lines.tsv` and `tools/voice/gpu/` to a machine with a 96 GB NVIDIA GPU and run `./setup.sh`, then
   `./record.sh lines.tsv`. Ours is an AWS g7e.2xlarge at about $3.40 an hour: **ask Minsang before starting it, and stop it
   afterwards.** Setting up takes two minutes, a few lines take ten, and all of them take about two hours.
3. Copy the `final/` folder back and run `node tools/voice/publish.ts final`. It copies the clips, writes the list, and
   deletes files nothing plays any more. Clips already in the app stay, so recording only what is missing is enough.
4. Raise `VOICE_VERSION` in `public/sw.js` only when the voice itself changes. File names come from what is in the file, so
   a clip that was recorded again reaches every device anyway.

Without a new recording, `node tools/voice/publish.ts` just tidies up after lines were removed.

### A few lines, on a Mac

Renting the GPU for a handful of lines isn't worth it. `mac.py` says them on a Mac with Apple silicon, with MOSS-TTS-Nano, the
smallest of the family (0.1B, Apache 2.0, 0.3 GB), which copies the same 14 seconds:

```
node tools/voice/enumerate.ts --missing | uv run tools/voice/mac.py app final
node tools/voice/publish.ts final
```

Most of what it says is worse than the clips in the app, and a take now and then is as good. So it says a line up to 96 times, and
keeps one only if it is as natural and as much like her as the app's own clips of that length are, and if every word is heard. That
takes about half a minute for a line. The big model needs 17 GB and doesn't fit next to anything else. Words alone, drawn-out words
and single sounds still need the GPU, and so does any language but English.

What Nora tells in the films is made the same way (`docs/MASCOT.md`).

## What gets recorded

`enumerate.ts` lists every line the session can say without the child's name: every question, hint, "let's do it
together" line and praise, for every item the engine can make, plus the numbers, every word plainly and drawn out for
sounding out, and 40 single speech sounds. 7,979 clips, 97 MB.

Lines whose parts combine in many ways are played from pieces instead of being recorded whole: "Which one starts like dog?
dig, sun, or cat?" (the question, each word, then "or cat?"), "Cat! You read it!" ("Cat!" then the praise) and "dog, dig."
(two drawn-out words). `src/session/voicePieces.ts` decides how a line maps to clips, and both the app and this tool use it.

A few lines are built inside the task screens, not in `lines.ts`. They're copied into `enumerate.ts` under "TASK SCREENS".
If one changes, the test won't notice, but a dev run will: open the console during `/play` and read `window.__dotbitVoice`
(`misses` lists lines spoken without a clip).

## The voice

"host-33": a voice that didn't exist before. MOSS-VoiceGenerator made it from this description: "A friendly young woman who
hosts a gentle preschool show. Sweet, bright, soft voice with a smile, warm and patient, standard American English, crisp and
clear words, relaxed pace." It isn't a copy of a real person. It came out ahead of 119 other voices made the same way,
on how natural it sounds, how clearly words come across, and how steady it stays.

`gpu/voice/host-33.wav` is the 14 seconds that MOSS-TTS v1.5 copies the voice from. MOSS is free for products (Apache 2.0) and
runs on a machine we rent, so nobody else's terms decide who may listen. (Google's rule out apps for under-18s, which is why
the first 1,773 clips, made with Gemini, were replaced.)

## How a clip is chosen

Nobody can listen to 45,000 takes, so programs do:

- **Every line is said at least four times** (drawn-out words 18 times), and again when no take is good enough.
- **Two listeners have to hear the right words.** Whisper writes down words and wav2vec2 writes down speech sounds. For a
  single word, Whisper also has to pick it out of the 80 words that sound most like it.
- **Of the takes that are right, the best-sounding one wins** (UTMOS, which guesses how natural people would call it),
  less a little for a pitch that jumps, a long stop, or an abrupt end.
- **A word alone comes out rushed**, so it is said after a run-up ("The word is: … cat.") and cut off.
- **Words are drawn out by the voice itself.** Stretching a normal recording sounded like a machine. Given a sample of
  drawn-out words (`gpu/voice/drawn-*.wav`), the voice does it by itself.
- **Single sounds are cut out of drawn-out words.** Asked for "sss", the voice says "ess". Sounds that are over too quickly
  are held longer, and the try kept is the one most like the others and least like any other sound.
- **The finished MP3s are listened to once more**, all of them (`gpu/verify.py`). One that sounds wrong is dropped, and
  the next best take gets its turn.

The recording of December 30, 2026, as heard in that last check:

| | Clips | Heard word for word | How natural it sounds, of 5 | The worst 1 in 20 |
| --- | --- | --- | --- | --- |
| Lines | 7,163 | 99.4% | 4.43 | below 4.21 |
| Words | 310 | 99.7% | 4.14 | below 3.32 |
| Drawn-out words | 466 | 97.9% | 3.76 | below 2.88 |

Most of what is left are sentences that are wrong on purpose. Whisper quietly mends "Last week, Sam drop the egg", so
there the speech sounds decide.

Clips are mono, 24 kHz, 32 kbps for lines and 40 kbps for words and sounds, trimmed and evened out to -18 LUFS. At 24 kbps
single words were marked down from 4.2 to 4.0. On an iPhone or iPad with the side switch on silent, Safari 17+ is asked for
"playback" audio so the voice is still heard, as the device voice is.

The service worker fetches nothing ahead: a clip is kept once it has been played, or fetched for the next puzzle
(`preloadItem`), in a cache of its own of at most 800 clips.

Automated browsers (`navigator.webdriver`) keep the device voice, so the e2e suite's fake speech still sees every line;
`localStorage["dotbit:voice"] = "clips"` turns clips on there, `"device"` turns them off anywhere.
