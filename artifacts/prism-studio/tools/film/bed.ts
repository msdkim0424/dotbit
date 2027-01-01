// Deb can't sleep. Her name the other way around is a bed, and that is how a child remembers which one is b and which is d. It
// ends on the six pages to print (/b-and-d), which are the real ones from public/sheets.
import { WOOL } from "../../src/landing/coat";
import { B_AND_D } from "../../src/landing/sheets";
import { type Ctx, fist, FOLD, ON_HANDS, span, strokesOf, tall, THICK } from "../sheets/letters";
import { between, clamp, ease, type Film, INK, LOW, NIGHT, NIGHT_HILL, Pile, PINK, SKY, spring, type Stage, SUN, W, WHITE } from "./stage";

interface Line { text: string[]; size: number }
/** `told` is what she says with it, word for word. In Korean there is only music. */
interface Line { text: string[]; size: number; told?: string[] }
interface Words { page: string; awake: Line; flip: Line; bed: Line; order: Line; hands: Line; card: { title: string[]; what: string; told?: string } }
/** The first line of two, or the only one. */
const top = ({ text, size }: Line) => (text.length > 1 ? 312 : 390) - (186 - size) * 0.2;

/** When her name turns around, which letter is which, the two hands, and the pages. */
const [SAYS, FLIP, FIRST, LAST, HANDS, CARD, ENDS] = [2.3, 3.45, 6.3, 8.05, 10, 14.1, 17.9];
/** The word, as on the page (src/landing/Bed.tsx): one unit is a hundredth of a letter's page, and it stands on the hill. */
const UNIT = 4.1;
const FLOOR = 1196;
const LEFT = W / 2 - 129.5 * UNIT;
const PLACES = { b: 0, e: 80, d: 159 };
const MIDDLE = 129.5;

const LONG = new Map<string, number>();
function long(stroke: string) {
  if (!LONG.has(stroke)) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", stroke);
    LONG.set(stroke, path.getTotalLength());
  }
  return LONG.get(stroke)!;
}
/** `much` of a letter, from 0 to 1, in the order a pencil goes. It is on its own page of 100 by 150. */
function write(ctx: Ctx, strokes: string[], much: number, thick: number, color: string) {
  let left = much * strokes.reduce((sum, stroke) => sum + long(stroke), 0);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = thick;
  ctx.lineCap = ctx.lineJoin = "round";
  for (const stroke of strokes) {
    if (left <= 0) break;
    ctx.setLineDash([Math.min(left, long(stroke)), 1e4]);
    ctx.stroke(new Path2D(stroke));
    left -= long(stroke);
  }
  ctx.restore();
}

const pages = B_AND_D.map(({ file }) => Object.assign(new Image(), { src: `/sheets/${file}.jpg` }));

