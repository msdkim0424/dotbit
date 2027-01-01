// The films. Each one makes one joke that only Nora or her friends can make, and ends on the first line of the website.
// The first frame already says what it is about, because that is all most people see. docs/MASCOT.md has the thinking.
import { Actor } from "../../src/beads/acting";
import { EVERYONE } from "../../src/beads/buddy";
import type { Lamb } from "../../src/beads/lambs";
import { woolAt } from "../../src/beads/nora";
import type { Spot } from "../../src/beads/paint";
import { COLS, ROWS } from "../../src/beads/pose";
import { WOOL_COLORS } from "../../src/beads/wool";
import type { SpeciesKey } from "../../src/lib/types";
import { picture, PICTURES } from "./pictures";
import { between, clamp, dice, ease, type Film, GREEN, H, INK, NIGHT, NIGHT_HILL, Pile, PINK, SKY, spring, type Stage, SUN, W, WHITE } from "./stage";

/** Her wool after `n` nights. */
const wool = (n: number) => Array.from({ length: n }, (_, i) => WOOL_COLORS[(i * 2 + Math.floor(i / 5)) % 5]);
const CREAM = "#fff3d2";

/** The last picture of every film: everyone asleep on Nora, under what it is. */
function sleeping(s: Stage, pile: Pile, from: number, nights = 9, lambs: Lamb[] = []) {
  s.fill(NIGHT);
  s.hill(NIGHT_HILL, 1190);
  s.card(from, WHITE);
  pile.draw(W / 2, 1290, 700, wool(nights), lambs);
}

// ---------------------------------------------------------------------------
// Count the sheep. The sheep falls asleep first.
// ---------------------------------------------------------------------------

/** Every time she comes round: when she is over the fence, how fast she goes, how long she flies and how high. */
const RUNS = [
  { over: 0.05, fast: 1080, air: 0.78, high: 9.4, hop: 0.3, tired: 0 },
  { over: 1.46, fast: 960, air: 0.82, high: 8.8, hop: 0.32, tired: 0.62 },
  { over: 3.02, fast: 820, air: 0.9, high: 8, hop: 0.36, tired: 0.88 },
];
const FENCE = W / 2;
const COMES = 4.05;
const STOPS = 5.15;
const STAYS = 236;
const DOZES = 5.45;
/** How wide she is, how close they come to her in the end, and the ground before and after. */
const WIDE = 520;
const CLOSE = 700 / WIDE;
const GROUND = [1420, 1290];

function fence(x: number, floor: number, zoom: number, shake: number): Spot[] {
  const r = 20 * zoom;
  const spots: Spot[] = [];
  const bead = (c: number, up: number, layer: number) =>
    spots.push({ x: x + c * r * 2 + Math.sin(up * 2 + c) * shake * r, y: floor - r - up * r * 2 + Math.cos(c * 3) * shake * r, r, color: SUN, layer });
  for (const c of [-3, 3]) for (let up = 0; up < 4; up++) bead(c, up, 1);
  for (const up of [0.9, 2.4]) for (let c = -4; c <= 4; c++) bead(c, up, 0);
  return spots;
}

