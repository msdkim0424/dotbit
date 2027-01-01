// Wait for night 25. A bead a night, faster and faster, and if you look closely, something is moving behind her. The last bead
// makes a lamb. It has no name yet, and that is a question for whoever is watching.
import { Actor } from "../../src/beads/acting";
import { EVERYONE } from "../../src/beads/buddy";
import { castBeads } from "../../src/beads/cast";
import { arrived, comingOut, flying, GIVEN, hopsAt, type Lamb, shared } from "../../src/beads/lambs";
import { woolAt } from "../../src/beads/nora";
import { COLS, ROWS } from "../../src/beads/pose";
import { FULL, WOOL_COLORS } from "../../src/beads/wool";
import { between, clamp, dice, ease, type Film, GREEN, NIGHT, NIGHT_HILL, Pile, SKY, SUN, W, WHITE } from "./stage";

const COAT = Array.from({ length: FULL }, (_, i) => WOOL_COLORS[(i * 2 + Math.floor(i / 5)) % 5]);
/** When each night's bead comes: slowly first, then faster. */
const COMING = COAT.map((_, i) => (i ? 0.62 + 4.2 * ((i - 1) / 23) ** 0.62 : 0));
const FILLED = COMING[24];
/** She starts to give it away, a little faster than in the app. */
const STARTS = FILLED + 0.55;
const HURRY = 1.2;
const OUT = STARTS + 0.9 / HURRY;
const HAS = STARTS + GIVEN / HURRY;
/** Closer to the lamb, and then good night. */
const CLOSER = HAS + 1.15;
const SLEEPS = CLOSER + 3.5;
/** It looks out for a moment, twice, while nobody looks there. */
const LOOKS = [COMING[9], COMING[18]];

