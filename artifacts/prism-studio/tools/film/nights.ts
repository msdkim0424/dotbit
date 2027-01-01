// "Does yours do this?" A film for each of Nora's friends, for a parent who knows it from home. Nora looks for it on three
// nights, as she does in the app (session/lookout.ts), and then she says how often. The puzzles, what she tells the child and
// what she tells the parent are the app's own, and each film ends on that friend's page, where Play has her look for it.
import type { Actor } from "../../src/beads/acting";
import { SPECIES_META } from "../../src/beads/species";
import type { Spot } from "../../src/beads/paint";
import { WOOL_COLORS } from "../../src/beads/wool";
import { type HabitOf, LOOK } from "../../src/landing/friends";
import { picture, PICTURES } from "./pictures";
import { between, clamp, ease, type Film, INK, NIGHT, NIGHT_HILL, Pile, PINK, SKY, spring, type Stage, SUN, W, WHITE } from "./stage";

/** Half a bar of the tune. Everything changes on one. */
const HALF = (60 / 126 / 2) * 4;
/** The question, Nora with her looking glass, the three nights, the answer, and where to find out. */
const [LOOKS, FIRST, SECOND, THIRD, ANSWER, CARD, ENDS] = [4, 6, 10, 12, 13.5, 19, 23].map((n) => n * HALF);
const NIGHTS = [FIRST, SECOND, THIRD, ANSWER];

const WOOL = Array.from({ length: 9 }, (_, i) => WOOL_COLORS[(i * 2 + Math.floor(i / 5)) % 5]);
const [BLUE, CORAL, WELL] = ["#5aa2ff", "#ff7a6b", "#434652"];

interface Point { x: number; y: number }
/** One puzzle of a night. Times count from when the night begins. */
interface Puzzle {
  /** What is on the card, above the keys. */
  show: (s: Stage, t: number) => void;
  keys: string[];
  /** Where the child's finger goes. It ends on the key it chooses. */
  touches: (Point & { at: number })[];
  picks: number;
  /** The key is right, so it lights up. */
  right?: boolean;
  /** What Nora sees, if it is what she is looking for, and how big the glass is for it. */
  seen?: Point & { at: number; r: number };
  /** Something to hear in it. */
  heard?: (s: Stage, t: number, base: number) => void;
}
interface Asked {
  of: HabitOf;
  /** The second that shows it best. */
  cover: number;
  /** The question, and how big. She says it too, so nobody else does until she has finished. */
  asks: string[];
  size: number;
  told: string;
  /** What the friend does under it. */
  does: (s: Stage, who: Actor, t: number) => void;
  /** Draws the question itself, if it does something too. */
  question?: (s: Stage, t: number) => void;
  /** The app is pink for reading and blue for math. */
  card: string;
  nights: [puzzle: Puzzle, did: number][];
  /** What she tells the child the first night: the app's own line, and which part of the recording. */
  hint: { at: number; line: string; cut: [number, number]; text: string[] };
  answer: string;
  /** What she tells the parent, and says, or what the friend has to say about it. */
  helps?: string[];
  tells?: string;
  ends?: (s: Stage, pile: Pile, t: number) => void;
}

// ---------------------------------------------------------------------------
// The card with the puzzle
// ---------------------------------------------------------------------------

const PAPER = { x: 90, y: 478, w: 900, h: 616 };
const KEY = 210;
const KEYS_AT = PAPER.y + PAPER.h - 52 - KEY / 2;
const SHOWN_AT = PAPER.y + 176;
const keyAt = (i: number, n: number): Point => ({ x: W / 2 + (i - (n - 1) / 2) * (KEY + 36), y: KEYS_AT });

/** The glass over the key that was touched. */
const seenAt = (picks: number, keys: string[], at: number) => ({ ...keyAt(picks, keys.length), at: at + 0.2, r: 138 });