const bed = (words: Words): Film => ({
  seconds: ENDS,
  cover: HANDS - 0.1,
  ready: () => Promise.all(pages.map((page) => page.decode())),
  music: [{ kind: "lullaby", from: 0, to: HANDS - 0.1 }, { kind: "bounce", from: HANDS, to: ENDS }],
  play(s) {
    const { ctx } = s;
    const deb = s.actor("mochi");
    const nora = new Pile(s, [], "asleep");
    /** She comes down on the two hands, fast asleep. */
    const again = s.actor("mochi", "asleep");

    const night = (t: number) => {
      s.fill(NIGHT);
      s.hill(NIGHT_HILL, FLOOR - 62, 84);
      const asleep = t > FLIP + 0.5;

      // The others sleep already. She looks at Nora, and then at you.
      if (s.now(FLIP)) {
        deb.jump(4.4);
        s.sound("whoosh", { loud: 1.2 });
      }
      if (s.now(FLIP + 0.4)) s.sound("land", { loud: 0.9 });
      if (s.now(FLIP + 0.52) && !words.bed.told) s.say("Bed!");
      if (s.now(FLIP + (words.bed.told ? 1.6 : 1.15))) s.sound("yawn", { line: "mochi", loud: 0.8 });
      const looks = t < 0.5 ? { x: 0, y: 0 } : t < 1.3 ? { x: -0.8, y: 1 } : t < SAYS ? { x: 0, y: 0 } : { x: t % 0.5 < 0.25 ? -0.7 : 0.7, y: 1 };
      const pose = deb.step(s.dt, asleep ? { mood: "asleep", snore: 0 } : { mood: "idle", watch: looks });

      const turn = between(-1, 1, t < FLIP ? 0 : spring(t, FLIP, 0.62)) - (t < FLIP ? 0.1 * Math.sin(clamp((t - FLIP + 0.3) / 0.3) * Math.PI) : 0);
      const made = spring(t, FLIP + 0.36, 0.4);
      ctx.save();
      ctx.translate(LEFT, FLOOR - 118.5 * UNIT);
      ctx.scale(UNIT, UNIT);
      if (made > 0) {
        ctx.fillStyle = SKY;
        ctx.beginPath();
        ctx.roundRect(83, 40 - 44 * made, 94, 44 * made, 15 * clamp(made));
        ctx.fill();
      }
      ctx.restore();
      const wide = 66 * UNIT;
      s.cast("mochi", LEFT + MIDDLE * UNIT, FLOOR - (77 + 11.5 * ease(t, FLIP + 0.3, FLIP + 0.8)) * UNIT, wide, pose);
      ctx.save();
      ctx.translate(LEFT, FLOOR - 118.5 * UNIT);
      ctx.scale(UNIT, UNIT);
      if (made > 0) {
        ctx.save();
        ctx.translate(0, 45);
        ctx.scale(1, made);
        ctx.translate(0, -45);
        ctx.fillStyle = FOLD;
        ctx.fill(new Path2D("M24 45V31C48 31 78 22 100 22H160C182 22 212 31 236 31V45Z"));
        ctx.fillStyle = PINK;
        ctx.fill(new Path2D("M24 45V37C48 37 78 28 100 28H160C182 28 212 37 236 37V45Z"));
        ctx.restore();
      }
      for (const [name, lit] of [["b", FIRST], ["e", Infinity], ["d", LAST]] as const) {
        ctx.save();
        ctx.translate(PLACES[name] + 50, 0);
        if (name !== "e") ctx.scale(turn, 1);
        ctx.translate(-50, 0);
        const strokes = name === "e" ? strokesOf("e") : tall(name);
        write(ctx, strokes, 1, THICK, WHITE);
        if (t > lit) write(ctx, strokes, ease(t, lit + 0.1, lit + 0.95), THICK, SUN);
        ctx.restore();
        if (s.now(lit + 0.1) && !words.order.told) s.say(`sound|${name}`, { loud: 1.2 });
      }
      ctx.restore();

      nora.step({ mood: "asleep", snore: 3.4 });
      nora.draw(262, LOW, 410, WOOL);

      s.words(words.awake.text, { size: words.awake.size, y: top(words.awake), color: WHITE, to: SAYS - 0.12, told: words.awake.told?.[0] });
      s.words(words.flip.text, { size: words.flip.size, y: top(words.flip), color: WHITE, from: SAYS, to: FLIP + 0.5, told: words.flip.told?.[0] });
      s.words(words.bed.text, { size: words.bed.size, y: top(words.bed), color: WHITE, from: FLIP + 0.66, to: FIRST - 0.12, told: words.bed.told?.[0] });
      const { text: [first, last], size, told } = words.order;
      s.words([first], { size, y: 300, color: WHITE, from: FIRST, told: told?.[0] });
      s.words([last], { size, y: 300 + size * 1.08, color: WHITE, from: LAST, told: told?.[1] });
    };

    // No bed? Two fists and two thumbs are one.
    const hands = (t: number) => {
      s.fill(SKY);
      s.words(words.hands.text, { size: words.hands.size, y: 330, from: HANDS, told: words.hands.told?.[0] });
      if (s.now(HANDS + 0.95)) again.fall(40);
      const flew = again.flying;
      const pose = again.step(s.dt * (flew ? 1.5 : 1), { mood: "asleep", snore: 0 });
      if (flew && !again.flying) s.sound("land", { pitch: 1.3 });
      const [meet, up] = [spring(t, 0.3, 0.3), spring(t, 0.86, 0.34)];
      if (s.now(HANDS)) s.sound("whoosh");
      if (s.now(HANDS + 0.46)) s.sound("land", { loud: 1.2 });
      if (s.now(HANDS + 0.9)) s.sound("boop", { pitch: 1.5 });
      const knock = t > 0.46 ? Math.sin(clamp((t - 0.46) / 0.22) * Math.PI) * 14 : 0;
      ctx.save();
      ctx.translate(0, 700);
      ctx.scale(W / 600, W / 600);
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.translate(side * ((1 - meet) * 320 + knock * 0.5), 0);
        fist(ctx, side, up);
        ctx.restore();
      }
      for (const [i, [name, x]] of ON_HANDS.entries()) {
        const at = 2.4 + i * 0.62;
        if (s.now(HANDS + at)) s.say(`sound|${name}`, { loud: 1.2 });
        const much = ease(t, at, at + 0.5);
        if (much <= 0) continue;
        ctx.save();
        ctx.translate(x - span(name)[0] * 2.5, 322 - 110 * 2.5);
        ctx.scale(2.5, 2.5);
        write(ctx, strokesOf(name), much, 6.4, WHITE);
        ctx.restore();
      }
      ctx.restore();
      if (t >= 0.95) s.cast("mochi", W / 2, 700 + 163 * (W / 600), 330, pose);
    };

    const card = (t: number) => {
      s.fill(PINK);
      const [wide, apart] = [256, 26];
      const high = (wide * 2112) / 1600;
      pages.forEach((page, i) => {
        const at = 0.16 + i * 0.12;
        const p = spring(t, at, 0.34);
        if (s.now(CARD + at + 0.1)) s.sound("land", { pitch: 1.2 + i * 0.08, loud: 0.5 });
        if (p <= 0) return;
        ctx.save();
        ctx.translate(W / 2 + ((i % 3) - 1) * (wide + apart), 624 + high / 2 + Math.floor(i / 3) * (high + apart));
        ctx.scale(p, p);
        ctx.beginPath();
        ctx.roundRect(-wide / 2, -high / 2, wide, high, 12);
        ctx.clip();
        ctx.drawImage(page, -wide / 2, -high / 2, wide, high);
        ctx.restore();
      });
      s.card(CARD, INK, { ...words.card, where: `kids.fivestudy.com/${words.page}` });
    };

    return () => {
      const { t } = s;
      if (t < HANDS) night(t);
      else if (t < CARD) hands(t - HANDS);
      else card(t - CARD);
    };
  },
});

