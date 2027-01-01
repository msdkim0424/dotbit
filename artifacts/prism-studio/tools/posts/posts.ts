// Posts to swipe through, and pins. Each of Nora's friends asks about the one thing it always does, shows three things that help
// at home, and says how to find out. The words, the pictures and the pages they come from are the ones on that friend's page
// (src/landing/friends.ts and tips.ts), and the first picture is a moment of its film (tools/film/nights.ts).
import { beadReady, INK } from "../../src/beads/paint";
import { ADVICE, type HabitOf, LOOK, NAMES } from "../../src/landing/friends";
import { TIP } from "../../src/landing/tips";
import { type Ctx, drawTip, drawTips, font, friend, TALL, title, write } from "../../src/landing/tipsPicture";
import { BED as BEDS, STOPS } from "../film/bed";
import { ASKED, film } from "../film/nights";
import { type Film, NIGHT, NIGHT_HILL, Pile, SKY, Stage, SUN, WHITE } from "../film/stage";
import { bed, BED } from "../sheets/letters";
import { WOOL } from "../../src/landing/coat";
import { KOREAN } from "./korean";

const [W, H] = [1080, 1350];
const SIDE = 84;
const ROOM = W - 2 * SIDE;
type Slide = (ctx: Ctx) => void;
/** Everything that is said in a post. */
export interface Words {
  /** The question, and how big. In English it is the film's own. */
  asks?: string[];
  size?: number;
  helps: [title: string, text: string][];
  /** When to talk to somebody, or that it isn't a worry, and the page that says so. */
  more?: [title: string, text: string, from: string];
  finds: string[];
  what: string;
}
const English = { finds: ["Find out in", "three nights."], what: "Ten minutes a night, for ages 4 to 8. Free to try." };
const inEnglish = (of: HabitOf): Words => {
  const { helps, ask, from } = ADVICE[of];
  const [title, ...text] = ask?.split(/(?<=[?.]) /) ?? [];
  return { helps, more: title ? [title, text.join(" "), `From ${from[0][0]}`] : undefined, ...English };
};
const icon = new Image();
icon.src = "/icon-192.png";

const sheet = (wide: number, high: number) => Object.assign(document.createElement("canvas"), { width: wide, height: high });
function fill(ctx: Ctx, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, H);
}
const address = (path: string) => `kids.fivestudy.com/${path}`;

/** The film's first picture: the question, and the friend doing it. There is only ground around them, and a post is less tall. */
const question = (of: HabitOf, { asks, size = 0 }: Partial<Words> = {}): Slide => (ctx) => {
  const tall = sheet(W, 1920);
  const stage = new Stage(tall.getContext("2d")!, icon);
  const { play, cover } = film(asks ? { ...ASKED[of], asks, size, question: undefined } : ASKED[of]);
  const draw = play(stage);
  for (stage.dt = 1 / 60; stage.t < cover; stage.t += stage.dt) draw();
  draw();
  const small = 0.91;
  fill(ctx, LOOK[of].ground);
  ctx.drawImage(tall, (W - W * small) / 2, (H - 1730 * small) / 2, W * small, 1920 * small);
};

const tip = (of: HabitOf, i: number, { helps }: Words): Slide => (ctx) => {
  const [name, text] = helps[i];
  const high = (W / TIP.wide) * TIP.high;
  fill(ctx, WHITE);
  drawTip(ctx, of, i, 0, 0, W, 0, 44);
  title(ctx, name, SIDE, high + 168, 92, ROOM);
  write(ctx, text, SIDE, high + 250, 51, ROOM, { weight: 600 });
  friend(ctx, of, 930, H + 26, 232);
  write(ctx, address(of), SIDE, H - 62, 36, ROOM, { weight: 600, color: "#5b5e68" });
};

const more = (of: HabitOf, [first, text, from]: NonNullable<Words["more"]>): Slide => (ctx) => {
  fill(ctx, LOOK[of].ground);
  const next = write(ctx, first, SIDE, 190, 96, ROOM, { high: 1.1 });
  write(ctx, text, SIDE, next + 14, 51, ROOM, { weight: 600 });
  friend(ctx, of, 690, 1292, 560, "idle");
  write(ctx, from, SIDE, H - 62, 36, 420, { weight: 600 });
};

const everyone: Slide = (ctx) => {
  const stage = new Stage(ctx, icon);
  stage.dt = 1 / 60;
  const pile = new Pile(stage, NAMES.map((name) => LOOK[name].who));
  for (let i = 0; i < 90; i++) pile.step({ mood: "idle", watch: { x: 0, y: -0.5 } }, () => ({ mood: "idle", watch: { x: 0, y: -0.3 } }));
  fill(ctx, SUN);
  stage.t = 9;
  stage.words(["Which one", "is yours?"], { y: 236, size: 190 });
  pile.draw(W / 2, 1268, 720, WOOL);
};
/** The same as at the end of the films. */
const last = (path: HabitOf | "which", { finds, what }: Pick<Words, "finds" | "what">): Slide => (ctx) => {
  const stage = new Stage(ctx, icon);
  stage.dt = 1 / 60;
  const pile = new Pile(stage, ["bibo", "lumi", "mochi", "pip"], "asleep");
  for (let i = 0; i < 150; i++) pile.step({ mood: "asleep", snore: 3 }, () => ({ mood: "asleep" }));
  fill(ctx, NIGHT);
  stage.hill(NIGHT_HILL, 880, 130);
  stage.t = 9;
  stage.words(finds, { y: 210, size: 156, color: WHITE });
  stage.plain(what, W / 2, 452, 44, WHITE, { weight: 600 });
  pile.draw(W / 2, 1104, 640, WOOL);
  font(ctx, 62);
  const wide = ctx.measureText("FiveStudy Kids").width;
  const left = (W - wide - 104) / 2;
  ctx.drawImage(icon, left, 1160, 84, 84);
  stage.plain("FiveStudy Kids", left + 104 + wide / 2, 1224, 62, WHITE);
  stage.plain(address(path), W / 2, 1302, 44, WHITE, { weight: 600 });
};

