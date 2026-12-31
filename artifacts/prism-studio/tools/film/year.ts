// 2027 is the year of the sheep. Everyone counts down to it and dances, and the sheep sleeps through all of it. The next one is
// in twelve years. In Korea it is the year of the red sheep, so that film has red beads, and words of its own.
import { EVERYONE } from "../../src/beads/buddy";
import type { Spot } from "../../src/beads/paint";
import { COLS } from "../../src/beads/pose";
import { WOOL_COLORS } from "../../src/beads/wool";
import { between, clamp, dice, ease, type Film, GREEN, mix, NIGHT, NIGHT_HILL, Pile, spring, SUN, W, WHITE } from "./stage";

interface Words { count: string[]; is: string[]; told: string[]; next: string[]; card?: [title: string[], what: string] }

/** Half a bar of the tune. */
const HALF = (60 / 126 / 2) * 4;
const BANG = 3 * HALF;
const HUSH = BANG + 4 * HALF;
const NEXT = HUSH + 3.1;
/** When each friend yawns. Quick ones start later, so that it is night before anybody's eyes open again. */
const YAWNS = [0.5, 0.1, 0, 0.35].map((late) => NEXT + 1 + late);
const CARD = NEXT + 2.8;
/** The top of the hill, its slope, and where Nora lies on it. */
const [TOP, STEEP, FLOOR, WIDE] = [1390, 130, 1500, 700];
const hill = (x: number) => TOP + STEEP * (1 - 4 * (x / W) * (1 - x / W));

const G = 3000;
const BOUNCE = 0.34;
/** How high a bead is over the place where it comes to lie, `t` seconds after it was let go, and when it gets there. */
const lands = (high: number, v: number) => (Math.sqrt(v * v + 2 * G * high) - v) / G;
function above(t: number, high: number, v: number) {
  const hit = lands(high, v);
  if (t < hit) return high - v * t - (G * t * t) / 2;
  let up = (v + G * hit) * BOUNCE;
  let left = t - hit;
  for (let n = 0; n < 2; n++) {
    const long = (2 * up) / G;
    if (left < long) return up * left - (G * left * left) / 2;
    left -= long;
    up *= BOUNCE;
  }
  return 0;
}