const sheep: Film = {
  seconds: 15,
  cover: 0,
  music: [{ kind: "lullaby", from: 8.7, to: 15 }],
  play(s) {
    const pile = new Pile(s, EVERYONE);
    let was = 1;
    return () => {
      const { t } = s;
      const run = RUNS.find((r) => t < r.over + r.air / 2 + 0.75) ?? RUNS[2];
      let x = FENCE + (t - run.over) * run.fast;
      let hop = 0;
      let part = 0;
      if (t >= COMES) {
        // The last time she only just gets to the fence.
        part = clamp((t - COMES) / (STOPS - COMES)) * 3;
        x = between(-260, STAYS, part / 3);
        hop = part < 3 ? 1.5 * 4 * (part % 1) * (1 - (part % 1)) : 0;
      } else {
        const from = Math.abs(t - run.over) - run.air / 2;
        part = from < 0 ? 0.5 + (t - run.over) / run.air : (t > run.over ? from : run.hop * 9 - from) / run.hop;
        hop = (from < 0 ? run.high : 2.1) * 4 * (part % 1) * (1 - (part % 1));
      }
      if (hop < was && hop < 0.25 && was > 0.25 && x > -230 && x < W + 230) {
        pile.nora.bump();
        s.sound("land", { loud: 0.7 });
      }
      was = hop;
      RUNS.forEach(({ over }, i) => {
        if (s.now(over)) s.say(String(i + 1));
      });
      if (s.now(RUNS[0].over)) s.sound("bleat", { loud: 0.8 });
      if (s.now(RUNS[1].over + 0.3)) s.sound("bleat", { pitch: 0.86, loud: 0.5 });
      if (s.now(RUNS[2].over - 0.75)) s.yawn("nora", pile.nora);
      if (s.now(DOZES)) s.sound("yawn", { line: "nora" });

      const tired = t >= COMES ? 0.88 : run.tired;
      pile.step(
        { mood: t < DOZES ? "idle" : "asleep", tired, watch: t > STOPS ? { x: 1, y: 0.5 } : { x: 0.5, y: 0 }, snore: 3.4 },
        (i) => (t > 7.85 + i * 0.17 ? { mood: "asleep" } : null),
        t < DOZES ? 1 : 1.45,
      );
      if (hop > 0) Object.assign(pile.pose, { hop, lean: 0.05 + 0.11 * (1 - 2 * (part % 1)), squash: pile.pose.squash - 0.03, ears: 0.7 - (part % 1) * 1.4, ear2: 0.7 - (part % 1) * 1.4 });
      if (t < RUNS[0].over + 0.7) pile.pose.joy = true;

      // Once she sleeps, everything comes closer.
      const near = ease(t, 7.7, 8.8);
      const zoom = between(1, CLOSE, near);
      const middle = between(W / 2, STAYS, near);
      const floor = between(GROUND[0], GROUND[1], near);
      const at = (n: number) => W / 2 + (n - middle) * zoom;
      const gone = ease(t, 10.35, 10.7);
      s.fill(NIGHT);
      const half = 7.15;
      const moon = { y: 722, r: 184 * (1 - gone) };
      if (moon.r > 1) {
        s.beads([{ x: W / 2, y: moon.y, r: moon.r, color: CREAM, as: "ball" }]);
        const n = t < half ? RUNS.filter(({ over }) => t >= over).length : 3.5;
        const since = t < half ? RUNS[Math.max(0, n - 1)].over : half;
        const big = n < 2 ? 1 : 0.6 + 0.4 * spring(t, since, 0.4);
        s.ctx.save();
        s.ctx.translate(W / 2, moon.y);
        s.ctx.scale(big * (1 - gone), big * (1 - gone));
        if (n === 3.5) s.plain("3½", 0, 64, 186, INK);
        else s.plain(String(Math.max(1, n)), 0, 82, 240, INK);
        s.ctx.restore();
      }
      if (s.now(half)) s.sound("boop", { pitch: 1.3 });
      s.hill(NIGHT_HILL, floor - 96);
      const shake = t > RUNS[2].over ? Math.exp(-(t - RUNS[2].over) * 6) * Math.sin((t - RUNS[2].over) * 46) * 0.5 : 0;
      if (s.now(RUNS[2].over)) s.sound("tap", { pitch: 0, loud: 0.8 });
      // Words first: her friends come down in front of them.
      s.words(["Count", "the sheep."], { color: WHITE, to: 7.45 });
      s.words(["The sheep fell", "asleep first."], { color: WHITE, size: 140, from: 8.75, to: 10.55, told: "The sheep fell asleep first." });
      s.card(10.75, WHITE);
      s.beads(fence(at(FENCE), floor, zoom, shake));
      pile.draw(at(x), floor, WIDE * zoom, wool(9));
    };
  },
};

// ---------------------------------------------------------------------------
// Try not to yawn. A yawn goes round, and on to whoever is watching.
// ---------------------------------------------------------------------------

const PANES: { who: SpeciesKey; color: string; at: number }[] = [
  { who: "pip", color: PINK, at: 3.4 },
  { who: "mochi", color: SKY, at: 4.05 },
  { who: "lumi", color: GREEN, at: 4.7 },
  { who: "bibo", color: "#ff7a6b", at: 5.5 },
];

