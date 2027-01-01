// "We have a Jeff." as a picture, for a parent to send to someone.
import { stillPose } from "../beads/acting";
import { castBeads } from "../beads/cast";
import { beadReady, INK, paintBeads } from "../beads/paint";
import { COLS, ROWS } from "../beads/pose";
import { GROUND } from "../lib/ground";
import { type HabitOf, LOOK } from "./friends";
import { about, result } from "./scenes";

const W = 1080;
const H = 1350;
/** Where they stand: how wide each of them is, and its middle. */
const PLACES: Record<number, [wide: number, ...at: number[]]> = { 1: [600, W / 2], 2: [440, 290, 790], 4: [300, 190, 420, 660, 890] };

export async function whichPicture(who: HabitOf[]): Promise<File> {
  const icon = new Image();
  icon.src = `${import.meta.env.BASE_URL}icon-192.png`;
  await Promise.all([beadReady(), icon.decode(), ...[800, 600].map((weight) => document.fonts.load(`${weight} 60px Gabarito`))]);
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = canvas.getContext("2d")!;
  const ground = who.length > 2 ? GROUND.sky : LOOK[who[0]].ground;
  const write = (text: string, y: number, size: number, weight = 600) => {
    ctx.font = `${weight} ${size}px Gabarito`;
    ctx.letterSpacing = `${-size * 0.015}px`;
    ctx.fillText(text, W / 2, y);
  };

  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(0, 1130);
  ctx.quadraticCurveTo(W / 2, 960, W, 1130);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.fill();

  ctx.textAlign = "center";
  ctx.fillStyle = ground === GROUND.green ? "#ffffff" : INK;
  result(who, "We").forEach((line, i) => write(line, 214 + i * 178, 196, 800));
  about(who).forEach((line, i) => write(line, 474 + i * 58, 48));

  const [wide, ...at] = PLACES[who.length];
  who.forEach((one, i) => {
    // The hill is lower at the sides.
    const floor = 1078 + (((at[i] - W / 2) / W) ** 2) * 340;
    paintBeads(ctx, castBeads(LOOK[one].who, at[i] - wide / 2, floor - (wide * ROWS) / COLS, wide, stillPose({ mood: "celebrating" })));
  });

  ctx.fillStyle = INK;
  write("Which one is yours?", 1206, 68, 800);
  ctx.font = "600 42px Gabarito";
  const address = "kids.fivestudy.com/which";
  const left = (W - ctx.measureText(address).width - 72) / 2;
  ctx.drawImage(icon, left, 1240, 56, 56);
  ctx.textAlign = "left";
  ctx.fillText(address, left + 72, 1283);

  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  if (!blob) throw new Error("No picture");
  return new File([blob], who.length === 1 ? `we-have-a-${who[0]}.png` : "which-one-is-yours.png", { type: "image/png" });
}
