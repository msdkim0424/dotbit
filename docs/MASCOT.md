# Nora and her friends

Nora is the face of FiveStudy Kids: in the app, on the home screen, in links and in films. Use her first. The friends come
one at a time, for the thing each of them is about.

## Who they are

| | Who | In the code | What they always do | Their page |
| --- | --- | --- | --- | --- |
| **Nora** | A sheep. Her wool is beads, and a child puts one in every night | `nora` | Sleeps. Dreams of a word from tonight | `/dream`, `/color`, `/make`, `/chart` |
| Hank | A blue dinosaur | `bibo` | Counts everything from one | `/hank` |
| Viv | A yellow bunny | `lumi` | Reads the first letter and guesses the rest | `/viv` |
| Deb | A coral cat | `mochi` | Mixes up b and d | `/deb`, `/b-and-d` |
| Jeff | A green animal, nobody knows which | `pip` | Guesses before he counts | `/jeff` |
| The lambs | Nora's. One for every 25 nights, in the beads that child picked | `beads/lambs.ts` | Look out from behind her when they can't wait | |

The lambs have no names. Every child gives their own.

The friends make the mistakes that children make (`session/engine.ts` tells the same four apart), so a parent sees their own
child in one of them. Nobody laughs at them, and nobody corrects them.

- `/which` asks a parent which one is theirs, in four things they say every day. `/a-hank`, `/a-viv`, `/a-deb` and `/a-jeff`
  are the same page: what somebody got is in the picture of the link they send.
- **Nora looks for it** (`session/lookout.ts`). A parent says which one sounds like their child: after adding a child, on the
  parent page, or by pressing Play on a friend's page (`/play#deb`). On three nights some of the puzzles are ones where it would
  show. Each note says how often it did, and the third one has the answer: "Yes, often. In three nights: 5 of 9." Two weeks
  later she looks again and says if it is less. The count is of real answers, and "No." is an answer too. What was asked stays
  on the device, and what she saw is in the notes.
- If nobody asked, the parent page still says it when it happened often enough: "Mina is a bit like Deb" (`parent/like.ts`).
- The child is never told any of this, and the puzzles are as hard as ever. A letter turned round never holds anybody back.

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

`/color` asks it on paper: 177 beads with something to work out on each, and what comes out is what she dreams about. There
are 16 pictures (`landing/hidden.ts`: a sheep for 2027, eleven words from the app, and the four friends), each in five kinds:
numbers, adding, taking away, past ten, and b or d.

- It is for people who don't know the app: parents who look for something to print, and teachers, who print 25 of them. So
  there is a line for a name, what the grown-up has to know is on the sheet, and the code on it opens `/play`.
- The same address always prints the same sums, so a teacher can check one sheet against the other. Send a link to one kind:
  `/color/#frog/adding`, `/color/#deb/b-or-d`.
- Search and Pinterest want a picture that is a file, so `color-frog.jpg` is a sheet a child is halfway through. After a
  change to the sheet: `node src/landing/tools/make-icons.mjs color`.
- In the app it is what a grown-up is offered on a Friday, with tonight's dream and math the child can do (`lib/page.ts`).

## Deb turned around is a bed

Turn the b and the d in her name around and it says "bed", with a post at each end: b is the first one and d is the last. So she
yawns, lies down in her own name and pulls up the blanket. It is the best joke any of them has, and it is also how a child
remembers which letter is which.

`/b-and-d` is six pages to print around it. Type "b and d" into Google, and what it suggests is worksheets, posters and
reversals (January 2027). Those people want something to print now, so there is nothing to sign up for.

- The order is the one teachers use: b alone until it is easy, and then d. So b has a page to trace and a page to find it, d has
  one to trace, and both are on the last two. The pictures go with how a letter is written: first the bat, then the ball, and
  first the drum, then the stick.
- The pages are files in `public/sheets`, because search, Pinterest and a school's printer want a file. They and the PDF are
  drawn by `node tools/sheets/shoot.mjs`, and what each of them is called is in `src/landing/sheets.ts`.
- The code on them opens `/play#deb`, where Nora looks for b and d on three nights.
- `/b-and-d-ko` is the page in Korean. In Korea too people look for pages to print (파닉스 워크시트, 알파벳 따라 쓰기), and the six
  are the same ones, because English is what the child is learning. Each page tells a search engine where the other one is. Both
  are `WORDS` in `sheets.ts`: run `node src/landing/tools/make-korean.mjs` after changing the Korean.
- If people come, the next ones are p and q, and then a page for Hank (counting on a strip of ten).

## 2027 is her year

It is the year of the sheep, the only one until 2039, and nobody has told the sheep. That is the whole joke, in the films
`year` and `year-ko` and on a card to send:

- `/2027`: Nora is asleep. "Tell her" wakes her, it rains beads, and the card goes on to the next person. The sender's name is
  behind the # of the link, which a browser never sends to a server. The page says that we don't see it, so keep it that way.