const yawn: Film = {
  seconds: 14.6,
  cover: 1.25,
  music: [{ kind: "lullaby", from: 8.3, to: 14.6 }],
  play(s) {
    const pile = new Pile(s, EVERYONE);
    const four = PANES.map(({ who }) => s.actor(who));
    return () => {
      const { t } = s;
      if (t < 2.85) {
        if (s.now(0.3)) s.yawn("nora", pile.nora);
        pile.step({ mood: "idle", tired: 0.72, watch: { x: 0, y: 0 } });
        s.fill(SUN);
        s.hill(PINK, 1380);
        pile.draw(W / 2, 1500, 1040, wool(9));
      } else if (t < 7.35) {
        if (s.now(2.85)) s.sound("pop");
        s.fill(SUN);
        PANES.forEach(({ who, color, at }, i) => {
          if (s.now(at)) s.yawn(who, four[i], 0.8);
          // They try: wide eyes, until it gets them.
          const pose = four[i].step(s.dt, { mood: "idle", tired: t < at ? 0 : 0.75, watch: { x: 0, y: 0 } });
          if (t < at) Object.assign(pose, { lid: -1, ears: 1, ear2: 1, squash: pose.squash + 0.035 * Math.sin(t * 60) * ease(t, at - 0.5, at) });
          const [x, y] = [(i % 2) * (W / 2), i < 2 ? 590 : 1090];
          s.pane(color, x, y, W / 2, i < 2 ? 500 : H - 1090, () => s.cast(who, x + W / 4, y + 452, 452, pose));
        });
      } else {
        if (s.now(7.35)) s.sound("yawn", { line: "nora", rate: 0.94 });
        // All of them at once, and then nobody is awake any more.
        pile.step({ mood: "asleep", tired: 1, snore: 3.4 }, () => ({ mood: "asleep", tired: 1 }), 1.25);
        sleeping(s, pile, 10.3);
        s.words(["You yawned.", "Didn't you?"], { color: WHITE, from: 7.6, to: 10.1 });
      }
      s.words(["Try not", "to yawn."], { size: 172, to: 7.22 });
    };
  },
};

// ---------------------------------------------------------------------------
// Which one is yours? Four friends, four ways to get something wrong.
// ---------------------------------------------------------------------------

/** A picture for each friend, and when it starts. Everything in it counts from there. */
const JEFF = 1.9;
const DEB = 5.2;
const VIV = 8.5;
const HANK = 11.9;
const ALL = 15.6;
const LAST = 18.1;

/** Big letters made of beads: a bead for every x. */
const LETTER_B = ["x....", "x....", "x....", "xxxx.", "x...x", "x...x", "x...x", "xxxx."];

