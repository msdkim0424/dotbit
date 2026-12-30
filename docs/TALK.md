# Talking with the buddy

Off until a grown-up turns it on, for one device: parent page, "Talking to the buddy" (`#talk`, `src/parent/Talk.tsx`).

## What it does

Once a night, after a sum the child gets right by themselves, the buddy asks **"How did you know? Tell me!"** The child
talks, the buddy says one thing back, and the next puzzle comes. The grown-up's note gains one line, such as
"Said they made groups to work out 4 + 2."

- One more, one less, and filling up a five or a ten count as sums, so a new child is asked on the first night: at the
  sixth puzzle, if everything before it was right.
- What the buddy can say is a fixed list (`src/session/talk.ts`). Nothing is made up on the spot.
- When it isn't sure what it heard, it says "Thanks for telling me!" and claims nothing.
- What a child knows never depends on being heard right. The spoken answer only feeds the note.
- Staying quiet, tapping Skip, or saying no to the microphone all lead straight to the next puzzle.

## What a grown-up agrees to

The screen says what happens, asks them to confirm they are the child's parent or guardian, asks the browser for the
microphone, and downloads the speech model: 124 MB, once. The yes and the model are kept on the device, not in the
account. Turning it off deletes both. If the browser throws the model away to make room, the parent page shows "Off" and
the buddy stops asking until someone turns it on again.