/** What a film shows at some second, from `top` down, a little smaller. */
const still = ({ play }: Film, at: number, top: number): Slide => (ctx) => {
  const small = 0.9;
  ctx.scale(small, small);
  ctx.translate((W / small - W) / 2, -top);
  const stage = new Stage(ctx, icon, 80);
  const draw = play(stage);
  for (stage.dt = 1 / 60; stage.t < at; stage.t += stage.dt) draw();
  draw();
};
const PAGES = ["trace-b-worksheet", "b-and-d-poster", "find-b-worksheet"].map((name) => Object.assign(new Image(), { src: `/sheets/${name}.jpg` }));
/** Deb asleep in the word bed, and the pages that it is on. */
const pinBed: Slide = (ctx) => {
  const { wide, high } = TALL;
  ctx.fillStyle = SKY;
  ctx.fillRect(0, 0, wide, high);
  ctx.fillStyle = WHITE;
  ctx.beginPath();
  ctx.ellipse(wide / 2, 1480, 900, 640, 0, 0, Math.PI * 2);
  ctx.fill();
  const middle = (text: string, x: number, y: number, size: number, weight = 800) => {
    font(ctx, size, weight);
    ctx.textAlign = "center";
    ctx.fillStyle = INK;
    ctx.fillText(text, x, y);
  };
  middle("Mixes up b and d?", wide / 2, 148, 108);
  middle("Show them Deb's bed.", wide / 2, 222, 58, 600);
  const unit = 3.7;
  const at = bed(ctx, (wide - BED * unit) / 2, 772, unit, true);
  middle("b comes first.", at.b + 8, 872, 50);
  middle("d comes last.", at.d - 8, 872, 50);
  const [page, tall] = [300, (300 * 2112) / 1600];
  [[-1, -7], [1, 7], [0, 0]].forEach(([i, turn]) => {
    ctx.save();
    ctx.translate(wide / 2 + i * 268, 1150 + Math.abs(i) * 22);
    ctx.rotate((turn * Math.PI) / 180);
    ctx.beginPath();
    ctx.roundRect(-page / 2, -tall / 2, page, tall, 14);
    ctx.fillStyle = WHITE;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.drawImage(PAGES[i + 1], -page / 2, -tall / 2, page, tall);
    ctx.restore();
    ctx.strokeStyle = "#e6e6ea";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  });
  middle("Six pages to print. Free.", wide / 2, 1418, 58);
  middle("kids.fivestudy.com/b-and-d", wide / 2, 1470, 36, 600);
};

const post = (of: HabitOf, words: Words): Slide[] => [
  question(of, words), ...words.helps.map((_, i) => tip(of, i, words)), ...(words.more ? [more(of, words.more)] : []), last(of, words),
];

const POSTS: Record<string, { wide: number; high: number; slides: Slide[] }> = {
  which: { wide: W, high: H, slides: [everyone, ...NAMES.map((of) => question(of)), last("which", English)] },
  ...Object.fromEntries(NAMES.map((of) => [of, { wide: W, high: H, slides: post(of, inEnglish(of)) }])),
  ...Object.fromEntries(Object.entries(KOREAN).map(([of, words]) => [`${of}-ko`, { wide: W, high: H, slides: post(of as HabitOf, words) }])),
  ...Object.fromEntries(NAMES.map((of) => [`pin-${of}`, { ...TALL, slides: [(ctx: Ctx) => drawTips(ctx, of)] }])),
  ...Object.fromEntries(Object.entries(BEDS).map(([name, film]) => [name, { wide: W, high: H, slides: STOPS.map(([at, top]) => still(film, at, top)) }])),
  "pin-bed": { ...TALL, slides: [pinBed] },
};
await Promise.all([beadReady(), icon.decode(), BEDS.bed.ready!(), ...PAGES.map((page) => page.decode()), ...[800, 600].map((weight) => document.fonts.load(`${weight} 60px Gabarito`)), document.fonts.load("800 60px Gabarito", "가")]);
Object.assign(window, {
  posts: {
    names: Object.entries(POSTS).map(([name, { slides }]) => ({ name, slides: slides.length })),
    draw(name: string, i: number) {
      const { wide, high, slides } = POSTS[name];
      const canvas = sheet(wide, high);
      slides[i](canvas.getContext("2d")!);
      return canvas.toDataURL("image/jpeg", 0.95);
    },
  },
});
