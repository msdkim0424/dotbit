# Talking with the buddy

A trial on the `talk-turn` branch. It is off unless this is set on the device: `localStorage["dotbit:talk"] = "1"`.
Nothing here is on the live site, which still promises "no microphone".

## What it does

Once a night, after a sum the child gets right by themselves, the buddy asks **"How did you know? Tell me!"** The child
talks, the buddy says one thing back, and the next puzzle comes. The grown-up's note gains one line, such as
"Said they made groups to work out 4 + 2."

- What the buddy can say is a fixed list (`talk.ts`). Nothing is made up on the spot.
- When it isn't sure what it heard, it says "Thanks for telling me!" and claims nothing.
- What a child knows never depends on being heard right. The spoken answer only feeds the note.
- Staying quiet, tapping Skip, or saying no to the microphone all lead straight to the next puzzle.

## What leaves the device

Nothing. The speech model is downloaded once (about 130 MB: 105 for the model, up to 27 for the part that runs it) and
then works with no internet. The sound is dropped as soon as it has been read, and the words are not saved. Only the idea
("groups") and the sum are kept. `e2e/tests/talk.spec.ts` cuts the internet before the child speaks and fails if the page
asks for anything, or if the microphone is still open afterwards.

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
| "How did you know?" after a sum | Explaining thinking is what teachers ask for (CCSS MP3, SL.K.6) | Built here |
| "What happened next?" after a story | Retelling a story (RL.K.2). Children understood a story better when a voice agent [asked them about it](https://academic.oup.com/chidev/article/93/2/e149/8255019) as it went | Same listening. Each question needs its own list of ideas, and a test |
| Count together out loud | Counting aloud (K.CC.A.1) | No, see above |
| Say the letter sound | Phonics (RF.K.2, RF.K.3) | No, see above |
| Chat about anything | | Not planned. When Common Sense Media tested three AI toys, [27% of what they said](https://institute.commonsensemedia.org/risk-assessments/ai-toys) wasn't suitable for children |

## The buddy's voice

| | MOSS on a GPU, recorded ahead | MOSS on a GPU, live | Phonon on the iPad |
| --- | --- | --- | --- |
| What leaves the device | Nothing | The buddy's words, and the child's name, go to our server | Nothing |
| Works offline | Yes | No | Yes |
| Can say the child's name | No | Yes | Yes |
| Cost | About $30 once: nine hours of GPU for all 7,106 lines | About $722 a month in Seoul, always on | None |
| Size on the device | About 100 MB for all of them, 25 MB for the 1,773 clips recorded today | None | 65 MB |

MOSS-TTS-Realtime (1.7B), the MOSS model we set up, only speaks, and needs a GPU with about 14 GB free. The small one
(MOSS-TTS-Nano) is 764 MB and took longer to make a line than the line lasts, on two threads, so neither fits an iPad.
Phonon needs one thread and starts speaking in under 0.1 seconds.

Other MOSS models do listen, but the smallest ([MOSS-Transcribe-Diarize](https://huggingface.co/OpenMOSS-Team/MOSS-Transcribe-Diarize),
0.9B) is twelve times the size of the Whisper model used here. It would have to run on our server, so the child's voice
would leave the iPad. MOSS-TTS-Realtime can also take the listener's own voice as context: never send it a child's.

Today's 1,773 clips were made with the Gemini API, and [Google's terms](https://ai.google.dev/gemini-api/terms#age-requirements)
rule it out for apps "directed towards" people under 18. We only play finished files, so it isn't clear the rule covers
them, but it is a good reason to move to a voice of our own. MOSS has no such rule.

Some of MOSS's sample voices copy real people and cartoon characters. A shipped voice has to be one we designed:
MOSS-VoiceGenerator makes a new one from a written description. All three MOSS models are free for products (Apache 2.0),
and so is Phonon, which FiveStudy already uses for free accounts.

## Before any family uses this

1. The landing page and privacy page say FiveStudy Kids never uses the microphone. Both have to change first.
2. A grown-up turns it on, behind the same gate as the rest of the grown-up pages. In Korea a child under 14 needs a legal
   guardian's consent, and we have to check it really is the guardian (PIPA Article 22-2).
3. In the US, a child's voice may be used without consent only to answer that child, then deleted at once, and the
   privacy page has to say so ([16 CFR 312.5(c)(9)](https://www.ecfr.gov/current/title-16/section-312.5)). Nothing reaches
   us here, but the page should still say it.
4. In the App Store, recording needs clear consent and a clear sign while it is on (guideline 2.5.14).
5. Try it on a real iPad, in Safari, with real children in a real room.

## Trying it

The model isn't in this repo. It is in the Repl at `.local/talk-ear` (148 MB, kept through restarts, never published),
with the test clips and, in `measure/`, the scripts that made the model and scored the 351 answers. In the Repl's Shell:

```sh
EAR=~/workspace/.local/talk-ear
EAR_DIR=$EAR pnpm --filter @workspace/prism-studio run dev
EAR_DIR=$EAR TALK_CLIPS=$EAR/clips pnpm --dir e2e exec playwright test tests/talk.spec.ts
```

To make the model again: export `openai/whisper-base.en` to ONNX, let the encoder take less than 30 seconds of sound,
store it with 8-bit weights as `whisper-base.en/`, and put ONNX Runtime's files beside it in `ort/`.
