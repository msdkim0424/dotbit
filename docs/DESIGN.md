# How FiveStudy Kids looks

For every screen people see: the landing page, the session, the parent page and the legal pages. Who Nora and her friends are,
and how they behave: `MASCOT.md`.

## The ten rules

The owner's rules for every FiveStudy screen (2026-12-24, from "How to unslop your UI" by @gkurttech). They win over
anything else in this file.

1. **No coloured strip down one side** of a card, a row or a message. Colour fills a shape or stays out of it.
2. **Delete extra text.** No line that explains the page, repeats a label or says what a button does.
3. **One popup at a time.** Never one on top of another.
4. **Plain words.** Name the thing: "Math", "Add a child". No slogans.
5. **Look at it again and delete more.** Greetings, number tiles, decoration.
6. **A badge is for an exception:** offline, not synced. Never one on every row.
7. **Nothing jumps.** Pictures have a size, and what comes later has its place kept.
8. **The whole row can be pressed.** No small "View" or "Open" inside it.
9. **Study real apps** before drawing a common screen.
10. **One look from the first paint to the content.** `index.html` paints the right ground before any code has loaded.

## The look

**Grounds.** Each screen stands on one flat colour (`lib/ground.ts`), and the next one rises into it as a hill
(`components/Hill.tsx`).

| Ground | Where |
| --- | --- |
| Yellow | The landing page, choosing who plays |
| Sky, pink, deep green | Math, reading, writing, and the friends' own pages. Sky is `/make` too |
| Night | The goodbye, the stairs, "After ten minutes, it stops.", `/dream`, and `/2027` until somebody tells her |
| The buddy's own (`BUDDY_GROUND`) | "Hi Maya!", the top of the parent page, signing in |
| White | Reading for grown-ups: notes, settings, privacy, terms |

**What a colour means.** White is for choosing or reading. Ink does something (yellow on the dark grounds). Yellow has
just been touched, or is right. Red deletes. A wrong answer has no colour: it shakes and lets go.

**Beads.** Everything drawn is beads, and only a bead has a shadow. They are round and solid, in two kinds:

- **A bead to count** stands for one thing: to count, to trace, the night so far, the week. In CSS it is `.bead`, on a
  canvas `beads/paint.ts`, and both use `beads/bead.svg`, so the light always comes from the top left.
- **Small beads** make one shape together: the buddies, the pictures, the stairs. 26 across, closed up so nothing shows
  through (`as: "dot"` in `beads/paint.ts`).
- **Nora's wool** is big beads, white until a child puts a coloured one in (`beads/wool.ts`).

No bead has a hole. The first ones did, and people told us the buddies looked frightening: a dark middle looks like a
staring eye, and even [four-year-olds are uneasy looking at clusters of holes](https://www.nature.com/articles/s41598-023-29808-1).

Don't bring in another style of drawing. Icons are Lucide, for controls only.

**Faces.** A buddy's eyes are big, round and low on the face, with a light in each; under them pink cheeks and a small
smile. The face is drawn on top of the beads (`beads/buddy.ts`), never made of them, and nothing covers the smile.
No wide grins, no teeth, no pointed horns.

**Type.** Gabarito everywhere: 800 for titles, 700 for labels, 500 to 600 for reading. Sentence case. One size of big
title for each kind of screen, and `fitTo` (`lib/fit.ts`) so a long name gets smaller instead of breaking.

**Shapes.** Round corners, no outlines, no cards inside cards. Rows on white are parted by a 2px line.

**Motion.** Only what answers a touch or shows how: a bead pops in, a wrong one shakes, a buddy jumps. With reduced
motion the buddies stay still and nothing slides.

**The top edge.** Opened from the home screen of an iPhone or iPad, whatever is just under the clock is blurred. `--clear`
(`index.css`) keeps the top row out of there: use it in place of `env(safe-area-inset-top)`.

## Before it ships

- Nothing to press is smaller than 48px, and nothing on a session screen scrolls.
- Look at it at 1024x768, 768x1024, 390x844, 844x390 and a wide window, with a twenty-letter name and with two children.
- Read every word aloud. If the screen works without it, delete it.
- Say only what is true of the app today.
