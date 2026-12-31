// The New Year card as a picture, for everyone who sends those and not links.
import { stillPose } from "../beads/acting";
import { EVERYONE } from "../beads/buddy";
import { castBeads } from "../beads/cast";
import { beadReady, INK, paintBeads, type Spot } from "../beads/paint";
import { COLS, ROWS } from "../beads/pose";
import { GROUND } from "../lib/ground";
import { hillAt, WORDS, type YearPage } from "./card";

const W = 1080;
const H = 1350;
/** The hill, how much lower it is at the sides, and where the beads on it end. */
const [HILL, STEEP, BEADS] = [1010, 110, 1236];

export async function cardPicture(page: YearPage, name: string, wool: readonly string[], colors: readonly string[]): Promise<File> {
  const say = WORDS[page];
  const face = `Gabarito, Jua, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
  const icon = new Image();
  icon.src = `${import.meta.env.BASE_URL}icon-192.png`;
  await Promise.all([beadReady(), icon.decode(), ...[800, 600].map((weight) => document.fonts.load(`${weight} 60px Gabarito, Jua`, "Aa새"))]);
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = canvas.getContext("2d")!;
  const write = (text: string, y: number, size: number, weight = 600) => {
    ctx.font = `${weight} ${size}px ${face}`;
    ctx.letterSpacing = `${-size * 0.012}px`;
    ctx.fillText(text, W / 2, y, W - 100);
  };

  ctx.fillStyle = GROUND.sun;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = GROUND.green;
  ctx.beginPath();
  ctx.moveTo(0, HILL + STEEP);
  ctx.quadraticCurveTo(W / 2, HILL - STEEP, W, HILL + STEEP);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.fill();

  ctx.textAlign = "center";
  ctx.fillStyle = INK;
  say.happyLines.forEach((line, i) => write(line, 206 + i * 158, 168, 800));
  write(name ? say.from(name) : say.title, 452, 52);

  const wide = 560;
  const floor = HILL + 36;
  const joy = stillPose({ mood: "celebrating" });
  paintBeads(ctx, castBeads("nora", (W - wide) / 2, floor - (wide * ROWS) / COLS, wide, joy, wool, EVERYONE.map((species) => ({ species, pose: joy }))));
  const beads = Array.from({ length: 150 }, (_, i): Spot & { rest: number } => {
    const [x, deep] = [Math.random(), Math.random() ** 1.3];
    const top = Math.max(HILL + hillAt(x, STEEP) + 24, Math.abs(x * W - W / 2) < wide * 0.62 ? floor + 14 : 0);
    const rest = top + (BEADS - top) * deep;
    const r = 19 + 12 * deep;
    return { x: x * W, y: rest - r, r, color: colors[i % colors.length], rest };
  });
  paintBeads(ctx, beads.sort((a, b) => a.rest - b.rest));

  ctx.fillStyle = "#ffffff";
  ctx.font = "600 42px Gabarito";
  const address = `kids.fivestudy.com/${page}`;
  const left = (W - ctx.measureText(address).width - 72) / 2;
  ctx.drawImage(icon, left, 1266, 54, 54);
  ctx.textAlign = "left";
  ctx.fillText(address, left + 70, 1307);

  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  if (!blob) throw new Error("No picture");
  return new File([blob], "nora-2027.png", { type: "image/png" });
}