/** A picture, and the letters it could start with. */
const starts = (what: keyof typeof PICTURES, keys: string[], picks: number, at: number): Puzzle => ({
  show: (s) => s.beads(picture(PICTURES[what], W / 2, SHOWN_AT, 268)),
  keys,
  picks,
  touches: [{ ...keyAt(picks, keys.length), at }],
  seen: seenAt(picks, keys, at),
  heard: (s, _t, base) => s.now(base + 0.16) && s.say(what),
});
/** A word to read, and the pictures it could be. */
const reads = (word: string, keys: string[], picks: number, at: number): Puzzle => ({
  show: (s) => s.plain(word, W / 2, SHOWN_AT + 66, 220, INK),
  keys,
  picks,
  touches: [{ ...keyAt(picks, keys.length), at }],
  seen: seenAt(picks, keys, at),
});

const BEAD = 50;
const STEP = 122;
/** Beads in rows, some of them already touched. */
function row(s: Stage, all: Point[], lit: (i: number) => boolean, big: (i: number) => number = () => 1, count = false) {
  s.beads(all.map(({ x, y }, i) => ({ x, y, r: BEAD * big(i), color: lit(i) ? SUN : CORAL })));
  if (count) all.forEach(({ x, y }, i) => lit(i) && s.plain(String(i + 1), x, y + 21, 60, INK));
}
/** `n` beads, and how many they could be. With `from`, each one is touched first, `each` seconds after the last. */
function counts(n: number, keys: string[], picks: number, at: number, from?: number, each = 0.13): Puzzle {
  const wide = Math.ceil(n / 2);
  const all = Array.from({ length: n }, (_, i) => ({
    x: W / 2 + ((i % wide) - (wide - 1) / 2) * STEP, y: SHOWN_AT + (Math.floor(i / wide) - 0.5) * STEP,
  }));
  const touched = from === undefined ? [] : all.map((p, i) => ({ ...p, at: from + i * each }));
  return {
    show: (s, t) => row(s, all, (i) => t >= (touched[i]?.at ?? Infinity), (i) => (from === undefined ? spring(t, 0.16 + i * 0.16, 0.3) : 1)),
    keys,
    picks,
    touches: [...touched, { ...keyAt(picks, keys.length), at }],
    right: from !== undefined,
    seen: from === undefined ? seenAt(picks, keys, at) : undefined,
    heard: (s, _t, base) => touched.forEach((p, i) => s.now(base + p.at) && s.sound("tap", { pitch: i, loud: 0.7 })),
  };
}
/** `a` beads and `b` more, and the child touches every one of them from the first. */
function adds(a: number, b: number, keys: string[], picks: number, from: number, each: number): Puzzle {
  const group = (n: number, middle: number) => {
    const wide = Math.ceil(n / 2);
    return Array.from({ length: n }, (_, i) => ({
      x: middle + ((i % wide) - (wide - 1) / 2) * STEP, y: SHOWN_AT + (n > 1 ? Math.floor(i / wide) - 0.5 : 0) * STEP,
    }));
  };
  // The two groups stand apart, and the middle of both is the middle of the card.
  const [left, right] = [Math.ceil(a / 2) * STEP, Math.ceil(b / 2) * STEP];
  const start = (W - left - right - 90) / 2;
  const all = [...group(a, start + left / 2), ...group(b, start + left + 90 + right / 2)];
  const touched = all.map((p, i) => ({ ...p, at: from + i * each }));
  return {
    show: (s, t) => row(s, all, (i) => t >= touched[i].at, () => 1, true),
    keys,
    picks,
    touches: [...touched, { ...keyAt(picks, keys.length), at: from + all.length * each + 0.16 }],
    right: true,
    seen: { ...all[0], at: from + 0.14, r: 82 },
    heard: (s, _t, base) => touched.forEach((p, i) => s.now(base + p.at) && s.sound("tap", { pitch: i, loud: 0.7 })),
  };
}