- **Raise `YES_VERSION` in `src/session/ear.ts` when the screen promises something different.** Everybody is asked again.
- Korea: a child under 14 needs a legal guardian's consent (PIPA Article 22-2).
- US: a child's voice may be used without consent only to answer that child, then deleted at once, and the privacy page
  has to say so ([16 CFR 312.5(c)(9)](https://www.ecfr.gov/current/title-16/section-312.5)). Nothing reaches us here, but
  the page says it anyway.
- App Store: recording needs clear consent and a clear sign while it is on (guideline 2.5.14). The microphone is on only
  while the big microphone button is lit.

## What leaves the device

Nothing. Once the model is saved, all of it works with no internet. The sound is dropped as soon as it has been read, and
the words are not saved. Only the idea ("groups") and the sum are kept. `e2e/tests/talk.spec.ts` cuts the internet before
the child speaks and fails if the page asks for anything, or if the microphone is still open afterwards.

## How well it understands children

Tested on 351 answers from 56 American children in kindergarten and grade 1, explaining how they counted
([JIBO Kids Corpus](https://github.com/balaji1312/Jibo_Kids), CC BY 4.0). Each answer was labelled by hand first. The
rules were written on half of the children; these scores are from the 202 answers of the other half.

| What does the listening | Right | Missed the idea | Wrong idea | Runs on | Allowed in a product |
| --- | --- | --- | --- | --- | --- |
| A person's transcript | 96% | 3% | 1% | | |
| **Whisper base, English, 105 MB (used here)** | **83%** | **14%** | **3%** | iPad | Yes, MIT |
| Whisper base with children's speech added | 80% | 16% | 4% | iPad | No, its recordings are for research only |
| Whisper small with children's speech added | 82% | 14% | 4% | too slow for an iPad | No, the same |
| Parakeet 0.6B | 84% | 13% | 3% | our own server | Yes, CC BY 4.0 |

"Right" counts staying general when a child gave no clear reason. The bold row was measured with the same files, library
and settings the app uses. One rule was added afterwards, for "by twos" heard as "my shoes"; it changed none of these scores.

[pasketti-word](https://huggingface.co/drivendata/pasketti-word) is the one to try next. It came out this year, learned
from 3,600 children, and its makers report half the errors of Whisper (17% of words against 34%). Products may use it. It
needs a GPU, so it would run on our server and not on the iPad, and it hasn't been tested here.

**Speed**, in Chromium on one thread of a server: 0.6 to 1.2 seconds to read an answer. It has not been tried on a real
iPad yet.

**The sound has to be made smaller carefully.** The model takes 16,000 samples a second and microphones give 48,000.
Keeping every third one folds the high part of a child's voice back down as noise, and Safari's answers came out wrong.
`ear.worker.ts` filters it out first.

**Waiting.** Children stop to think halfway through. Ending the turn after 1.5 seconds of quiet would cut off 12 answers
in 100; after 2.5 seconds, 4 in 100. So it waits 2.5 seconds and reads ahead while it waits.

## What it can't do

- **Single words and letter sounds.** On its own, one word is heard wrong 56% of the time in grade 1 and 91% in
  kindergarten. Phonics stays with tapping.
- **Counting out loud.** On the ten recordings of a child counting to four or more, it got the last number right seven
  times. Too few to be sure of, and not good enough to build on.
- **Other accents.** Children in China aged 6 to 8 reading English aloud had 52% of words heard wrong, against 46% for
  the American children. It has never been tested on children in Korea.

## Where talking could go next

| Talk | Why | Ready? |
| --- | --- | --- |
| "How did you know?" after a sum | Explaining thinking is what teachers ask for (CCSS MP3, SL.K.6) | In the app |
| "What happened next?" after a story | Retelling a story (RL.K.2). Children understood a story better when a voice agent [asked them about it](https://academic.oup.com/chidev/article/93/2/e149/8255019) as it went | Same listening. Each question needs its own list of ideas, and a test |
| Count together out loud | Counting aloud (K.CC.A.1) | No, see above |
| Say the letter sound | Phonics (RF.K.2, RF.K.3) | No, see above |
| Chat about anything | | Not planned. When Common Sense Media tested three AI toys, [27% of what they said](https://institute.commonsensemedia.org/risk-assessments/ai-toys) wasn't suitable for children |

## The buddy's voice

Recorded ahead of time with MOSS-TTS on a GPU we rent by the hour (`artifacts/prism-studio/tools/voice/README.md`).
Two other ways were looked at:

| | Recorded ahead (used here) | MOSS on a GPU, live | Phonon on the iPad |
| --- | --- | --- | --- |
| What leaves the device | Nothing | The buddy's words, and the child's name, go to our server | Nothing |
| Works offline | Yes | No | Yes |
| Can say the child's name | No: the device's own voice does | Yes | Yes |
| Cost | About $7 to record everything | About $722 a month in Seoul, always on | None |
| Size on the device | 97 MB on our site; a device keeps up to 800 clips it has played | None | 65 MB |

MOSS-TTS-Realtime (1.7B) needs a GPU with about 14 GB free. The small one (MOSS-TTS-Nano) is 764 MB and took longer to
make a line than the line lasts, on two threads, so neither fits an iPad. Phonon needs one thread and starts speaking in
under 0.1 seconds. All of them are free for products (Apache 2.0).

Other MOSS models do listen, but the smallest ([MOSS-Transcribe-Diarize](https://huggingface.co/OpenMOSS-Team/MOSS-Transcribe-Diarize),
0.9B) is twelve times the size of the Whisper model used here. It would have to run on our server, so the child's voice
would leave the iPad. MOSS-TTS-Realtime can also take the listener's own voice as context: never send it a child's.

## Where the speech model is

It is too big for git (105 MB), so it sits in `artifacts/prism-studio/tools/ear/whisper-base.en/`, which git ignores and
Publish does not. A copy is in the Repl at `.local/talk-ear/whisper-base.en`, with the test clips and, in `measure/`, the
scripts that made the model and scored the 351 answers.

- `tools/ear/plugin.ts` puts it on the site at `/ear/1/`. A build without it stops with an error, so it can't go missing
  unnoticed. Files that aren't the ones that were tested (`tools/ear/model.json`) stop the build too.
- Replit's host answers 500 for a file over 32 MB, so the big ones go out in pieces of 16 MB. The device joins them, and a
  download that breaks off goes on from the last whole piece.
- A new model goes in a new folder (`EAR_HOME`, `EAR_CACHE` and `AT`), because devices never look at a saved one again.
- To make it again: export `openai/whisper-base.en` to ONNX, let the encoder take less than 30 seconds of sound, and store
  it with 8-bit weights.

The tests need both the model and the clips:

```sh
cd e2e && EAR_DIR=../artifacts/prism-studio/tools/ear TALK_CLIPS=~/workspace/.local/talk-ear/clips npx playwright test tests/talk.spec.ts
```

## Still to do

Try it on a real iPad, in Safari, with real children in a real room.
