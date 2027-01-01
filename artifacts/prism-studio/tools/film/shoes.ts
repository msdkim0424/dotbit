// "Shoes on, please." Nobody has them on. What each of them does instead is what they do with letters and numbers, so whoever
// has a child knows one of them. It asks which, and the page it names answers (/which, scenes.ts).
import { COLS } from "../../src/beads/pose";
import type { SpeciesKey } from "../../src/lib/types";
import { drawing } from "./pictures";
import { between, clamp, ease, type Film, GREEN, H, INK, PINK, SKY, spring, type Stage, SUN, W, WHITE } from "./stage";

/** With its toe to the right. */
const SHOE = [
  "cccc......",
  "ccccc.....",
  "ccccwc....",
  "cccccwccc.",
  "cccccccccc",
  "cccccccccc",
  "wwwwwwwwww",
];
const BAG = [
  "...wwwwww...",
  "..ww....ww..",
  "..w......w..",
  "cccccccccccc", "cccccccccccc", "cccccccccccc", "cccccccccccc", "cccccccccccc", "cccccccccccc", "cccccccccccc", "cccccccccccc",
];
const [BLUE, CORAL, MINT] = ["#5aa2ff", "#ff7a6b", "#2ad69b"];
/** Everyone with their colour from the website, and their shoes. */
const ALL: { who: SpeciesKey; name: string; ground: string; shoes: string }[] = [
  { who: "bibo", name: "Hank", ground: SUN, shoes: CORAL }, { who: "lumi", name: "Viv", ground: PINK, shoes: BLUE },
  { who: "mochi", name: "Deb", ground: SKY, shoes: BLUE }, { who: "pip", name: "Jeff", ground: GREEN, shoes: SUN },
];
/** Two by two, each in a pane of their own that begins at `top`. */
function four(s: Stage, top: number, high: number, inside: (i: number, x: number, y: number) => void) {
  ALL.forEach(({ ground }, i) => {
    const [x, y] = [(i % 2) * (W / 2), top + Math.floor(i / 2) * high];
    s.pane(ground, x, y, W / 2, i < 2 ? high : H - y, () => inside(i, x + W / 4, y));
  });
  s.fill(WHITE, 0, 0, W, top);
}

/** Half a bar of the tune. Everything changes on one. */
const HALF = (60 / 126 / 2) * 4;
const [VIV, DEB, HANK, JEFF, ASKS, ENDS] = [2, 5, 8, 13, 17, 21].map((n) => n * HALF);

/** A shoe around the middle of its sole at x, y. `toe` is 1 with its toe to the right. */
function shoe(s: Stage, x: number, y: number, step: number, color: string, toe: number, turn = 0, big = 1) {
  if (big <= 0) return;
  s.ctx.save();
  s.ctx.translate(x, y);
  s.ctx.rotate(turn);
  s.ctx.scale(big, big);
  s.beads(drawing(toe > 0 ? SHOE : SHOE.map((row) => [...row].reverse().join("")), { c: color, w: WHITE }, 0, -3.5 * step, step));
  s.ctx.restore();
}
/** How far a shoe's middle is from the middle of who wears it, in beads: on the right feet the toes point away. */
const [RIGHT, WRONG] = [7, 5.3];