function paper(s: Stage, { card }: Asked, { show, keys, picks, touches, right }: Puzzle, t: number, left: number) {
  const { ctx } = s;
  const chosen = touches.at(-1)!.at;
  ctx.save();
  ctx.translate(left, 0);
  ctx.fillStyle = card;
  ctx.beginPath();
  ctx.roundRect(PAPER.x, PAPER.y, PAPER.w, PAPER.h, 72);
  ctx.fill();
  show(s, t);
  keys.forEach((key, i) => {
    const { x, y } = keyAt(i, keys.length);
    const press = i === picks ? 0.07 * (ease(t, chosen - 0.08, chosen) - ease(t, chosen + 0.05, chosen + 0.2)) : 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1 - press, 1 - press);
    ctx.fillStyle = right && i === picks && t >= chosen ? SUN : WHITE;
    ctx.beginPath();
    ctx.roundRect(-KEY / 2, -KEY / 2, KEY, KEY, 54);
    ctx.fill();
    if (key in PICTURES) s.beads(picture(PICTURES[key as keyof typeof PICTURES], 0, 0, 160));
    else s.plain(key, 0, 40, 122, INK);
    ctx.restore();
  });
  // The finger: it is there just before it touches anything, and goes from one thing to the next.
  const next = touches.findIndex((p) => t < p.at);
  const to = next < 0 ? touches.at(-1)! : touches[next];
  const was = touches[next < 0 ? touches.length - 1 : next - 1] ?? { x: to.x + 130, y: to.y + 190, at: to.at - 0.34 };
  const going = ease(t, Math.max(was.at + 0.02, to.at - 0.3), to.at);
  const there = ease(t, touches[0].at - 0.3, touches[0].at - 0.14) * (1 - ease(t, chosen + 0.1, chosen + 0.26));
  if (there > 0) {
    const down = touches.reduce((most, p) => Math.max(most, 1 - Math.abs(t - p.at) / 0.09), 0);
    ctx.fillStyle = `rgb(27 28 33 / ${0.3 * there})`;
    ctx.beginPath();
    ctx.arc(between(was.x, to.x, going), between(was.y, to.y, going), 50 - 9 * clamp(down), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Nora, her looking glass, and what she counts with it
// ---------------------------------------------------------------------------

/** Her looking glass around x, y. `world` draws what is behind it once more, bigger; the handle points at `hand`. */
function glass(s: Stage, x: number, y: number, r: number, times: number, hand: Point, world: () => void) {
  const { ctx } = s;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(x, y);
  ctx.scale(times, times);
  ctx.translate(-x, -y);
  world();
  ctx.restore();
  const bead = r * 0.125;
  const turn = Math.atan2(hand.y - y, hand.x - x);
  const many = Math.floor((Math.PI * (r + bead * 0.6)) / bead);
  const spot = (angle: number, far: number, big: number, color: string): Spot => ({ x: x + Math.cos(angle) * far, y: y + Math.sin(angle) * far, r: big, color });
  s.beads([
    ...Array.from({ length: many }, (_, i) => spot(turn + (i / many) * Math.PI * 2, r + bead * 0.6, bead, SUN)),
    ...Array.from({ length: 4 }, (_, i) => spot(turn, r + bead * (3 + i * 2.3), bead * 1.18, CORAL)),
  ]);
}

const wellAt = (i: number): Point => ({ x: W / 2 + (i - 4) * 78 + (Math.floor(i / 3) - 1) * 34, y: 408 });
const SMALL = 32;

/** What she says, next to her, as in the app. */
function bubble(s: Stage, x: number, y: number, big: number, lines: string[], wide = 388) {
  if (big <= 0) return;
  const { ctx } = s;
  ctx.save();
  ctx.font = "800 100px Gabarito";
  const size = Math.min(64, ((wide - 60) / Math.max(...lines.map((l) => ctx.measureText(l).width))) * 100);
  const high = lines.length * size * 1.16 + 84;
  ctx.translate(x, y);
  ctx.scale(big, big);
  ctx.fillStyle = WHITE;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(44, -34);
  ctx.lineTo(44, 34);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(26, -high / 2, wide, high, 56);
  ctx.fill();
  lines.forEach((line, i) => s.plain(line, 26 + wide / 2, (i - (lines.length - 1) / 2) * size * 1.16 + size * 0.34, size, INK));
  ctx.restore();
}

/** Her place on those nights. TikTok puts its buttons on the right of the lower half, so what she says ends before 940. */
const HERS = { x: 282, floor: 1548, width: 500 };
/** Her eye on the right, in parts of her width, from the middle of her feet. She looks through the glass with it. */
const EYE = { x: 0.12, y: -0.371 };

export function film(a: Asked): Film {
  const { ground, who } = LOOK[a.of];
  const dark = a.of === "jeff";
  const ink = dark ? WHITE : INK;
  const lit = SPECIES_META[who].color;
  return {
    seconds: ENDS,
    cover: a.cover,
    music: [{ kind: "bounce", from: 0, to: CARD - 0.1 }, { kind: "lullaby", from: CARD + 0.35, to: ENDS }],
    play(s) {
      const friend = s.actor(who);
      const nora = s.actor("nora");
      const pile = new Pile(s, [who]);
      const end = new Pile(s, ["bibo", "lumi", "mochi", "pip"], "asleep");
      /** When each of the nine lights up, and from where: the first one of a night comes out of what she saw. */
      const wells = a.nights.flatMap(([{ seen }, did], n) => Array.from({ length: 3 }, (_, i) => (
        seen && i < did ? { at: NIGHTS[n] + seen.at + (i ? 0.62 + i * 0.16 : 0.5), from: i ? null : seen } : { at: Infinity, from: null }
      )));

      const question = (t: number) => {
        s.fill(ground);
        if (a.question) a.question(s, t);
        else s.words(a.asks, { size: a.size, y: 320, color: ink, told: a.told });
        a.does(s, friend, t);
      };

      // She has a good look at you first.
      const looks = (t: number) => {
        const [floor, width] = [1560, 980];
        const eye = { x: W / 2 + EYE.x * width, y: floor + EYE.y * width };
        // In from the left, to one eye and then the other.
        const over = ease(t, 0.98, 1.24);
        const x = between(between(-340, W - eye.x, ease(t, 0.06, 0.44)), eye.x, over);
        const searching = t > 0.5 ? Math.sin((t - 0.5) * 11) * 0.7 : 0;
        const pose = nora.step(s.dt, { mood: "idle", watch: { x: t < 0.4 ? -1 : searching, y: t < 0.4 ? 0 : 0.1 } });
        if (s.now(LOOKS + 0.04)) s.sound("whoosh");
        if (s.now(LOOKS + 0.44)) s.sound("boop", { pitch: 1.5 });
        if (s.now(LOOKS + 1.24)) s.sound("boop", { pitch: 1.7 });
        const world = () => {
          s.fill(NIGHT);
          s.hill(NIGHT_HILL, 1330);
          s.cast("nora", W / 2, floor, width, pose, WOOL);
        };
        world();
        s.words(["Nora looks", "for it."], { size: 180, y: 330, color: WHITE, from: LOOKS, told: "Nora looks for it." });
        glass(s, x, eye.y - Math.sin(over * Math.PI) * 60, 172, 2.1, { x: x + 130, y: eye.y + 400 }, world);
      };

      const night = (n: number, t: number) => {
        const [puzzle] = a.nights[n];
        const { seen } = puzzle;
        const before = n ? a.nights[n - 1][0] : null;
        const slide = spring(t, 0, 0.4);
        if (s.now(NIGHTS[n])) s.sound("whoosh", { loud: 0.7 });
        puzzle.heard?.(s, t, NIGHTS[n]);
        const chosen = puzzle.touches.at(-1)!.at;
        if (s.now(NIGHTS[n] + chosen)) s.sound(puzzle.right ? "fanfare" : "tap", { pitch: 2, loud: puzzle.right ? 0.6 : 1 });
        if (seen && s.now(NIGHTS[n] + seen.at + 0.14)) s.sound("boop", { pitch: 1.5 });
        // The first night she goes to her place. Then the glass goes from her eye to what she sees, and back for the next one.
        const grow = n ? 1 : ease(t, 0, 0.3);
        const her = { x: between(W / 2, HERS.x, grow), floor: between(1560, HERS.floor, grow), width: between(980, HERS.width, grow) };
        const eye = { x: her.x + EYE.x * her.width, y: her.floor + EYE.y * her.width };
        const long = NIGHTS[n + 1] - NIGHTS[n];
        const go = seen ? ease(t, seen.at - 0.14, seen.at + 0.12) * (n < 2 ? 1 - ease(t, long - 0.26, long - 0.02) : 1) : 0;
        const at = { x: between(eye.x, seen?.x ?? 0, go), y: between(eye.y, seen?.y ?? 0, go) };
        const round = between(her.width * 0.1755, seen?.r ?? 0, go);

        // Held from below, and beside a bead, so it covers none of the others.
        const hand = seen && seen.r < 100 && go > 0.5 ? { x: at.x - 90, y: at.y + 90 } : { x: her.x + her.width * 0.28, y: her.floor - her.width * 0.06 };

        const { hint } = a;
        const says = n ? 0 : spring(t, hint.at, 0.36) * (1 - ease(t, long - 0.16, long - 0.06));
        if (!n && s.now(FIRST + hint.at)) s.say(hint.line, { cut: hint.cut });
        const speaking = !n && t > hint.at && t < hint.at + hint.cut[1] - hint.cut[0];
        if (puzzle.right && !seen && s.now(NIGHTS[n] + chosen)) nora.jump(1.6);
        const pose = nora.step(s.dt, {
          mood: speaking ? "speaking" : "idle", watch: speaking ? { x: 0.25, y: -0.4 } : go > 0 ? { x: clamp((at.x - her.x) / 420, -1), y: -0.9 } : { x: 0.5, y: -0.9 },
        });
        const world = () => {
          s.fill(NIGHT);
          s.hill(NIGHT_HILL, between(1330, 1420, grow));
          wells.forEach(({ at: when, from }, i) => {
            const { x, y } = wellAt(i);
            s.ctx.fillStyle = WELL;
            s.ctx.beginPath();
            s.ctx.arc(x, y, SMALL, 0, Math.PI * 2);
            s.ctx.fill();
            if (s.t >= when) s.beads([{ x, y, r: SMALL * (1 + 0.3 * Math.sin(clamp((s.t - when) / 0.2) * Math.PI)), color: lit }]);
            else if (from && s.t > when - 0.34) {
              const p = ease(s.t, when - 0.34, when);
              s.beads([{ x: between(from.x, x, p), y: between(from.y, y, p) - Math.sin(p * Math.PI) * 90, r: between(58, SMALL, p), color: lit, layer: 20 }]);
            }
          });
          if (before && slide < 1) paper(s, a, before, NIGHTS[n] - NIGHTS[n - 1] + t, -W * slide);
          paper(s, a, puzzle, t, W * (1 - slide));
          s.cast("nora", her.x, her.floor, her.width, pose, WOOL);
        };
        world();
        wells.forEach(({ at: when }, i) => s.now(when) && s.sound("note", { pitch: 5 + (i % 3) * 2 + Math.floor(i / 3), loud: 0.9 }));
        s.words([`Night ${n + 1}.`], { size: 176, y: 306, color: WHITE, from: NIGHTS[n] });
        // The glass has a bead on its way out of it, so it goes under that one.
        glass(s, at.x, at.y, round, between(2.1, 1.5, go), hand, world);
        bubble(s, 528, 1328, says, hint.text);
      };

      const answer = (t: number) => {
        s.fill(ground);
        const did = a.nights.reduce((sum, [, n]) => sum + n, 0);
        if (s.now(ANSWER)) s.sound("fanfare", { loud: 0.9 });
        s.words([a.answer], { size: a.answer.length > 8 ? 196 : 220, y: 330, color: ink, from: ANSWER, told: a.answer });
        s.plain(`In three nights: ${did} of 9.`, W / 2, 440, 74, ink, { weight: 600, alpha: ease(t, 0.3, 0.5) });
        a.nights.forEach(([, n], r) => {
          const y = 568 + r * 124;
          s.plain(`Night ${r + 1}`, 330, y + 20, 58, ink, { alpha: ease(t, 0.2, 0.4) });
          for (let i = 0; i < 3; i++) {
            const when = 0.36 + (r * 3 + i) * 0.07;
            const x = 520 + i * 118;
            s.ctx.fillStyle = dark ? "rgb(27 28 33 / 0.3)" : "rgb(27 28 33 / 0.13)";
            s.ctx.beginPath();
            s.ctx.arc(x, y, 46, 0, Math.PI * 2);
            s.ctx.fill();
            if (i < n) s.beads([{ x, y, r: 46 * spring(t, when, 0.3), color: lit }]);
            if (i < n && s.now(ANSWER + when)) s.sound("note", { pitch: 5 + r + i, loud: 0.5 });
          }
        });
        const tells = 1.43;
        if (a.ends) a.ends(s, pile, t);
        else {
          if (s.now(ANSWER + tells)) {
            pile.nora.bump();
            s.sound("pop");
            s.tell(a.tells!);
          }
          pile.step({ mood: t > tells && t < tells + 3 ? "speaking" : "idle", watch: { x: 0, y: 0 } }, () => ({ mood: "idle", watch: { x: 0, y: 0 } }));
          pile.draw(HERS.x, HERS.floor, 500, WOOL);
          bubble(s, 528, 1290, spring(t, tells, 0.36), a.helps!);
        }
      };

      return () => {
        const { t } = s;
        const n = NIGHTS.filter((at) => t >= at).length - 1;
        if (t < LOOKS) question(t);
        else if (n < 0) looks(t - LOOKS);
        else if (n < 3) night(n, t - NIGHTS[n]);
        else if (t < CARD) answer(t - ANSWER);
        else {
          end.step({ mood: "asleep", snore: 3.4 }, () => ({ mood: "asleep" }));
          s.fill(NIGHT);
          s.hill(NIGHT_HILL, 1190);
          s.card(CARD + 0.05, WHITE, { title: ["Find out in", "three nights."], told: "Find out in three nights.", what: "Ten minutes a night, for ages 4 to 8. Free to try.", where: `kids.fivestudy.com/${a.of}` });
          end.draw(W / 2, 1290, 700, WOOL);
        }
      };
    },
  };
}

// ---------------------------------------------------------------------------
// The four of them
// ---------------------------------------------------------------------------

/** What the friend calls out. */
const calls = (s: Stage, x: number, y: number, big: number, text: string, wide = 260) =>
  s.says(x, y, big, wide, () => s.plain(text, 0, 60, text.length > 2 ? 120 : 172, INK));

/** The letters in the question turn round themselves, and she goes along. */
const TURNS = [1.2, 2.5];
const deb: Asked = {
  of: "deb",
  cover: 3.3,
  asks: ["Does yours", "mix up"],
  size: 184,
  told: "Does yours mix up b and d?",
  question(s, t) {
    s.words(["Does yours", "mix up"], { size: 184, y: 320, told: "Does yours mix up b and d?" });
    const { ctx } = s;
    ctx.save();
    ctx.font = "800 184px Gabarito";
    ctx.letterSpacing = "-3.7px";
    ctx.fillStyle = INK;
    const parts = ["b", " and ", "d", "?"];
    const wide = parts.map((p) => ctx.measureText(p).width);
    let x = (W - wide.reduce((a, b) => a + b, 0)) / 2;
    const face = TURNS.reduce((f, at) => (t > at ? f * Math.cos(ease(t, at, at + 0.3) * Math.PI) : f), 1);
    parts.forEach((part, i) => {
      ctx.save();
      ctx.translate(x + wide[i] / 2, 688);
      if (part.length === 1 && part !== "?") ctx.scale(face, 1);
      ctx.fillText(part, -wide[i] / 2, 0);
      ctx.restore();
      x += wide[i];
    });
    ctx.restore();
  },
  does(s, who, t) {
    TURNS.forEach((at, i) => {
      if (!s.now(at)) return;
      s.sound("whoosh");
      who.jump(i ? 2.6 : 1.6);
    });
    const turned = TURNS.filter((at) => t > at + 0.15).length;
    const pose = who.step(s.dt, { mood: "idle", watch: { x: turned % 2 ? -0.5 : 0.5, y: -1 } });
    Object.assign(pose, { over: turned > 1, tilt: pose.tilt + (turned > 1 ? 0 : turned ? 0.2 : -0.12) });
    if (s.now(TURNS[1] + 0.34)) s.sound("boop");
    s.cast("mochi", W / 2, 1540, 820, pose);
  },
  card: PINK,
  nights: [[starts("bee", ["b", "d"], 1, 0.95), 2], [starts("duck", ["d", "b"], 1, 0.72), 1], [starts("bus", ["b", "d"], 1, 0.34), 2]],
  hint: { at: 1.42, line: "Those two look like twins! Look which way it's facing.", cut: [0, 2.4], text: ["Those two", "look like", "twins!"] },
  answer: "Yes, often.",
  helps: ["Try one letter", "at a time.", "Start with b."],
  tells: "Try one letter at a time. Start with b.",
};

const WORDS = [{ word: "frog", at: 0, calls: 0.4 }, { word: "flag", at: 1.2, calls: 1.6 }, { word: "fox", at: 2.6, calls: 2.95 }];
const viv: Asked = {
  of: "viv",
  cover: 0.75,
  asks: ["Does yours read", "the first letter", "and guess?"],
  size: 134,
  told: "Does yours read the first letter and guess?",
  // Whatever starts with f is a fish.
  does(s, who, t) {
    const now = WORDS.filter((w) => t >= w.at).at(-1)!;
    WORDS.forEach((w, i) => {
      if (i && s.now(w.at)) s.sound("pop");
      if (!s.now(w.calls)) return;
      who.jump(2.2 + i * 0.5);
      if (i === 2) s.say("fish", { rate: 1.2 });
      else s.sound("boop", { pitch: 1.4 });
    });
    const { ctx } = s;
    const big = now.at ? 0.8 + 0.2 * spring(t, now.at, 0.3) : 1;
    ctx.save();
    ctx.font = "800 300px Gabarito";
    ctx.letterSpacing = "-5px";
    const [first, rest] = [ctx.measureText("f").width, ctx.measureText(now.word.slice(1)).width];
    ctx.translate(W / 2, 880);
    ctx.scale(big, big);
    ctx.fillStyle = INK;
    ctx.fillText("f", -(first + rest) / 2, 0);
    ctx.fillStyle = "rgb(27 28 33 / 0.28)";
    ctx.fillText(now.word.slice(1), first - (first + rest) / 2, 0);
    ctx.restore();
    const pose = who.step(s.dt, { mood: t > now.calls && t < now.calls + 0.45 ? "speaking" : "idle", watch: { x: 0.3, y: -1 } });
    pose.joy = t > now.calls + 0.1 && pose.hop > 0;
    s.cast("lumi", 350, 1540, 600, pose);
    s.says(590, 1290, spring(t, now.calls, 0.32), 320, () => s.beads(picture(PICTURES.fish, 0, 0, 212)));
  },
  card: PINK,
  nights: [
    [reads("bus", ["bee", "bus", "cup"], 0, 0.95), 2], [reads("cup", ["hat", "cup", "cat"], 2, 0.72), 1], [reads("sock", ["sun", "pig", "sock"], 0, 0.34), 1],
  ],
  hint: { at: 1.42, line: "Good start! That one begins the same. Now read all the way to the end.", cut: [1.42, 3.72], text: ["That one", "begins", "the same."] },
  answer: "Sometimes.",
  helps: ["Cover the", "picture. Say", "every sound."],
  tells: "Cover the picture. Say every sound.",
};

/** When each bead is there, and when he has to start again because of it. */
const ROUNDS = [{ n: 5, drops: -1, from: 0.24, each: 0.15 }, { n: 6, drops: 1.25, from: 1.45, each: 0.12 }, { n: 7, drops: 2.2, from: 2.36, each: 0.08 }];
const hank: Asked = {
  of: "hank",
  cover: 0.6,
  asks: ["Does yours", "count everything", "from one?"],
  size: 128,
  told: "Does yours count everything from one?",
  does(s, who, t) {
    const round = ROUNDS.filter((r) => t >= r.drops).at(-1)!;
    const n = clamp(Math.floor((t - round.from) / round.each) + 1, 0, round.n);
    s.beads(Array.from({ length: round.n }, (_, i) => {
      const fresh = round.drops > 0 && i === round.n - 1 ? spring(t, round.drops, 0.34) : 1;
      const up = n === i + 1 ? Math.sin(clamp((t - round.from - i * round.each) / round.each) * Math.PI) * 22 : 0;
      return { x: W / 2 + ((i % 4) - 1.5) * 158, y: 756 + Math.floor(i / 4) * 158 - up, r: 67 * fresh, color: i < n ? BLUE : i >= 5 ? CORAL : WHITE };
    }));
    ROUNDS.forEach((r, k) => {
      if (k && s.now(r.drops)) {
        s.sound("pop");
        who.bump();
      }
      for (let i = 0; i < r.n; i++) if (s.now(r.from + i * r.each)) s.sound("tap", { pitch: i, loud: 0.8 });
      if (k === 2 && s.now(r.from + (r.n - 1) * r.each)) s.say(String(r.n), { rate: 0.86 });
    });
    const shock = round.drops > 0 && t < round.drops + 0.3;
    const pose = who.step(s.dt, { mood: n > 0 && n < round.n ? "speaking" : "idle", watch: { x: ((n - 1) % 4) / 2 - 0.75, y: -1 } });
    if (shock) Object.assign(pose, { lid: -1, ears: 1, ear2: 1 });
    s.cast("bibo", 380, 1540, 600, pose);
    if (n) calls(s, 660, 1300, n === 1 ? spring(t, round.from, 0.24) : 1, String(n));
  },
  card: SKY,
  nights: [[adds(5, 2, ["6", "7", "8"], 1, 0.42, 0.14), 3], [adds(4, 3, ["3", "7", "8"], 1, 0.3, 0.1), 2], [adds(6, 2, ["7", "8", "9"], 1, 0.16, 0.055), 2]],
  hint: { at: 1.42, line: "Let's keep the bigger number in our head, and count on.", cut: [0, 2.72], text: ["Let's keep the", "bigger number", "in our head."] },
  answer: "Yes, often.",
  helps: ["Hide the five.", "Then count on:", "six, seven."],
  tells: "Hide the five. Then count on: six, seven.",
};

const GUESSES = [{ at: 0.35, text: "9!" }, { at: 1.4, text: "4!" }, { at: 2.5, text: "100!", line: "100" }];
const jeff: Asked = {
  of: "jeff",
  cover: 0.5,
  asks: ["Does yours", "answer before", "counting?"],
  size: 152,
  told: "Does yours answer before counting?",
  // He has the answer before there is anything to count.
  does(s, who, t) {
    const now = GUESSES.filter((g) => t >= g.at).at(-1);
    GUESSES.forEach((g) => {
      if (!s.now(g.at)) return;
      who.jump(3);
      if (g.line) s.say(g.line, { rate: 1.32 });
      else s.sound("boop", { pitch: 1.4 });
    });
    s.beads(Array.from({ length: 6 }, (_, i) => {
      const at = 0.36 + i * 0.3;
      if (s.now(at + 0.16)) s.sound("land", { pitch: 1.5, loud: 0.5 });
      return { x: W / 2 + ((i % 3) - 1) * 152, y: 752 + Math.floor(i / 3) * 152 - (1 - spring(t, at, 0.3)) * 60, r: 65 * spring(t, at, 0.3), color: BLUE };
    }));
    const pose = who.step(s.dt, { mood: now && t < now.at + 0.5 ? "speaking" : "idle", watch: { x: 0.2, y: 0 } });
    pose.joy = pose.hop > 0;
    s.cast("pip", 380, 1540, 600, pose);
    if (now) calls(s, 660, 1310, spring(t, now.at, 0.3), now.text, now.text.length > 2 ? 310 : 260);
  },
  card: SKY,
  nights: [[counts(6, ["6", "7", "9"], 2, 0.5), 1], [counts(5, ["4", "5", "8"], 1, 1.2, 0.34, 0.13), 0], [counts(4, ["3", "4", "6"], 1, 0.62, 0.18, 0.08), 0]],
  hint: { at: 1.42, line: "Let's find out for sure. Touch each one and count.", cut: [1.96, 4.15], text: ["Touch each", "one and", "count."] },
  answer: "Hardly ever.",
  // His own answer is as quick as ever.
  ends(s, pile, t) {
    const at = 1.43;
    if (s.now(ANSWER + at)) {
      pile.others[0].actor.jump(3.4);
      s.say("9", { rate: 1.32 });
    }
    pile.step({ mood: "idle", watch: t > at + 0.35 ? { x: 0.3, y: -1 } : { x: 0, y: 0 } }, () => ({ mood: t > at && t < at + 0.5 ? "speaking" : "idle", watch: { x: 0, y: 0 } }));
    pile.draw(W / 2 - 50, HERS.floor, 600, WOOL);
    calls(s, 680, 1168, spring(t, at, 0.3), "9!", 220);
  },
};

export const ASKED: Record<HabitOf, Asked> = { deb, viv, hank, jeff };
export const YOURS: Record<string, Film> = Object.fromEntries(Object.entries(ASKED).map(([name, asked]) => [name, film(asked)]));