- `/2027-ko` is the same card in Korean, with red beads: in Korea it is the year of the red sheep. Many people there send a
  picture for the New Year and not a link, so it can be one ("그림으로 보내기").
- **노라 sounds exactly like 놀아**, "play". "노라랑 놀아요" is "play with Nora" twice, and the one line in Korean to keep.

| When | What |
| --- | --- |
| January 1 to 3 | Both films, and the card |
| February 5 | The film again, in the United States as "her year starts tomorrow". The year of the sheep begins on Saturday, February 6 |
| February 6 and 7 | The card, first in Korean: Seollal is Sunday the 7th, and everybody writes to everybody |

On January 1 and 2 and from February 5 to 7 the note after a session offers the card too (`lib/next.ts`).
For another year, or another language: `landing/card.ts`.

## Films

All drawn by the app's own code, 1080 by 1920, with nothing important outside the middle: `node tools/film/shoot.mjs [names]`
in `artifacts/prism-studio`.

Nora tells them, in the voice she has in the app. She says the words that come up (`told`, in `tools/film`), and nobody talks while
somebody else does: `shoot.mjs` complains. `shoot.mjs --lines` lists what isn't recorded yet, and `tools/voice/mac.py` says it on
a Mac, for nothing. In Korean there is only music, because nobody would understand that voice.

- `dreams` goes into one dream after the other and never ends. It is the one to start with.
- `dream-frog`, `dream-sun` and so on are one word in Nora's dream, sound by sound. There is time for a child to read it before
  the picture comes. A picture of beads in `tools/film/pictures.ts` is all a new one needs.
- `beads` and `lamb` belong together. The first one stops at night 24, and something looks out from behind her. The second one
  is night 25, and asks what the lamb should be called.
- `shoes` is the one that parents know from home: "Shoes on, please." It ends on the question that `/which` answers.
- `bed` is the joke about Deb's name, what it is good for, and the pages to print. It has a reason to watch in the first second, to
  save it, and to open the page, so try it early. `bed-ko` is the same in Korean.
- `sheep`, `yawn` and `habits` are about her sleep, her yawn and her friends.
- `deb`, `viv`, `hank` and `jeff` (`tools/film/nights.ts`) are the advertisements. Each asks one question that a parent can answer
  about their own child, and then shows the real thing: three nights, Nora with her looking glass, and what the note says. The four
  answers are different on purpose. If it always said "yes, often", nobody would need to look. Each ends on that friend's page.

They are drafts in the Promo Videos gallery until the owner says otherwise. No child is in any of them, by voice or by
picture, and no emoji either: those drawings belong to Apple and Google.

### Two weeks of them

One a day, on TikTok, Instagram, YouTube Shorts and X, at 9:30 in the morning in Korea. In winter that is 7:30 in the evening
in New York, when parents sit down. Put the question in the first comment.

| Day | Film | The question | Link |
| --- | --- | --- | --- |
| 1 | `dreams` | How far did you get? | `/dream` |
| 2 | `bed` | What works at your house? | `/b-and-d` |
| 3 | `shoes` | Which one is yours? | `/which` |
| 4 | `dream-sun` | What should she dream about tomorrow? | `/dream` |
| 5 | `yawn` | Did you yawn? | `/` |
| 6 | `dream-bee` | What should she dream about tomorrow? | `/dream` |
| 7 | `beads` | What is behind her? | `/chart` |
| 8 | `dream-duck` | What should she dream about tomorrow? | `/dream` |
| 9 | `lamb` | What should the lamb be called? | `/chart` |
| 10 | `dream-hat` | What should she dream about tomorrow? | `/dream` |
| 11 | `habits` | Which one is yours? | `/which` |
| 12 | `dream-egg` | What should she dream about tomorrow? | `/dream` |
| 13 | `sheep` | How many did you count? | `/` |
| 14 | `dream-sheep` | What should she dream about tomorrow? | `/dream` |

After that, she dreams what people asked for. Every word a child reads in the app is recorded already, so a new dream needs
a picture of beads and nothing else. Look at two numbers after a week: how many watched to the end, and how many opened the
page. Pay to show only a film that did better than the others by itself.

## Picture posts

`node tools/posts/shoot.mjs [names]` draws them into `tools/posts/.out`, for Instagram, Threads, TikTok and Pinterest.

- `deb`, `viv`, `hank` and `jeff` are to swipe through: the question, three things that help, when to ask somebody, and three
  nights. They give the help away. A parent can do all of it at home without us, and that is why somebody saves one or sends it
  on. Ask for theirs in the text: "What works in your class?"
- `deb-ko` and `viv-ko` are the same in Korean, for parents who do English with their child at home (엄마표영어). The page they
  lead to is in English, so look at how many come before anybody translates it.
