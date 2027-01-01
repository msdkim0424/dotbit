// The page shoot.mjs films. It goes on a frame when it is told to.
import { beadReady } from "../../src/beads/paint";
import { BED } from "./bed";
import { DREAMS } from "./dreams";
import * as films from "./films";
import { lamb } from "./lamb";
import { YOURS } from "./nights";
import { shoes } from "./shoes";
import { type Film, Stage } from "./stage";
import { YEAR } from "./year";

const canvas = document.querySelector("canvas")!;
const ctx = canvas.getContext("2d")!;
const icon = new Image();
icon.src = "/icon-192.png";
const FILMS: Record<string, Film> = { ...films.FILMS, lamb, shoes, ...DREAMS, ...YEAR, ...YOURS, ...BED };
let stage: Stage;
let draw: () => void;

const film = {
  names: Object.keys(FILMS),
  async open(name: string) {
    await Promise.all([beadReady(), icon.decode(), document.fonts.load("800 100px Gabarito"), document.fonts.load("600 40px Gabarito"), document.fonts.load("800 100px Gabarito", "양")]);
    await FILMS[name].ready?.();
    stage = new Stage(ctx, icon);
    draw = FILMS[name].play(stage);
    draw();
    const { seconds, cover, music = [], loop = false } = FILMS[name];
    return { seconds, cover, music, loop };
  },
  next(fps: number) {
    stage.dt = 1 / fps;
    stage.t = Math.round((stage.t + stage.dt) * fps) / fps;
    draw();
  },
  /** The frame as it is, `wide` pixels across. */
  picture(wide = canvas.width) {
    if (wide === canvas.width) return canvas.toDataURL("image/jpeg", 0.97);
    const small = document.createElement("canvas");
    small.width = wide;
    small.height = Math.round((wide * canvas.height) / canvas.width);
    const to = small.getContext("2d")!;
    to.imageSmoothingQuality = "high";
    to.drawImage(canvas, 0, 0, small.width, small.height);
    return small.toDataURL("image/jpeg", 0.92);
  },
  /** All of it at a glance: a small picture for every so many seconds. */
  async sheet(name: string, every: number, from = 0, to = Infinity, wide = 216, columns = 10) {
    const { seconds } = await film.open(name);
    const shots: HTMLCanvasElement[] = [];
    const end = Math.min(to, seconds);
    const high = Math.round((wide * canvas.height) / canvas.width);
    for (let next = from; stage.t <= end; film.next(60)) {
      if (stage.t < next - 1e-6) continue;
      next += every;
      const shot = document.createElement("canvas");
      Object.assign(shot, { width: wide, height: high });
      const to = shot.getContext("2d")!;
      to.imageSmoothingQuality = "high";
      to.drawImage(canvas, 0, 0, wide, high);
      to.font = "bold 15px monospace";
      to.fillStyle = "#e00";
      to.fillText(stage.t.toFixed(2), 5, high - 6);
      shots.push(shot);
    }
    const sheet = document.createElement("canvas");
    Object.assign(sheet, { width: columns * (wide + 6), height: Math.ceil(shots.length / columns) * (high + 6) });
    const all = sheet.getContext("2d")!;
    shots.forEach((shot, i) => all.drawImage(shot, (i % columns) * (wide + 6), Math.floor(i / columns) * (high + 6)));
    return sheet.toDataURL("image/jpeg", 0.88);
  },
  heard: () => stage.heard,
  /** What there is to hear in all of it, without filming it. */
  async listen(name: string) {
    const { seconds } = await film.open(name);
    while (stage.t < seconds) film.next(60);
    return { seconds, heard: stage.heard };
  },
};
Object.assign(window, { film });