const year = ({ count, is, told, next, card }: Words, colors: readonly string[]): Film => ({
  seconds: CARD + 3.7,
  cover: HUSH - 0.25,
  music: [{ kind: "bounce", from: BANG, to: HUSH - 0.05 }, { kind: "lullaby", from: CARD + 0.3, to: CARD + 3.7 }],
  play(s) {
    const pile = new Pile(s, EVERYONE, "asleep", "idle");
    const end = new Pile(s, EVERYONE, "asleep");
    const wool = Array.from({ length: 9 }, (_, i) => colors[(i * 2 + Math.floor(i / 5)) % colors.length]);
    const chance = dice(27);
    const rain = Array.from({ length: 130 }, (_, i) => {
      const x = between(-20, W + 20, chance());
      const deep = chance() ** 1.3 * 380;
      const y = hill(x) + 14 + deep;
      return { x, y, r: 19 + deep * 0.035, at: BANG + (i < 46 ? chance() * 0.4 : 0.4 + chance() * 2.1), v: between(500, 1100, chance()), color: colors[Math.floor(chance() * colors.length)], drift: between(-60, 60, chance()) };
    }).sort((a, b) => a.y - b.y);
    const seen = ({ x, y, r, at, v, color, drift }: (typeof rain)[number]): Spot[] => {
      const up = above(s.t - at, y + 80, v);
      return s.t < at ? [] : [{ x: x - drift * clamp(up / (y + 80)), y: y - up - r, r, color }];
    };

    return () => {
      const { t } = s;
      if (t >= CARD) {
        end.step({ mood: "asleep", snore: 3.4 }, () => ({ mood: "asleep" }));
        s.fill(NIGHT);
        s.hill(NIGHT_HILL, 1190);
        s.card(CARD + 0.1, WHITE, ...(card ?? []));
        end.draw(W / 2, 1290, 700, wool);
        return;
      }
      const dark = t < BANG ? 1 : ease(t, CARD - 0.9, CARD);
      s.fill(mix(SUN, NIGHT, dark));
      s.hill(mix(GREEN, NIGHT_HILL, dark), TOP, STEEP);

      // Three, two, one
      [0, 1, 2].forEach((n) => {
        if (!s.now(n * HALF)) return;
        s.sound("note", { pitch: n * 2, loud: 1.1 });
        pile.others.forEach(({ actor }) => actor.jump(2.4));
      });
      if (s.now(BANG)) s.sound("fanfare", { loud: 1.1 });
      if (t < BANG) {
        s.words(count, { ...(count.length > 1 ? { size: 120, y: 268 } : { size: 160, y: 330 }), color: WHITE });
        const n = Math.floor(t / HALF);
        // The first one is there from the start: it is on the picture that everyone sees.
        const p = n ? spring(t, n * HALF, 0.34) : 1;
        s.ctx.save();
        s.ctx.translate(W / 2, 560);
        s.ctx.scale(0.72 + 0.28 * p, 0.72 + 0.28 * p);
        s.plain(String(3 - n), 0, 116, 330, SUN);
        s.ctx.restore();
      }

      // She sleeps. They dance, stop, look at her, and then at each other.
      const looks = [0.9, -0.9, 0.9, -0.9];
      pile.step({ mood: "asleep", snore: 3.5 }, (i) => {
        if (t < BANG) return { mood: "idle", watch: { x: 0, y: -1 } };
        if (t < HUSH) return { mood: "celebrating" };
        if (t < NEXT) return { mood: "idle", watch: { x: (1.5 - i) * 0.4, y: 1 } };
        return t < YAWNS[i] ? { mood: "idle", watch: { x: looks[i], y: 0.1 } } : { mood: "asleep" };
      });
      if (s.now(HUSH)) s.sound("boop", { loud: 0.7 });
      pile.others.forEach(({ species }, i) => s.now(YAWNS[i]) && i % 2 && s.sound("yawn", { line: species, loud: 0.6 }));
      rain.forEach(({ y, at, v }, i) => i % 5 === 0 && s.now(at + lands(y + 80, v)) && s.sound("tap", { pitch: i % 9, loud: 0.3 }));

      s.beads(rain.filter((b) => b.y < FLOOR).flatMap(seen));
      pile.draw(W / 2, FLOOR, WIDE, wool);
      s.beads(rain.filter((b) => b.y >= FLOOR).flatMap(seen));

      // One more comes down when nobody dances any more. It hits her on the head, and she sleeps on.
      const step = WIDE / COLS;
      const head = { x: W / 2 - 6, y: FLOOR - 13.1 * step };
      const [last, high, v] = [HUSH + 1.25, head.y + 60, 700];
      const hit = last + lands(high, v);
      if (s.now(hit)) {
        s.sound("tap", { pitch: 7, loud: 1 });
        pile.nora.bump();
      }
      if (t > last) {
        const q = t - hit;
        const at = q < 0 ? { x: head.x, y: head.y - above(t - last, high, v) } : { x: head.x + q * 420, y: head.y - 900 * q + (G * q * q) / 2 };
        s.beads([{ x: at.x, y: at.y - 40, r: 40, color: "#ff7a6b" }]);
      }

      s.words(is, { size: 150, y: 290, from: BANG, to: HUSH - 0.1, step: 0.06 });
      s.words(told, { size: 172, y: 356, from: HUSH + 0.55, to: NEXT - 0.12 });
      s.words(next, { size: 172, y: 356, from: NEXT, to: CARD - 0.9 });
    };
  },
});

export const YEAR: Record<string, Film> = {
  year: year({
    count: ["The year of", "the sheep in"],
    is: ["2027 is", "the year of", "the sheep."],
    told: ["Nobody", "told Nora."],
    next: ["The next one", "is in 2039."],
  }, WOOL_COLORS),
  "year-ko": year({
    count: ["양의 해까지"],
    is: ["2027년은", "양의 해."],
    told: ["정작 양은", "자고 있어요."],
    next: ["다음 양의 해는", "2039년."],
    card: [["잠들기 전", "10분."], "4~8세 수학, 읽기, 쓰기. 영어로 해요."],
  }, ["#ff7a6b"]),
};
