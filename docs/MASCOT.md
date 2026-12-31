# Nora and her friends

Nora is the face of FiveStudy Kids: in the app, on the home screen, in links and in films. Use her first. The friends come
one at a time, for the thing each of them is about.

## Who they are

| | Who | In the code | What they always do | Their page |
| --- | --- | --- | --- | --- |
| **Nora** | A sheep. Her wool is beads, and a child puts one in every night | `nora` | Sleeps. Dreams of a word from tonight | `/dream`, `/make`, `/chart` |
| Hank | A blue dinosaur | `bibo` | Counts everything from one | `/hank` |
| Viv | A yellow bunny | `lumi` | Reads the first letter and guesses the rest | `/viv` |
| Deb | A coral cat | `mochi` | Mixes up b and d | `/deb` |
| Jeff | A green animal, nobody knows which | `pip` | Guesses before he counts | `/jeff` |
| The lambs | Nora's. One for every 25 nights, in the beads that child picked | `beads/lambs.ts` | Look out from behind her when they can't wait | |

The lambs have no names. Every child gives their own.

The friends make the mistakes that children make (`session/engine.ts` tells the same four apart), so a parent sees their own
child in one of them. Nobody laughs at them, and nobody corrects them.

## How Nora behaves

- **Asleep, awake, asleep.** A child wakes her by popping her bubble. After ten minutes she goes back to sleep, and that is
  the end of it.
- **One bead a night**, picked by the child. When all 25 are in, a white lamb comes out from behind her and she gives it the
  coat, bead by bead. It stays next to her, and she starts again with white wool. So a bead never goes away.
- **She is never sad that somebody was away.** She was asleep. No days in a row to lose, no "I miss you", no "one more?".
- **She says only what is recorded** (`tools/voice/README.md`). For the rest she is a sheep: she bleats, yawns and snores
  (`lib/throat.ts`, `lib/sfx.ts`).
- **She never sells anything to a child.** What is for grown-ups is behind a button to hold, or on the parent page.

## What do sheep dream about?

That is the question outside the app, because it has a new answer every night. `/dream` goes a hundred dreams down, and people
can send how far they got. In the app she asks it at bedtime, and the note tells a parent to ask it in the morning.

## Films

All drawn by the app's own code, 1080 by 1920, with nothing important outside the middle: `node tools/film/shoot.mjs [names]`
in `artifacts/prism-studio`.

- `dreams` goes into one dream after the other and never ends. It is the one to start with.
- `dream-frog`, `dream-sun` and so on are one word in Nora's dream, sound by sound. There is time for a child to read it before
  the picture comes. A picture of beads in `tools/film/pictures.ts` is all a new one needs.
- `beads` and `lamb` belong together. The first one stops at night 24, and something looks out from behind her. The second one
  is night 25, and asks what the lamb should be called.
- `sheep`, `yawn` and `habits` are about her sleep, her yawn and her friends.

They are drafts in the Promo Videos gallery until the owner says otherwise. No child is in any of them, by voice or by
picture, and no emoji either: those drawings belong to Apple and Google.

## What brings a family back

- Her coat, the lamb it is for, and what she dreams tonight. From 21 beads on, the next lamb looks out from behind her now
  and then, and nobody says why.
- One thing to do next under the note, or nothing (`lib/next.ts`): a reminder in their own calendar, an account to keep the
  beads safe, Nora on the home screen, a picture of her to send after 3, 7, 14 and 25 nights, and a chart to print.
- The chart (`/chart`) is on the fridge when no screen is on. A child finds the next number and colours that bead, and the
  code on it opens tonight's ten minutes. Families without the app can use it for any ten minutes, and see hers at the bottom.
- No notifications, no emails, no offers. It asks once, and what they did isn't asked for again on that device.

`counts.sql` says whether it works. **Don't run it on real families yet:** the privacy page has to say first that we count
how many children come back, as totals without names.

## Before paying for an advertisement

- Search for the names and the sheep as trademarks, in Korea and in the United States, for apps, toys and education.
- Listen to every film. They were made on a computer with its sound off.
- Open the link from inside Instagram, TikTok and KakaoTalk. A family that starts there is saved only in there, so an account
  matters more to them than to anybody else.