export const lamb: Film = {
  seconds: SLEEPS + 4.6,
  cover: HAS + 0.7,
  music: [{ kind: "bounce", from: 0, to: SLEEPS - 0.25 }, { kind: "lullaby", from: SLEEPS + 0.35, to: SLEEPS + 4.6 }],
  play(s) {
    const pile = new Pile(s, EVERYONE);
    const end = new Pile(s, EVERYONE, "asleep");
    const small = new Actor("idle", 1.35, dice(5));
    const sleeper = new Actor("asleep", 1.35, dice(8));
    let has = 0;
    return () => {
      const { t } = s;
      if (t >= SLEEPS) {
        if (s.now(SLEEPS)) s.sound("yawn", { line: "nora", loud: 0.8 });
        end.step({ mood: "asleep", snore: 3.4 }, () => ({ mood: "asleep" }));
        s.fill(NIGHT);
        s.hill(NIGHT_HILL, 1190);
        s.card(SLEEPS + 0.1, WHITE);
        end.draw(W / 2, 1290, 700, [], [{ wool: COAT, pose: sleeper.step(s.dt, { mood: "asleep", snore: 0 }) }]);
        return;
      }
      const n = COMING.filter((at) => t >= at).length;
      const given = (t - STARTS) * HURRY;
      COMING.forEach((at, i) => {
        if (!s.now(at)) return;
        s.sound("note", { pitch: Math.round((i / 24) * 14), loud: 0.75 });
        pile.nora.bump();
      });
      if (s.now(FILLED + 0.2)) s.sound("fanfare");
      if (s.now(OUT)) s.sound("pop");
      if (s.now(OUT + 0.12)) s.sound("bleat", { pitch: 1.6, loud: 0.8 });
      if (s.now(STARTS + hopsAt / HURRY)) {
        small.jump(5);
        s.sound("whoosh", { loud: 0.8 });
      }
      if (s.now(HAS)) s.sound("fanfare");
      if (s.now(CLOSER + 1.85)) s.sound("bleat", { pitch: 1.55, loud: 0.9 });
      if (s.now(CLOSER + 2.6)) s.sound("bleat", { loud: 0.6 });

      const happy = (t > FILLED + 0.2 && t < OUT) || (t > HAS && t < CLOSER);
      const giving = t > OUT && t < HAS;
      const mood = happy ? "celebrating" : "idle";
      const asks = t > CLOSER + 1.8 && t < CLOSER + 2.3;
      pile.step(
        { mood: t > CLOSER + 2.55 && t < CLOSER + 3.05 ? "speaking" : mood, watch: t > OUT ? { x: -0.95, y: 0.7 } : { x: 0, y: n < 25 ? 0.4 : 0 } },
        (i) => (n > 1 + i ? { mood: t > HAS && t < CLOSER ? "celebrating" : mood } : null),
      );
      const young = small.step(s.dt, {
        mood: asks ? "speaking" : t > HAS && t < CLOSER ? "celebrating" : "idle", snore: 0,
        watch: giving ? { x: 0.8, y: -0.8 } : { x: 0, y: 0 },
      });
      if (t > CLOSER) young.tilt += 0.12 * ease(t, CLOSER + 0.5, CLOSER + 0.8);

      const near = ease(t, CLOSER, CLOSER + 0.5);
      // Her friends jump right up to the words, and in the end the words are under the lamb.
      const width = 810 * between(1, 1.9, near);
      const middle = between(W / 2 + 26, 1056, near);
      const floor = between(1440, 1170, near);
      const step = width / COLS;
      s.fill(t < OUT ? SUN : SKY);
      s.hill(GREEN, floor - between(116, 128, near));
      s.words(["Wait for", "night 25."], { size: 172, to: OUT - 0.12, told: "Wait for night 25." });
      s.words(["25 beads", "make a lamb."], { size: 160, from: OUT, to: CLOSER - 0.12 });
      if (s.now(OUT + 0.5)) s.tell("25 beads make a lamb.");

      const share = shared(COAT, given);
      const landed = t - (COMING[n - 1] ?? 0) > 0.16;
      const look = Math.max(...LOOKS.map((at) => ease(t, at, at + 0.16) * (1 - ease(t, at + 0.42, at + 0.58)))) * 0.42;
      const out = given > 0 ? comingOut(given) : look;
      const lambs: Lamb[] = out > 0 ? [{ wool: given > 0 ? share.lamb : [], pose: young, out }] : [];
      pile.draw(middle, floor, width, given > 0 ? share.nora : COAT.slice(0, landed ? n : n - 1), lambs);

      if (given > 0 && t < HAS) {
        const left = middle - width / 2;
        const top = floor - (width * ROWS) / COLS;
        const nora = castBeads("nora", left, top, width, pile.pose);
        const all = castBeads("nora", left, top, width, pile.pose, [], [], 0, lambs);
        s.beads(flying(COAT, given, nora, all.slice(nora.length), step));
        for (const there = arrived(given); has < there; has++) s.sound("tap", { pitch: Math.floor(has / 2.4), loud: 0.6 });
      }
      // The newest one comes flying, and lands in her wool.
      COMING.forEach((at, i) => {
        const p = clamp((t - at + 0.32) / 0.32);
        if (!p || i < n - 1 || (p === 1 && landed)) return;
        const [c, r, radius] = woolAt(i);
        const to = { x: middle + (c - COLS / 2) * step, y: floor - (ROWS - r) * step };
        const big = p < 1 ? 1.5 - 0.5 * p : 1 + 0.25 * Math.sin(clamp((t - at) / 0.16) * Math.PI);
        s.beads([{ x: between(i % 2 ? W + 80 : -80, to.x, p), y: between(1500, to.y, p) - Math.sin(p * Math.PI) * 260, r: radius * step * big, color: COAT[i] }]);
      });
      s.words(["What should", "we call it?"], { y: 1372, size: 164, color: WHITE, from: CLOSER + 0.3, told: "What should we call it?" });
      const seen = 1 - ease(t, OUT - 0.1, OUT + 0.05);
      if (seen) {
        const pop = 1 + 0.14 * Math.exp(-(t - COMING[n - 1]) * 12) * (n > 1 ? 1 : 0);
        s.ctx.save();
        s.ctx.translate(W / 2, 1518);
        s.ctx.scale(pop, pop);
        s.plain(`${n} ${n === 1 ? "night" : "nights"}`, 0, 30, 100, WHITE, { alpha: seen });
        s.ctx.restore();
      }
    };
  },
};