- `bed` and `bed-ko` are five moments of that film, and lead to `/b-and-d` and `/b-and-d-ko`.
- `which` asks about all four, and leads to `/which`.
- `pin-deb` and so on have all of it on one tall picture, for Pinterest. "Send these as a picture" on a friend's page sends the same.
  `pin-bed` is for the pages to print.

The words are in `src/landing/friends.ts`, with the pages they come from. What a post says has to be on one of those pages.

## Stickers

`node tools/stickers/shoot.mjs` makes 18 short loops for chats: good night, psst, five more minutes, b or d.

- Telegram takes the `.webm` from anybody: send them to its @Stickers bot. GIPHY takes the `.gif`, and from there people find
  them in Instagram and in most chats.
- The `.webp` are WhatsApp's kind. It takes a set of them from an app only, so they wait until we have one.
- KakaoTalk's shop doesn't take drawings made with AI, or a brand's own characters. A `.gif` in a chat is fine.
- The words on them have to be short enough to read at the size of a thumb.

## From an advertisement to the first night

A friend's page is where an advertisement ends, so the first screen has the question, Play, and "Remind me at 7:30 PM" for a
parent whose child is asleep or at school: three evenings in their own calendar, each with the link where Nora looks for it.

Instagram, TikTok and the like open a link in a browser of their own, and what a child plays there can't be found the next
evening. So Play leaves for the phone's own browser where there is a way (`lib/outside.ts`): Instagram, Threads, Facebook,
Messenger, KakaoTalk and LINE. TikTok, X, Snapchat and Pinterest on an iPhone let nothing out. There "Who's playing?" says what
to press, and the reminder is a link to send to themselves. No advertisement should count on TikTok alone.

## The first second

Most people who tap a film are on a phone, inside TikTok or Instagram. So the words, the buttons and the animals at the top are
in each page's own file, and there before any script is (`tools/first`). After a change to how they look, make the pictures
again: `node src/landing/tools/make-icons.mjs first`.

## What brings a family back

- An answer about their own child. "Does yours mix up b and d?" takes three nights, and every note says how many are left. It is
  also the promise for an advertisement: it is true, and it is not about us. A link for it: `/deb`, where Play has her look for it.
  On the night the answer is yes, there is something to send to a friend: "We have a Deb. Which one is yours?"
- Her coat, the lamb it is for, and what she dreams tonight. From 21 beads on, the next lamb looks out from behind her now
  and then, and nobody says why.
- One thing to do next under the note, or nothing (`lib/next.ts`): a reminder in their own calendar, an account to keep the
  beads safe, Nora on the home screen, a picture of her to send after 3, 7, 14 and 25 nights, a chart to print, and on a
  Friday a page to color in the morning.
- The chart (`/chart`) is on the fridge when no screen is on. A child finds the next number and colours that bead, and the
  code on it opens tonight's ten minutes. Families without the app can use it for any ten minutes, and see hers at the bottom.
- No notifications, no emails, no offers. It asks once, and what they did isn't asked for again on that device.

`counts.sql` says whether it works. **Don't run it on real families yet:** the privacy page has to say first that we count
how many children come back, as totals without names.

## The name

The brand is **FiveStudy Kids**. Nora is who you meet there, so an app, a shop or a toy is never called "Nora" or "노라" alone.
A first look on January 1, 2027, at live marks with that name for apps, toys and education (classes 9, 28 and 41). It is not a
lawyer's answer:

| | Who has it | For what |
| --- | --- | --- |
| United States, apps and education | Nobody for children | Others have it for medical software, television software, recipes, and research (Elsevier's "Nora AI") |
| United States, toys | Maison Battat, who make Our Generation dolls (registration 7226392) | Dolls, their clothes and playsets. Not soft toys by name, but close to them |
| United States, things with her on them | Norway's Best (registration 6202640) | Bags, cups and lunch boxes |
| Korea, apps | 주식회사 올디비, "노라 (Norra)" (registration 45-0070787) | Software and phone apps. It ends on January 10, 2027 unless they renew it, and they can until July 10 |
| Korea, toys and education | Nobody for that name alone | 청우펀스테이션 have "노리·노라" for both |

Others use the name for children without a mark that we found: Nora Kids Lab (learning games and pages to print, ages 4 to 8)
and Hey, It's Nora Shae! (a cartoon). So people will know ours by her wool and not by her name: show the beads first.

## Before paying for an advertisement

- Ask a trademark lawyer about "Nora" (see below), and search for the sheep's picture and the four other names.
- Listen to every film. They were made on a computer with its sound off. A speech recogniser understood what is said in all of
  them over the music, but nobody has heard yet if they sound nice.
- Look at Google Search Console and count what people type. `node tools/announce.mjs` tells Bing, Naver and others about new
  pages after a publish. Google reads the sitemap by itself.
- Press Play on `/deb` from a post in Instagram, Threads, TikTok and KakaoTalk, on an iPhone and on Android. The ways out come from
  a table that somebody else keeps, and these apps change.