const shoes: Film = {
  seconds: ENDS,
  cover: 0.1,
  music: [{ kind: "bounce", from: 0, to: JEFF + 0.2 }, { kind: "bounce", from: ASKS, to: ENDS }],
  play(s) {
    const [hank, viv, deb, jeff] = ALL.map(({ who }) => s.actor(who));
    const actors = [hank, viv, deb, jeff];

    const parts: Record<string, (t: number) => void> = {
      asked(t) {
        four(s, 590, 490, (i, x, y) => {
          if (s.now(0.98 + i * 0.08)) actors[i].jump(1.9);
          s.cast(ALL[i].who, x, y + 312, 336, actors[i].step(s.dt, { mood: "idle", watch: { x: 0, y: -1 } }));
          // Next to each other, as shoes stand in a hall.
          for (const side of [-1, 1]) shoe(s, x + side * 74, y + 452, 13, ALL[i].shoes, 1);
        });
        s.words(["“Shoes on,", "please.”"], { size: 188, y: 318, told: "Shoes on, please." });
        if (s.now(1.3)) s.sound("land", { loud: 0.7 });
      },
      viv(t) {
        s.fill(PINK);
        s.words(["Viv heard", "“shop”."], { size: 180, y: 400, from: VIV, told: "Viv heard shop." });
        for (const at of [0.2, 1.0, 1.8]) if (s.now(VIV + at)) viv.jump(3);
        const pose = viv.step(s.dt, { mood: "idle", watch: { x: 0.9, y: 0.1 } });
        Object.assign(pose, { joy: true, ears: 0.8, ear2: 0.8 });
        s.cast("lumi", 372, 1500, 640, pose);
        const up = spring(t, 0.42, 0.45);
        if (s.now(VIV + 0.42)) s.sound("pop");
        if (up > 0) {
          s.ctx.save();
          s.ctx.translate(840, 1500 - pose.hop * 26);
          s.ctx.rotate(Math.sin(t * 7) * 0.05);
          s.ctx.scale(up, up);
          s.beads(drawing(BAG, { c: MINT, w: WHITE }, 0, -5.5 * 31, 31));
          s.plain("shop", 0, -84, 128, INK);
          s.ctx.restore();
        }
      },
      deb(t) {
        s.fill(SKY);
        const sees = 1.43;
        s.words(["Deb has", "hers on."], { size: 180, y: 400, from: DEB, to: DEB + sees - 0.12, told: "Deb has hers on." });
        s.words(["On the", "wrong feet."], { size: 180, y: 400, from: DEB + sees, told: "On the wrong feet." });
        if (s.now(DEB + 0.1)) deb.jump(1.6);
        if (s.now(DEB + sees)) s.sound("boop");
        const pose = deb.step(s.dt, { mood: "idle", watch: t < sees ? { x: 0, y: -0.4 } : { x: Math.sin(t * 6) * 0.4, y: 1 } });
        const odd = ease(t, sees, sees + 0.25);
        Object.assign(pose, { joy: t < sees - 0.05, tilt: pose.tilt + 0.16 * odd, lean: pose.lean + 0.05 * odd * Math.sin(t * 8) });
        const step = 700 / COLS;
        s.cast("mochi", W / 2 - 30, 1440, 700, pose);
        for (const side of [-1, 1]) shoe(s, W / 2 - 30 + side * WRONG * step * 0.86, 1506 - pose.hop * step, step * 0.84, BLUE, -side, -side * 0.03);
      },
      hank(t) {
        s.fill(SUN);
        // On, no, off. Faster every time.
        const rounds = [0, 1.9, 3.33];
        const n = rounds.filter((at) => t >= at).length - 1;
        const [from, long] = [rounds[n], n ? 1.43 : 1.9];
        const said = [["Hank's sock", "feels funny."], ["He starts", "again."], ["And", "again."]];
        said.forEach((lines, i) => s.words(lines, { size: 172, y: 400, from: HANK + rounds[i], to: HANK + (rounds[i + 1] ?? 9) - 0.12, told: `${lines.join(" ")}` }));
        const q = (t - from) / long;
        const [on, off] = [0.26, 0.74];
        if (s.now(HANK + from + on * long)) {
          hank.bump();
          s.sound("land", { pitch: 1.2 });
        }
        if (s.now(HANK + from + off * long)) {
          hank.jump(1.5);
          s.sound("pop", { pitch: 0.9 });
        }
        const step = 680 / COLS;
        const x = W / 2 - 80;
        const funny = q > on + 0.08 && q < off;
        const pose = hank.step(s.dt, { mood: "idle", watch: funny ? { x: 0.7, y: 1 } : { x: 0.8, y: 0.3 } });
        if (funny) Object.assign(pose, { lean: pose.lean + 0.045 * Math.sin(t * 34), tilt: pose.tilt + 0.1 });
        s.cast("bibo", x, 1450, 680, pose);
        shoe(s, x - RIGHT * step, 1488 - pose.hop * step, step, CORAL, -1);
        // The other one comes, and goes again.
        const there = { x: x + RIGHT * step, y: 1488 - (q > on && q < off ? pose.hop * step : 0) };
        const away = { x: 930, y: 1520 };
        const p = q < on ? ease(q, 0.04, on) : q < off ? 1 : 1 - ease(q, off, off + 0.22);
        const over = Math.sin(p * Math.PI) * (q < on ? 130 : 330);
        shoe(s, between(away.x, there.x, p), between(away.y, there.y, p) - over, step, CORAL, 1, q < off ? 0 : (1 - p) * Math.PI * 2);
      },
      jeff(t) {
        s.fill(GREEN);
        const goes = 0.34;
        const x = W / 2 - 40 + (Math.max(0, t - goes) / 0.24) ** 2 * 420;
        const step = 660 / COLS;
        if (s.now(JEFF + goes)) s.sound("whoosh", { loud: 1.3 });
        const back = ease(t, 2.1, 2.35) - ease(t, 3.2, 3.4);
        const at = t < 1.4 ? x : W + 380 - back * 330;
        const pose = jeff.step(s.dt, { mood: "idle", watch: t < goes ? { x: 1, y: 0 } : { x: -0.9, y: 0.6 } });
        if (t < 1.4) pose.lean += 0.2 * ease(t, goes - 0.16, goes + 0.1);
        if (at < W + 380) s.cast("pip", at, 1450, 660, pose);
        // His shoes turn round once in the wind, and nothing happens for a while.
        [-1, 1].forEach((side, i) => {
          const q = clamp((t - goes - 0.1 - i * 0.07) / 0.5);
          if (s.now(JEFF + goes + 0.6 + i * 0.07)) s.sound("land", { pitch: 1.6, loud: 0.6 });
          shoe(s, W / 2 - 40 + side * 200 + 60 * Math.sin((q * Math.PI) / 2), 1500 - Math.sin(q * Math.PI) * 170, step, SUN, side, q * Math.PI * 2);
        });
        s.words(["Jeff is", "outside."], { size: 184, y: 400, color: WHITE, from: JEFF + 0.6, to: JEFF + 1.98, told: "Jeff is outside." });
        s.words(["In socks."], { size: 200, y: 480, color: WHITE, from: JEFF + 2.1, told: "In socks." });
        if (s.now(JEFF + 2.15)) s.sound("pop", { pitch: 0.8 });
      },
      asks(t) {
        four(s, 700, 440, (i, x, y) => {
          const { who, name } = ALL[i];
          for (const at of [0.3 + i * 0.238, 0.3 + (i + 8) * 0.238]) {
            if (!s.now(ASKS + at)) continue;
            actors[i].jump(3);
            s.sound("tap", { pitch: [0, 2, 3, 5][i] });
          }
          const pose = actors[i].step(s.dt, { mood: "idle", watch: { x: 0, y: 0 } });
          pose.joy = pose.hop > 0;
          s.cast(who, x, y + 338, 330, pose);
          s.plain(name, x, y + 412, 66, ALL[i].ground === GREEN ? WHITE : INK, { alpha: ease(t, 0.3 + i * 0.238, 0.5 + i * 0.238) });
        });
        s.words(["Which one", "is yours?"], { size: 188, y: 318, from: ASKS, told: "Which one is yours?" });
        const p = ease(t, 0.5, 0.8);
        s.ctx.save();
        s.ctx.globalAlpha = p;
        s.ctx.font = "800 62px Gabarito";
        s.ctx.letterSpacing = "-1px";
        const wide = s.ctx.measureText("kids.fivestudy.com/which").width;
        const left = (W - wide - 104) / 2;
        s.ctx.drawImage(s.icon, left, 566, 84, 84);
        s.ctx.restore();
        s.plain("kids.fivestudy.com/which", left + 104 + wide / 2, 630, 62, INK, { alpha: p });
      },
    };
    return () => {
      const { t } = s;
      if (t < VIV) parts.asked(t);
      else if (t < DEB) parts.viv(t - VIV);
      else if (t < HANK) parts.deb(t - DEB);
      else if (t < JEFF) parts.hank(t - HANK);
      else if (t < ASKS) parts.jeff(t - JEFF);
      else parts.asks(t - ASKS);
    };
  },
};
export { shoes };