const habits: Film = {
  seconds: 22,
  cover: 1.2,
  music: [{ kind: "bounce", from: 0, to: LAST - 0.3 }, { kind: "lullaby", from: LAST + 0.4, to: 22 }],
  play(s) {
    const faces: { who: SpeciesKey; color: string }[] = [{ who: "pip", color: PINK }, { who: "mochi", color: SKY }, { who: "lumi", color: GREEN }, { who: "bibo", color: "#ff7a6b" }];
    const four = faces.map(({ who }) => s.actor(who));
    const [jeff, deb, viv, hank] = four;
    const pile = new Pile(s, EVERYONE);
    const end = new Pile(s, EVERYONE, "asleep");
    const numbers = (text: string, size = 170, color = INK) => () => s.plain(text, 0, size * 0.35, size, color);

    const parts: Record<string, (t: number) => void> = {
      jeff(t) {
        s.fill(PINK);
        if (s.now(JEFF + 0.5)) jeff.jump(3.2);
        if (s.now(JEFF + 0.62)) s.say("9", { rate: 1.32 });
        if (s.now(JEFF + 2.55)) jeff.jump(1.6);
        const counted = Math.floor((t - 1.45) / 0.15);
        s.beads(
          Array.from({ length: 6 }, (_, i) => {
            const fall = ease(t, 0.45 + i * 0.09, 0.8 + i * 0.09) ** 2;
            const up = counted === i ? Math.sin(clamp((t - 1.45 - i * 0.15) / 0.15) * Math.PI) * 26 : 0;
            if (s.now(JEFF + 0.8 + i * 0.09)) s.sound("land", { pitch: 1.5, loud: 0.35 });
            if (s.now(JEFF + 1.45 + i * 0.15)) s.sound("tap", { pitch: i, loud: 0.8 });
            return { x: 300 + (i % 3) * 170, y: between(-300, 690 + Math.floor(i / 3) * 170, fall) - up, r: 72, color: i <= counted ? "#2ad69b" : "#5aa2ff" };
          }),
        );
        s.words(["Jeff guesses", "before he counts."], { size: 128, from: s.t - t });
        s.cast("pip", W / 2 - 90, 1500, 600, jeff.step(s.dt, { mood: t > 0.62 && t < 1.2 ? "speaking" : "idle", watch: { x: 0.2, y: -1 } }));
        const wrong = spring(t, 0.6, 0.35) * (1 - ease(t, 1.3, 1.42));
        s.says(720, 1190, wrong, 250, numbers("9!"));
        s.says(720, 1190, spring(t, 2.5, 0.35), 250, numbers("6!"));
        if (s.now(JEFF + 2.5)) s.say("6", { rate: 1.32 });
      },
      deb(t) {
        s.fill(SKY);
        s.words(["Deb mixes up", "b and d."], { size: 140, from: s.t - t });
        // The letter turns round, and round, until Deb does.
        const turns = [0.95, 1.65, 2.15];
        let face = 1;
        turns.forEach((at) => {
          if (t > at) face = Math.cos(ease(t, at, at + 0.3) * Math.PI) * face;
          if (s.now(DEB + at)) s.sound("whoosh");
        });
        s.beads(
          LETTER_B.flatMap((row, r) => [...row].flatMap((x, c) => (x === "x" ? [{ x: W / 2 + (c - 2) * 58 * face, y: 590 + r * 58, r: 27.5, color: "#5aa2ff" }] : []))),
        );
        if (s.now(DEB + 0.42)) s.sound("boop", { pitch: 1.5 });
        const over = t > 2.62;
        if (s.now(DEB + 2.5)) deb.jump(1.8);
        const pose = deb.step(s.dt, { mood: "idle", watch: { x: Math.sign(face) * 0.4, y: -1 } });
        Object.assign(pose, { over, tilt: pose.tilt + (over ? 0 : Math.sin(t * 5) * 0.12) });
        s.cast("mochi", W / 2 - 90, 1510, 560, pose);
        const name = Math.round(face) > 0 ? "d?" : "b?";
        s.says(720, 1240, spring(t, 0.42, 0.35) * (1 - ease(t, 2.45, 2.55)), 240, numbers(name, 176));
      },
      viv(t) {
        s.fill(GREEN);
        s.words(["Viv only reads", "the first letter."], { size: 134, color: WHITE, from: s.t - t });
        // She only sees the first one. Then the others turn up.
        const rest = spring(t, 1.75, 0.35);
        s.ctx.save();
        s.ctx.font = "800 250px Gabarito";
        const [f, rog] = [s.ctx.measureText("f").width, s.ctx.measureText("rog").width];
        const left = (W - f - rog) / 2;
        s.ctx.fillStyle = SUN;
        s.ctx.fillText("f", left, 800);
        s.ctx.globalAlpha = 0.16 + 0.84 * clamp(rest);
        s.ctx.fillStyle = WHITE;
        s.ctx.fillText("rog", left + f, 800 - Math.sin(clamp((t - 1.75) / 0.3) * Math.PI) * 24);
        s.ctx.restore();
        if (s.now(VIV + 0.6)) {
          viv.jump(2.4);
          s.say("fish", { rate: 1.2 });
        }
        if (s.now(VIV + 1.75)) s.sound("pop");
        const jump = clamp((t - 1.95) / 0.62);
        const watch = t < 1.8 ? { x: 0.1, y: -1 } : { x: 1, y: -0.1 };
        const pose = viv.step(s.dt, { mood: t > 0.6 && t < 1.1 ? "speaking" : "idle", watch });
        if (t > 1.95 && t < 2.75) Object.assign(pose, { lid: -1, ears: 1, ear2: 1 });
        s.cast("lumi", 390, 1510, 560, pose);
        s.says(610, 1190, spring(t, 0.58, 0.35) * (1 - ease(t, 1.7, 1.82)), 300, () => s.beads(picture(PICTURES.fish, 0, 0, 190)));
        if (jump > 0) {
          const squash = 1 - 0.16 * Math.exp(-Math.max(0, t - 2.57) * 9) * Math.cos(Math.max(0, t - 2.57) * 26) * (t > 2.57 ? 1 : 0);
          s.ctx.save();
          s.ctx.translate(between(W + 200, 815, jump), 1510 - Math.sin(jump * Math.PI) * 330);
          s.ctx.scale(2 - squash, squash);
          s.beads(picture(PICTURES.frog, 0, -150, 320));
          s.ctx.restore();
        }
        if (s.now(VIV + 2.57)) {
          s.sound("land", { loud: 0.9 });
          s.say("frog", { rate: 1.2 });
        }
      },
      hank(t) {
        s.fill(SUN);
        s.words(["Hank always", "starts from one."], { size: 134, from: s.t - t });
        // Seven, and one more: everybody else says eight. He goes back to the first one.
        const begin = 0.76;
        const each = 0.27;
        const n = clamp(Math.floor((t - begin) / each) + 1, 0, 8);
        s.beads(
          Array.from({ length: 8 }, (_, i) => {
            const late = i === 7 ? spring(t, 0.45, 0.4) : 1;
            const up = n === i + 1 && t < begin + 8 * each ? Math.sin(clamp((t - begin - i * each) / each) * Math.PI) * 24 : 0;
            if (s.now(HANK + begin + i * each)) s.sound("tap", { pitch: i, loud: 0.8 });
            return { x: 285 + (i % 4) * 170, y: 690 + Math.floor(i / 4) * 170 - up, r: 72 * late, color: i < n ? "#5aa2ff" : i === 7 ? "#ff7a6b" : WHITE };
          }),
        );
        if (s.now(HANK + 0.45)) s.sound("pop");
        if (s.now(HANK + begin + 8 * each)) {
          hank.jump(1.6);
          s.say("8", { rate: 0.84 });
        }
        s.cast("bibo", W / 2 - 80, 1500, 600, hank.step(s.dt, { mood: n > 0 && n < 8 ? "speaking" : "idle", watch: { x: ((n - 1) % 4) / 2 - 0.75, y: -1 } }));
        s.says(750, 1200, spring(t, begin, 0.3), 250, numbers(`${Math.max(1, n)}${n === 8 ? "!" : ""}`));
      },
      all(t) {
        s.fill(SKY);
        s.hill(GREEN, 1370);
        s.words(["Every mistake", "gets its own hint."], { size: 130, from: ALL, told: "Every mistake gets its own hint." });
        if (s.now(ALL + 0.1)) s.sound("fanfare", { loud: 0.8 });
        pile.step({ mood: t < 1.5 ? "celebrating" : "idle" }, () => ({ mood: t < 1.6 ? "celebrating" : "idle" }));
        pile.draw(W / 2, 1480, 860, wool(9));
      },
    };
    return () => {
      const { t } = s;
      if (t < JEFF) {
        faces.forEach(({ who, color }, i) => {
          if (s.now(0.12 + i * 0.3)) {
            four[i].jump(3);
            s.sound("tap", { pitch: [0, 2, 3, 5][i] });
          }
          const [x, y] = [(i % 2) * (W / 2), i < 2 ? 590 : 1090];
          const pose = four[i].step(s.dt, { mood: "idle", watch: { x: 0, y: 0 } });
          pose.joy = t > 0.12 + i * 0.3 && t < 0.75 + i * 0.3;
          s.pane(color, x, y, W / 2, i < 2 ? 500 : H - 1090, () => s.cast(who, x + W / 4, y + 452, 440, pose));
        });
        s.fill(WHITE, 0, 0, W, 590);
        s.words(["Which one", "is yours?"], { size: 172, told: "Which one is yours?" });
      } else if (t < DEB) parts.jeff(t - JEFF);
      else if (t < VIV) parts.deb(t - DEB);
      else if (t < HANK) parts.viv(t - VIV);
      else if (t < ALL) parts.hank(t - HANK);
      else if (t < LAST) parts.all(t - ALL);
      else {
        end.step({ mood: "asleep", snore: 3.4 }, () => ({ mood: "asleep" }));
        sleeping(s, end, LAST + 0.1);
      }
    };
  },
};