export const BED: Record<"bed" | "bed-ko", Film> = {
  bed: bed({
    page: "b-and-d",
    awake: { text: ["Deb can't", "sleep."], size: 186, told: ["Deb can't sleep."] },
    flip: { text: ["So flip", "her name."], size: 180, told: ["So, flip her name."] },
    bed: { text: ["It's a bed."], size: 186, told: ["It's a bed."] },
    order: { text: ["b comes first.", "d comes last."], size: 150, told: ["B comes first.", "D comes last."] },
    hands: { text: ["No bed?", "Use your hands."], size: 142, told: ["No bed? Use your hands."] },
    card: { title: ["Six pages", "to print. Free."], what: "For a child who mixes up b and d.", told: "Six pages to print. Free." },
  }),
  "bed-ko": bed({
    page: "b-and-d-ko",
    awake: { text: ["Deb은", "잠이 안 와요."], size: 170 },
    flip: { text: ["이름을", "뒤집어 볼까요?"], size: 156 },
    bed: { text: ["침대네요!"], size: 186 },
    order: { text: ["b는 맨 앞,", "d는 맨 뒤."], size: 164 },
    hands: { text: ["침대가 없으면", "두 주먹으로!"], size: 150 },
    card: { title: ["인쇄해서 쓰는", "여섯 장, 무료"], what: "b랑 d를 헷갈리는 아이를 위해서요." },
  }),
};
/** The seconds that make a post to swipe through, and how far down each picture begins. */
export const STOPS: [at: number, top: number][] = [[0.1, 110], [FLIP + 0.48, 110], [HANDS - 0.1, 110], [CARD - 0.1, 20], [ENDS - 0.1, 112]];