// ---------------------------------------------------------------------------
// A bead a night. Her coat fills up, and a night off costs nothing. With one bead to go everybody sleeps, and then something
// looks out from behind her. What it is, is in lamb.ts.
// ---------------------------------------------------------------------------

/** When each night's bead comes: slowly first, then faster. */
const COMING = Array.from({ length: 24 }, (_, i) => (i ? 0.75 + 5 * ((i - 1) / 22) ** 0.62 : 0));
const FILLED = COMING[23];
const SLEEPS = 10;
const LOOKS_OUT = SLEEPS + 2.8;

const beads: Film = {
  seconds: SLEEPS + 5.4,
  cover: FILLED + 0.8,
  music: [{ kind: "lullaby", from: SLEEPS + 0.4, to: SLEEPS + 5.4 }],
  play(s) {
    const pile = new Pile(s, EVERYONE);
    const end = new Pile(s, EVERYONE, "asleep");
    const small = new Actor("idle", 1.35, dice(5));
    return () => {
      const { t } = s;
      if (t >= SLEEPS) {
        end.step({ mood: "asleep", snore: 3.4 }, () => ({ mood: "asleep" }));
        const out = (ease(t, LOOKS_OUT, LOOKS_OUT + 0.3) - ease(t, LOOKS_OUT + 1.7, LOOKS_OUT + 1.95)) * 0.5;
        if (s.now(LOOKS_OUT)) s.sound("pop", { loud: 0.7 });
        if (s.now(LOOKS_OUT + 0.5)) s.sound("bleat", { pitch: 1.6, loud: 0.6 });
        const pose = small.step(s.dt, { mood: "idle", snore: 0, watch: { x: t < LOOKS_OUT + 0.9 ? 0 : 0.9, y: 0 } });
        return sleeping(s, end, SLEEPS + 0.1, 24, out > 0 ? [{ wool: [], pose, out }] : []);
      }
      const n = COMING.filter((at) => t >= at).length;
      COMING.forEach((at, i) => {
        if (!s.now(at)) return;
        s.sound("note", { pitch: Math.round((i / 23) * 14), loud: 0.75 });
        pile.nora.bump();
      });
      const full = t > FILLED + 0.25;
      if (s.now(FILLED + 0.25)) s.sound("fanfare");
      pile.step({ mood: full && t < FILLED + 1.7 ? "celebrating" : "idle", watch: { x: 0, y: n < 24 ? 0.4 : 0 } }, (i) => (n > 1 + i ? { mood: full && t < FILLED + 1.8 ? "celebrating" : "idle" } : null));
      const missed = t > FILLED + 1.75;
      s.fill(missed ? SKY : SUN);
      if (s.now(FILLED + 1.75)) s.sound("pop");
      s.hill(GREEN, 1270);
      s.words(["A bead", "a night."], { size: 172, to: FILLED + 1.6, told: "A bead a night." });
      s.words(["Miss a night?", "Nothing is lost."], { size: 138, from: FILLED + 1.75, told: "Miss a night? Nothing is lost." });
      const [floor, width] = [1390, 860];
      const step = width / COLS;
      const landed = t - (COMING[n - 1] ?? 0) > 0.16;
      pile.draw(W / 2, floor, width, wool(landed ? n : n - 1));
      // The newest one comes flying, and lands in her wool.
      COMING.forEach((at, i) => {
        const p = clamp((t - at + 0.32) / 0.32);
        if (!p || i < n - 1 || (p === 1 && landed)) return;
        const [c, r, radius] = woolAt(i);
        const to = { x: W / 2 + (c - COLS / 2) * step, y: floor - (ROWS - r) * step };
        const big = p < 1 ? 1.5 - 0.5 * p : 1 + 0.25 * Math.sin(clamp((t - at) / 0.16) * Math.PI);
        s.beads([{ x: between(i % 2 ? W + 80 : -80, to.x, p), y: between(1500, to.y, p) - Math.sin(p * Math.PI) * 260, r: radius * step * big, color: wool(24)[i] }]);
      });
      const pop = 1 + 0.14 * Math.exp(-(t - COMING[n - 1]) * 12) * (n > 1 ? 1 : 0);
      s.ctx.save();
      s.ctx.translate(W / 2, 1500);
      s.ctx.scale(pop, pop);
      s.plain(`${n} ${n === 1 ? "night" : "nights"}`, 0, 30, 108, WHITE);
      s.ctx.restore();
    };
  },
};

export const FILMS: Record<string, Film> = { sheep, yawn, habits, beads };
